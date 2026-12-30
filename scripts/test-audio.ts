import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  ADPCM_FRAME_SAMPLES,
  ADPCM_SAMPLE_RATE,
  AdaptiveVoiceDetector,
  OPUS_BITRATE,
  OPUS_FRAME_DURATION_US,
  OPUS_FRAME_SAMPLES,
  OPUS_SAMPLE_RATE,
  PLAYBACK_WORKLET_CODE,
  computeAdaptiveJitterTargetSec,
  decodeImaAdpcmBlock,
  encodeImaAdpcmBlock,
  StreamingResampler,
  resampleLinear,
} from '../src/utils/roomAudioSfu.ts';
import {
  CF_SFU_FALLBACK_THRESHOLD_BYTES,
  CloudflareSfuManager,
} from '../server/cloudflareSfu.ts';
import { preferOpusMono24kbps } from '../src/utils/cloudflareRoomAudio.ts';

function instantiatePlaybackWorklet(sampleRate: number): any {
  let RegisteredCtor: any = null;
  class MockAudioWorkletProcessor {
    port: { onmessage: ((ev: any) => void) | null; postMessage: () => void };
    constructor() {
      this.port = { onmessage: null, postMessage: () => {} };
    }
  }
  const sandbox: any = {
    AudioWorkletProcessor: MockAudioWorkletProcessor,
    sampleRate,
    Float32Array,
    Math,
    Map,
    Boolean,
    registerProcessor: (_name: string, ctor: any) => {
      RegisteredCtor = ctor;
    },
  };
  vm.runInNewContext(PLAYBACK_WORKLET_CODE, sandbox);
  assert.ok(RegisteredCtor, 'Failed to register LionAudioPlaybackProcessor');
  return new RegisteredCtor();
}

function makeSpeechFrame(sampleRate: number, numSamples: number, phaseOffsetSec: number, amp = 0.42): Float32Array {
  const out = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    const t = phaseOffsetSec + i / sampleRate;
    out[i] =
      amp *
      (0.55 * Math.sin(2 * Math.PI * 220 * t) +
        0.3 * Math.sin(2 * Math.PI * 550 * t) +
        0.15 * Math.sin(2 * Math.PI * 1150 * t));
  }
  return out;
}

async function run() {
  // 1. Verify Opus 24kbps / 40ms framing and ADPCM 40ms fallback
  assert.equal(OPUS_BITRATE, 24000);
  assert.equal(OPUS_SAMPLE_RATE, 48000);
  assert.equal(OPUS_FRAME_SAMPLES, 1920);
  assert.equal(OPUS_FRAME_DURATION_US, 40000);
  assert.equal(ADPCM_SAMPLE_RATE, 16000);
  assert.equal(ADPCM_FRAME_SAMPLES, 640);
  console.log('PASS: Opus 24kbps / 40ms & ADPCM 40ms constants verified');

  // 2. Verify AdaptiveVoiceDetector ignores silence and adapts to steady ambient fan noise
  const vad = new AdaptiveVoiceDetector();
  let t = 0;
  for (let i = 0; i < 40; i++) {
    t += 40;
    assert.equal(vad.process(0.001, t), false);
  }
  console.log('PASS: VAD keeps gate closed on quiet background');

  const fanVad = new AdaptiveVoiceDetector();
  t = 0;
  for (let i = 0; i < 120; i++) {
    t += 40;
    fanVad.process(0.004, t);
  }
  const adaptedFloor = fanVad.getNoiseFloor();
  assert.ok(adaptedFloor > 0.003, `Expected adapted noise floor >0.003, got ${adaptedFloor}`);
  assert.equal(fanVad.process(0.005, t + 40), false);
  console.log(`PASS: VAD adapts ambient noise floor (${adaptedFloor.toFixed(4)}) and ignores steady hum`);

  // 3. Verify speech opens gate, hangover bridges short pauses, silence closes gate
  const speechVad = new AdaptiveVoiceDetector();
  t = 0;
  assert.equal(speechVad.process(0.02, (t += 40)), true);
  assert.equal(speechVad.process(0.001, (t += 200)), true);
  assert.equal(speechVad.process(0.001, (t += 300)), false);
  console.log('PASS: VAD opens cleanly on speech, holds during short pause, closes after silence');

  // 4. Verify adaptive jitter buffer bounds (150ms -> 280ms)
  assert.equal(computeAdaptiveJitterTargetSec(0), 0.15);
  const mid = computeAdaptiveJitterTargetSec(0.025);
  assert.ok(mid > 0.19 && mid < 0.23, `Expected mid jitter target ~0.21s, got ${mid}`);
  assert.equal(computeAdaptiveJitterTargetSec(0.5), 0.28);
  console.log(`PASS: Adaptive jitter target scales smoothly (0.150s -> ${mid.toFixed(3)}s -> 0.280s)`);

  // 5. Verify 48kHz -> 16kHz IMA-ADPCM -> 48kHz round-trip fidelity & boundary continuity (no 25Hz chop)
  const stepState = { index: 24 };
  let maxBoundaryJump = 0;
  let prevOutSample = 0;
  let sigEnergy = 0;
  let errEnergy = 0;

  for (let f = 0; f < 50; f++) {
    const src48 = makeSpeechFrame(48000, 1920, f * 0.04, 0.45);
    const down16 = resampleLinear(src48, 48000, 16000);
    assert.equal(down16.length, ADPCM_FRAME_SAMPLES);
    const pkt = encodeImaAdpcmBlock(down16, stepState);
    const dec16 = decodeImaAdpcmBlock(pkt);
    assert.equal(dec16.length, ADPCM_FRAME_SAMPLES);

    for (let i = 0; i < dec16.length; i++) {
      assert.ok(Number.isFinite(dec16[i]), 'Decoded ADPCM sample is non-finite');
      if (f >= 1) {
        const diff = dec16[i] - down16[i];
        sigEnergy += down16[i] * down16[i];
        errEnergy += diff * diff;
      }
    }
    if (f >= 1) {
      const boundaryJump = Math.abs(dec16[0] - prevOutSample);
      if (boundaryJump > maxBoundaryJump) maxBoundaryJump = boundaryJump;
    }
    prevOutSample = dec16[dec16.length - 1];
  }
  const adpcmSnrDb = 10 * Math.log10(sigEnergy / Math.max(1e-12, errEnergy));
  assert.ok(adpcmSnrDb > 22, `Expected ADPCM SNR > 22 dB, got ${adpcmSnrDb.toFixed(2)} dB`);
  assert.ok(maxBoundaryJump < 0.16, `Expected smooth packet boundaries (<0.16), got ${maxBoundaryJump.toFixed(4)}`);
  console.log(`PASS: IMA-ADPCM round-trip SNR=${adpcmSnrDb.toFixed(1)}dB, max boundary jump=${maxBoundaryJump.toFixed(4)}`);

  // 6. Stress-test AudioWorklet Ring-Buffer Mixer: 2 concurrent speakers + mobile network jitter + stall + bursts
  const proc = instantiatePlaybackWorklet(48000);
  const blockLen = 128;
  const outBuf = [new Float32Array(blockLen)];
  const totalBlocks = 1500; // 4.0 seconds @ 48kHz
  const preRollSamples = Math.round(0.15 * 48000);

  let sp1NextSendBlock = 0;
  let sp1FrameIdx = 0;
  let sp2NextSendBlock = 150; // Speaker 2 joins mid-sentence at ~0.4s
  let sp2FrameIdx = 0;

  let activeSpeechBlocks = 0;
  let underrunSilentBlocks = 0;
  let maxPeak = 0;
  let abruptClicks = 0;
  let prevRendered = 0;

  // Deterministic pseudo-random jitter generator (simulating mobile 4G/Wi-Fi)
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let b = 0; b < totalBlocks; b++) {
    // Speaker 1 sends 40ms frames (15 blocks ideal) with mobile jitter (10..22 blocks, plus one 38-block / 101ms stall at b=600)
    if (b >= sp1NextSendBlock && sp1FrameIdx < 95) {
      const f48 = makeSpeechFrame(48000, 1920, sp1FrameIdx * 0.04, 0.42);
      const down = resampleLinear(f48, 48000, 16000);
      const dec = decodeImaAdpcmBlock(encodeImaAdpcmBlock(down));
      const up48 = resampleLinear(dec, 16000, 48000);
      proc.port.onmessage({
        data: { type: 'pcm', speakerId: 'u1', samples: up48, preRollSamples, muted: false },
      });
      sp1FrameIdx++;
      if (sp1FrameIdx === 40) {
        sp1NextSendBlock = b + 38; // 101ms network stall
      } else {
        const jitterBlocks = Math.floor(nextRand() * 11) - 5; // -13ms .. +16ms around 40ms
        sp1NextSendBlock = b + Math.max(4, 15 + jitterBlocks);
      }
    }

    // Speaker 2 talks from 0.4s to 3.2s with bursts
    if (b >= sp2NextSendBlock && sp2FrameIdx < 68) {
      const f48 = makeSpeechFrame(48000, 1920, sp2FrameIdx * 0.04 + 0.013, 0.42);
      proc.port.onmessage({
        data: { type: 'pcm', speakerId: 'u2', samples: f48, preRollSamples, muted: false },
      });
      sp2FrameIdx++;
      sp2NextSendBlock = b + (sp2FrameIdx % 7 === 0 ? 24 : 13);
    }

    proc.process([], [outBuf]);
    const y = outBuf[0];
    let blockEnergy = 0;
    for (let i = 0; i < blockLen; i++) {
      const s = y[i];
      assert.ok(Number.isFinite(s), 'Worklet produced non-finite sample');
      const absS = Math.abs(s);
      if (absS > maxPeak) maxPeak = absS;
      blockEnergy += s * s;
      // Ignore very first start; check for abrupt discontinuity clicks (>0.28 jump in 1 sample at 48kHz)
      if (b > 65 && Math.abs(s - prevRendered) > 0.28) {
        abruptClicks++;
      }
      prevRendered = s;
    }

    // Measure continuity after initial 150ms pre-roll (~57 blocks) up to 3.4s
    if (b > 68 && b < 1260) {
      activeSpeechBlocks++;
      if (blockEnergy < 1e-6) {
        underrunSilentBlocks++;
      }
    }
  }

  const silentRatio = underrunSilentBlocks / Math.max(1, activeSpeechBlocks);
  assert.ok(maxPeak <= 1.0, `Output clipped above 1.0: ${maxPeak}`);
  assert.ok(abruptClicks === 0, `Detected ${abruptClicks} abrupt discontinuity clicks in multi-speaker jitter test`);
  assert.ok(silentRatio < 0.05, `Too many silent dropout blocks under mobile jitter: ${(silentRatio * 100).toFixed(2)}%`);
  console.log(
    `PASS: 2-speaker jitter stress test (peak=${maxPeak.toFixed(3)}, clicks=${abruptClicks}, dropout=${(silentRatio * 100).toFixed(2)}%)`
  );

  // 7. Verify 6 simultaneous loud speakers stay clean & normalized without hard clipping
  const proc6 = instantiatePlaybackWorklet(48000);
  const out6 = [new Float32Array(128)];
  for (let rep = 0; rep < 6; rep++) {
    for (let s = 1; s <= 6; s++) {
      const frame = makeSpeechFrame(48000, 1920, rep * 0.04 + s * 0.007, 0.75);
      proc6.port.onmessage({
        data: { type: 'pcm', speakerId: `spk-${s}`, samples: frame, preRollSamples: Math.round(0.15 * 48000), muted: false },
      });
    }
  }
  let max6 = 0;
  let energy6 = 0;
  for (let b = 0; b < 80; b++) {
    proc6.process([], [out6]);
    for (let i = 0; i < 128; i++) {
      const v = out6[0][i];
      if (Math.abs(v) > max6) max6 = Math.abs(v);
      energy6 += v * v;
    }
  }
  assert.ok(max6 <= 1.0 && max6 > 0.4, `Expected 6-speaker mix in (0.4, 1.0], got ${max6}`);
  assert.ok(energy6 > 10, 'Expected substantial 6-speaker audio output');
  console.log(`PASS: 6-speaker simultaneous mix headroom & soft limiter verified (peak=${max6.toFixed(3)})`);

  // 8. Verify 44.1kHz Android device AudioContext compatibility
  const proc44 = instantiatePlaybackWorklet(44100);
  const out44 = [new Float32Array(128)];
  for (let f = 0; f < 10; f++) {
    const f16 = makeSpeechFrame(16000, 640, f * 0.04, 0.4);
    const up44 = resampleLinear(f16, 16000, 44100);
    proc44.port.onmessage({
      data: { type: 'pcm', speakerId: 'android44', samples: up44, preRollSamples: Math.round(0.085 * 44100), muted: false },
    });
  }
  let max44 = 0;
  for (let b = 0; b < 120; b++) {
    proc44.process([], [out44]);
    for (let i = 0; i < 128; i++) {
      if (Math.abs(out44[0][i]) > max44) max44 = Math.abs(out44[0][i]);
    }
  }
  assert.ok(max44 > 0.15 && max44 <= 1.0, `Expected clean 44.1kHz playback, got peak=${max44}`);
  console.log(`PASS: 44.1kHz Android WebView resampling & playback verified (peak=${max44.toFixed(3)})`);

  // 9. Verify phase-continuous StreamingResampler across odd 1024-sample Android chunks (zero drift / zero boundary clicks)
  const resPairs: Array<[number, number]> = [
    [44100, 48000],
    [44100, 16000],
    [48000, 16000],
    [16000, 44100],
  ];
  for (const [fromR, toR] of resPairs) {
    const sr = new StreamingResampler();
    const chunkLen = 1024;
    const numChunks = 40;
    const totalIn = chunkLen * numChunks;
    let totalOut = 0;
    let prevOut = 0;
    let maxJump = 0;
    for (let c = 0; c < numChunks; c++) {
      const inp = makeSpeechFrame(fromR, chunkLen, (c * chunkLen) / fromR, 0.4);
      const outChunk = sr.process(inp, fromR, toR);
      for (let i = 0; i < outChunk.length; i++) {
        assert.ok(Number.isFinite(outChunk[i]), `Non-finite resampled sample ${fromR}->${toR}`);
        if (c > 0 || i > 0) {
          const jump = Math.abs(outChunk[i] - prevOut);
          if (jump > maxJump) maxJump = jump;
        }
        prevOut = outChunk[i];
      }
      totalOut += outChunk.length;
    }
    const expectedOut = (totalIn * toR) / fromR;
    const driftSamples = Math.abs(totalOut - expectedOut);
    assert.ok(driftSamples <= 3, `Resampler ${fromR}->${toR} drifted by ${driftSamples.toFixed(1)} samples`);
    assert.ok(maxJump < 0.22, `Resampler ${fromR}->${toR} had discontinuity jump ${maxJump.toFixed(4)}`);
  }
  console.log('PASS: Phase-continuous StreamingResampler verified for 44.1/48/16kHz odd chunks');

  // 10. Verify self-stabilizing underrun recovery grows rebufferTarget above 150ms
  const procStall = instantiatePlaybackWorklet(48000);
  const outStall = [new Float32Array(128)];
  for (let rep = 0; rep < 5; rep++) {
    procStall.port.onmessage({
      data: {
        type: 'pcm',
        speakerId: 'unstable',
        samples: makeSpeechFrame(48000, 1920, rep * 0.04, 0.4),
        preRollSamples: Math.round(0.15 * 48000),
        muted: false,
      },
    });
  }
  // Drain buffer completely to trigger mid-word underruns
  for (let b = 0; b < 95; b++) procStall.process([], [outStall]);
  procStall.port.onmessage({
    data: {
      type: 'pcm',
      speakerId: 'unstable',
      samples: makeSpeechFrame(48000, 1920, 0.2, 0.4),
      preRollSamples: Math.round(0.15 * 48000),
      muted: false,
    },
  });
  for (let b = 0; b < 30; b++) procStall.process([], [outStall]);
  const unstableState = procStall.speakers.get('unstable');
  assert.ok(unstableState, 'Expected speaker state for unstable test');
  assert.ok(
    unstableState.rebufferTarget > Math.round(0.17 * 48000),
    `Expected escalated rebufferTarget > 170ms, got ${(unstableState.rebufferTarget / 48000 * 1000).toFixed(1)}ms`
  );
  console.log(
    `PASS: Self-stabilizing underrun recovery escalated rebuffer to ${(unstableState.rebufferTarget / 48000 * 1000).toFixed(1)}ms`
  );

  // 11. Verify 12 simultaneous loud speakers (>6 speakers) mix cleanly with zero clipping
  const proc12 = instantiatePlaybackWorklet(48000);
  const out12 = [new Float32Array(128)];
  for (let rep = 0; rep < 6; rep++) {
    for (let s = 1; s <= 12; s++) {
      const frame = makeSpeechFrame(48000, 1920, rep * 0.04 + s * 0.005, 0.72);
      proc12.port.onmessage({
        data: { type: 'pcm', speakerId: `spk12-${s}`, samples: frame, preRollSamples: Math.round(0.15 * 48000), muted: false },
      });
    }
  }
  let max12 = 0;
  let energy12 = 0;
  for (let b = 0; b < 80; b++) {
    proc12.process([], [out12]);
    for (let i = 0; i < 128; i++) {
      const v = out12[0][i];
      assert.ok(Number.isFinite(v), '12-speaker mix produced non-finite sample');
      if (Math.abs(v) > max12) max12 = Math.abs(v);
      energy12 += v * v;
    }
  }
  assert.ok(max12 <= 1.0 && max12 > 0.45, `Expected 12-speaker mix in (0.45, 1.0], got ${max12}`);
  assert.ok(energy12 > 12, 'Expected substantial 12-speaker audio output');
  console.log(`PASS: 12-speaker simultaneous mix headroom & soft limiter verified (peak=${max12.toFixed(3)})`);

  // 12. Verify >600ms late-chunk drop guard prevents audio overlap / runaway lag
  const procCap = instantiatePlaybackWorklet(48000);
  for (let f = 0; f < 30; f++) {
    // 30 * 40ms = 1200ms burst pushed instantaneously
    procCap.port.onmessage({
      data: {
        type: 'pcm',
        speakerId: 'burst',
        samples: makeSpeechFrame(48000, 1920, f * 0.04, 0.4),
        preRollSamples: Math.round(0.15 * 48000),
        muted: false,
      },
    });
  }
  const burstState = procCap.speakers.get('burst');
  assert.ok(burstState, 'Expected burst speaker state');
  const maxAllowed = Math.round(0.6 * 48000);
  assert.ok(
    burstState.available <= maxAllowed,
    `Expected late-chunk drop ceiling <= ${maxAllowed} samples (600ms), got ${burstState.available}`
  );
  // Start active playback and push another 1500ms burst — verify hard drop guard holds ceiling <= 600ms
  const capOut = [new Float32Array(128)];
  procCap.process([], [capOut]);
  for (let f = 30; f < 68; f++) {
    procCap.port.onmessage({
      data: {
        type: 'pcm',
        speakerId: 'burst',
        samples: makeSpeechFrame(48000, 1920, f * 0.04, 0.4),
        preRollSamples: Math.round(0.15 * 48000),
        muted: false,
      },
    });
  }
  assert.ok(
    burstState.available <= maxAllowed,
    `Expected active late-chunk drop ceiling <= ${maxAllowed} samples (600ms), got ${burstState.available}`
  );
  console.log(`PASS: 600ms late-chunk drop guard kept queued audio at ${(burstState.available / 48000 * 1000).toFixed(1)}ms`);

  // 13. Verify Opus mono ~24kbps SDP tuning helper
  const sampleSdp = [
    'v=0',
    'm=audio 9 UDP/TLS/RTP/SAVPF 111 0',
    'a=rtpmap:111 opus/48000/2',
    'a=fmtp:111 minptime=10;useinbandfec=1',
    '',
  ].join('\r\n');
  const tunedSdp = preferOpusMono24kbps(sampleSdp);
  assert.ok(tunedSdp.includes('maxaveragebitrate=24000'), 'SDP missing maxaveragebitrate=24000');
  assert.ok(tunedSdp.includes('stereo=0'), 'SDP missing stereo=0');
  assert.ok(tunedSdp.includes('sprop-stereo=0'), 'SDP missing sprop-stereo=0');
  assert.ok(tunedSdp.includes('usedtx=1'), 'SDP missing usedtx=1');
  assert.ok(tunedSdp.includes('useinbandfec=1'), 'SDP missing useinbandfec=1');
  console.log('PASS: Opus mono ~24kbps SDP tuning verified');

  // 14. Verify CloudflareSfuManager falls back cleanly to WebSocket when secrets are absent
  const prevAppId = process.env.REALTIME_SFU_APP_ID;
  const prevToken = process.env.REALTIME_SFU_BEARER_TOKEN;
  delete process.env.REALTIME_SFU_APP_ID;
  delete process.env.REALTIME_SFU_BEARER_TOKEN;
  const unconfigured = new CloudflareSfuManager();
  assert.equal(unconfigured.isConfigured(), false);
  assert.equal(unconfigured.getActiveMode(), 'websocket');
  unconfigured.stopTimers();
  console.log('PASS: CloudflareSfuManager defaults to WebSocket with zero errors when secrets are absent');

  // 15. Multi-room Cloudflare SFU isolation & 500-user concurrency test (mocked fetch)
  process.env.REALTIME_SFU_APP_ID = 'test_app_id_123456';
  process.env.REALTIME_SFU_BEARER_TOKEN = 'test_bearer_token_secret';
  let sessionSeq = 0;
  let closedTracksCount = 0;
  let lastSubscribedTracks: Array<{ sessionId?: string; trackName?: string }> = [];

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (url.endsWith('/sessions/new')) {
      sessionSeq++;
      return new Response(JSON.stringify({ sessionId: `sess-${sessionSeq}` }), { status: 201 });
    }
    if (url.endsWith('/tracks/new')) {
      const tracks = (body.tracks || []).map((t: any, idx: number) => {
        if (t.location === 'local') {
          return { location: 'local', mid: t.mid || `mid-${idx}`, trackName: t.trackName };
        }
        lastSubscribedTracks = body.tracks;
        return { location: 'remote', mid: `rmid-${idx}`, trackName: t.trackName, sessionId: t.sessionId };
      });
      return new Response(
        JSON.stringify({
          sessionDescription: { type: 'answer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' },
          requiresImmediateRenegotiation: false,
          tracks,
        }),
        { status: 200 }
      );
    }
    if (url.endsWith('/tracks/close')) {
      closedTracksCount += Array.isArray(body.tracks) ? body.tracks.length : 0;
      return new Response(JSON.stringify({ tracks: body.tracks || [] }), { status: 200 });
    }
    if (url.endsWith('/renegotiate')) {
      return new Response(JSON.stringify({ sessionDescription: { type: 'answer', sdp: 'v=0\r\n' } }), { status: 200 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  }) as typeof fetch;

  try {
    const unpublishedEvents: Array<{ roomId: string; userId: string }> = [];
    let quotaTripped = false;
    const sfu = new CloudflareSfuManager({
      fetchImpl: mockFetch,
      onTrackUnpublished: (roomId, userId) => {
        unpublishedEvents.push({ roomId, userId });
      },
      onQuotaExceeded: () => {
        quotaTripped = true;
      },
    });
    assert.equal(sfu.isConfigured(), true);
    assert.equal(sfu.getActiveMode(), 'cloudflare');

    // Simulate 5 rooms with 100 users each (500 concurrent users total) and varying speakers
    const rooms = ['room-1', 'room-2', 'room-3', 'room-4', 'room-5'];
    const speakersPerRoom = [2, 4, 6, 3, 5];
    const userSessions = new Map<string, string>();
    for (let r = 0; r < rooms.length; r++) {
      const roomId = rooms[r];
      for (let u = 0; u < 100; u++) {
        const userId = `${roomId}-u${u}`;
        const { session } = await sfu.createSession(userId, roomId);
        userSessions.set(userId, session.sessionId);
        if (u < speakersPerRoom[r]) {
          await sfu.publishTrack(session, '0', {
            type: 'offer',
            sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n',
          });
        }
      }
    }

    // Verify exact room-scoped publisher counts
    for (let r = 0; r < rooms.length; r++) {
      assert.equal(sfu.getRoomPublishers(rooms[r]).length, speakersPerRoom[r]);
    }
    assert.equal(sfu.getPublicStatus().activeSessions, 500);

    // Verify strict room isolation: room-1 listener requesting room-2 speaker must NOT receive room-2 track
    const r1ListenerId = 'room-1-u90';
    const r1ListenerSess = sfu.getSession(userSessions.get(r1ListenerId)!)!;
    const r2Pub = sfu.getRoomPublishers('room-2')[0];
    const r1Pub = sfu.getRoomPublishers('room-1')[0];
    lastSubscribedTracks = [];
    const subRes = await sfu.subscribeTracks(r1ListenerSess, [r2Pub, r1Pub]);
    assert.equal(subRes.tracks.length, 1);
    assert.equal(subRes.tracks[0].publisherUserId, r1Pub.userId);
    assert.equal(lastSubscribedTracks.length, 1);
    assert.equal(lastSubscribedTracks[0].sessionId, r1Pub.sessionId);

    // Revoking room-1 speaker closes track & notifies only room-1 without affecting room-2
    const r1Before = sfu.getRoomPublishers('room-1').length;
    await sfu.revokeUserPublishInRoom('room-1', r1Pub.userId);
    assert.equal(sfu.getRoomPublishers('room-1').length, r1Before - 1);
    assert.equal(sfu.getRoomPublishers('room-2').length, speakersPerRoom[1]);
    assert.ok(closedTracksCount >= 1);
    assert.ok(unpublishedEvents.some((e) => e.roomId === 'room-1' && e.userId === r1Pub.userId));

    // Close one user session cleanly
    const beforeCloseCount = sfu.getPublicStatus().activeSessions;
    await sfu.closeSession(userSessions.get('room-1-u99')!);
    assert.equal(sfu.getPublicStatus().activeSessions, beforeCloseCount - 1);

    // 16. Verify 900 GiB monthly egress fallback & month rollover reset
    sfu.addEstimatedEgressBytes(CF_SFU_FALLBACK_THRESHOLD_BYTES);
    assert.equal(sfu.getActiveMode(), 'websocket');
    assert.equal(quotaTripped, true);

    // Advance clock to next month UTC -> automatic rollover resets counter and re-enables Cloudflare
    const nextMonthMs = Date.now() + 35 * 24 * 60 * 60 * 1000;
    assert.equal(sfu.isQuotaExceeded(nextMonthMs), false);
    assert.equal(sfu.getUsageSnapshot().estimatedBytes, 0);
    assert.equal(sfu.getActiveMode(), 'cloudflare');

    sfu.stopTimers();
    console.log('PASS: Multi-room Cloudflare SFU isolation (5 rooms / 500 users), revoke, 900GB fallback & rollover verified');
  } finally {
    if (prevAppId === undefined) delete process.env.REALTIME_SFU_APP_ID;
    else process.env.REALTIME_SFU_APP_ID = prevAppId;
    if (prevToken === undefined) delete process.env.REALTIME_SFU_BEARER_TOKEN;
    else process.env.REALTIME_SFU_BEARER_TOKEN = prevToken;
  }

  console.log('ALL PHASE 1 & PHASE 2 AUDIO TESTS PASSED');
}

void run().catch((err) => {
  console.error('AUDIO TEST FAILED:', err);
  process.exit(1);
});
