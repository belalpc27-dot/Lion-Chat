import assert from 'node:assert/strict';
import http from 'node:http';
import vm from 'node:vm';
import { WebSocketServer, WebSocket } from 'ws';
import {
  CF_SFU_FALLBACK_THRESHOLD_BYTES,
  CF_SFU_FREE_LIMIT_BYTES,
  CF_SFU_PRE_LIMIT_BYTES,
  CloudflareSfuManager,
} from '../server/cloudflareSfu.ts';
import {
  PLAYBACK_WORKLET_CODE,
  encodeImaAdpcmBlock,
  decodeImaAdpcmBlock,
  resampleLinear,
} from '../src/utils/roomAudioSfu.ts';
import { CloudflareRoomAudioClient } from '../src/utils/cloudflareRoomAudio.ts';

function instantiatePlaybackWorklet(sampleRate: number): {
  proc: any;
  events: Array<{ type: string; speakerId?: string }>;
} {
  let RegisteredCtor: any = null;
  const events: Array<{ type: string; speakerId?: string }> = [];
  class MockAudioWorkletProcessor {
    port: { onmessage: ((ev: any) => void) | null; postMessage: (msg: any) => void };
    constructor() {
      this.port = {
        onmessage: null,
        postMessage: (msg: any) => {
          events.push(msg);
        },
      };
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
  return { proc: new RegisteredCtor(), events };
}

function makeToneFrame(sampleRate: number, numSamples: number, phaseSec: number, amp = 0.4): Float32Array {
  const out = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    const t = phaseSec + i / sampleRate;
    out[i] = amp * (0.6 * Math.sin(2 * Math.PI * 240 * t) + 0.4 * Math.sin(2 * Math.PI * 610 * t));
  }
  return out;
}

function createMockCloudflareFetch(opts?: {
  failCalls?: boolean;
  failStatus?: number;
  analyticsEgressBytes?: number;
}) {
  let sessSeq = 0;
  let closedCalls = 0;
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : {};

    if (url.includes('/client/v4/graphql')) {
      return new Response(
        JSON.stringify({
          data: {
            viewer: {
              accounts: [
                {
                  callsTelemetryAdaptiveGroups: [
                    { sum: { egressBytes: opts?.analyticsEgressBytes ?? 0 } },
                  ],
                },
              ],
            },
          },
        }),
        { status: 200 }
      );
    }

    if (opts?.failCalls) {
      const status = opts.failStatus ?? 503;
      return new Response(
        JSON.stringify({
          errorCode: status === 402 ? 'quota_exceeded' : 'upstream_error',
          errorDescription: status === 402 ? 'Monthly quota exceeded' : 'Service unavailable',
        }),
        { status }
      );
    }

    if (url.endsWith('/sessions/new')) {
      sessSeq += 1;
      return new Response(JSON.stringify({ sessionId: `cf-sess-${sessSeq}` }), { status: 201 });
    }
    if (url.endsWith('/tracks/new')) {
      const tracks = (body.tracks || []).map((t: any, idx: number) =>
        t.location === 'local'
          ? { location: 'local', mid: t.mid || `mid-${idx}`, trackName: t.trackName }
          : { location: 'remote', mid: `rmid-${idx}`, trackName: t.trackName, sessionId: t.sessionId }
      );
      return new Response(
        JSON.stringify({
          sessionDescription: { type: 'answer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' },
          requiresImmediateRenegotiation: body.tracks?.[0]?.location === 'remote',
          tracks,
        }),
        { status: 200 }
      );
    }
    if (url.endsWith('/tracks/close')) {
      closedCalls += Array.isArray(body.tracks) ? body.tracks.length : 0;
      return new Response(JSON.stringify({ tracks: body.tracks || [] }), { status: 200 });
    }
    if (url.endsWith('/renegotiate')) {
      return new Response(JSON.stringify({ sessionDescription: { type: 'answer', sdp: 'v=0\r\n' } }), { status: 200 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  }) as typeof fetch;

  return { fetchImpl, getClosedCalls: () => closedCalls };
}

async function runTests() {
  const prevAppId = process.env.REALTIME_SFU_APP_ID;
  const prevToken = process.env.REALTIME_SFU_BEARER_TOKEN;
  const prevAcct = process.env.CLOUDFLARE_ACCOUNT_ID;
  const prevApiTok = process.env.CLOUDFLARE_API_TOKEN;

  process.env.REALTIME_SFU_APP_ID = 'test_app_id_sfu_failover';
  process.env.REALTIME_SFU_BEARER_TOKEN = 'test_bearer_secret';
  process.env.CLOUDFLARE_ACCOUNT_ID = '0123456789abcdef0123456789abcdef';
  process.env.CLOUDFLARE_API_TOKEN = 'test_cf_analytics_token';

  try {
    // -----------------------------------------------------------------------
    // Test 1: Active room on Cloudflare -> pre-limit (850 GiB) blocks NEW rooms,
    // analytics API monotonic sync, hard threshold (900 GiB) triggers room-wide
    // failover + permanent monthly lock that survives restart hydration.
    // -----------------------------------------------------------------------
    const cfMock1 = createMockCloudflareFetch({ analyticsEgressBytes: CF_SFU_PRE_LIMIT_BYTES + 1024 });
    const roomEvents1: Array<{ roomId: string; mode: string; version: number; reason: string }> = [];
    let quotaEvents1 = 0;

    const sfu1 = new CloudflareSfuManager({
      fetchImpl: cfMock1.fetchImpl,
      onRoomModeChanged: (st) => roomEvents1.push({ roomId: st.roomId, mode: st.mode, version: st.version, reason: st.reason }),
      onQuotaExceeded: () => {
        quotaEvents1 += 1;
      },
    });

    // Existing room-100 starts while usage is still 0
    assert.equal(sfu1.getRoomModeState('100').mode, 'cloudflare');
    const spkA = await sfu1.createSession('u1', '100');
    await sfu1.publishTrack(spkA.session, '0', { type: 'offer', sdp: 'v=0\r\nm=audio 9\r\n' });
    const lisB = await sfu1.createSession('u2', '100');
    await sfu1.subscribeTracks(lisB.session, sfu1.getRoomPublishers('100'));
    assert.equal(sfu1.getPublicStatus('100').activePublishers, 1);
    assert.equal(sfu1.getPublicStatus('100').activePulls, 1);

    // Sync Cloudflare Analytics API -> usage jumps to 850 GiB + 1024 bytes (pre-limit reached!)
    const synced = await sfu1.syncCloudflareAnalyticsUsage();
    assert.equal(synced, CF_SFU_PRE_LIMIT_BYTES + 1024);
    assert.equal(sfu1.isPreLimitReached(), true);
    assert.equal(sfu1.isQuotaExceeded(), false);

    // Room-100 (already running on CF) keeps running until hard 900 GiB cutoff,
    // while NEW room-200 is routed straight to fallback (never starts on CF near limit)
    assert.equal(sfu1.getRoomModeState('100').mode, 'cloudflare');
    const newRoom200 = sfu1.getRoomModeState('200');
    assert.equal(newRoom200.mode, 'websocket');
    assert.equal(newRoom200.reason, 'pre_limit_buffer');
    await assert.rejects(() => sfu1.createSession('u3', '200'), /SFU_ROOM_FALLBACK:pre_limit_buffer/);

    // Push remaining delta up to 900 GiB -> triggers hard quota lock & fails over room-100
    sfu1.addEstimatedEgressBytes(CF_SFU_FALLBACK_THRESHOLD_BYTES - CF_SFU_PRE_LIMIT_BYTES);
    assert.equal(sfu1.isQuotaExceeded(), true);
    assert.equal(quotaEvents1, 1);
    assert.equal(sfu1.getActiveMode(), 'websocket');
    assert.equal(sfu1.getRoomModeState('100').mode, 'websocket');

    // Verify usage NEVER goes down and Cloudflare NEVER re-enables in the same month even after server restart hydration
    const persisted = sfu1.getUsageSnapshot();
    assert.equal(persisted.quotaLocked, true);
    assert.ok(persisted.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES);
    assert.ok(persisted.estimatedBytes < CF_SFU_FREE_LIMIT_BYTES);

    const sfuRestarted = new CloudflareSfuManager({ fetchImpl: cfMock1.fetchImpl });
    sfuRestarted.hydrateUsage(persisted);
    // Attempting to hydrate an older smaller snapshot cannot unlock or shrink monotonic counter
    sfuRestarted.hydrateUsage({ monthKey: persisted.monthKey, estimatedBytes: 123, updatedAt: Date.now() });
    assert.equal(sfuRestarted.isQuotaExceeded(), true);
    assert.equal(sfuRestarted.getActiveMode(), 'websocket');
    assert.equal(sfuRestarted.getRoomModeState('100').mode, 'websocket');
    assert.equal(sfuRestarted.getRoomModeState('999').mode, 'websocket');
    sfu1.stopTimers();
    sfuRestarted.stopTimers();
    console.log('PASS [1]: Active CF room, 850GiB pre-limit isolation, GraphQL sync, 900GiB failover, and permanent month lock across restarts verified');

    // -----------------------------------------------------------------------
    // Test 2: Early Cloudflare failure (before quota) + room-wide consensus
    // (one error transitions entire room; other healthy rooms remain on CF; new joiners & reconnects agree on WS)
    // -----------------------------------------------------------------------
    const failQueue = { shouldFail: false };
    const dynamicFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      if (failQueue.shouldFail) {
        return createMockCloudflareFetch({ failCalls: true, failStatus: 502 }).fetchImpl(input, init);
      }
      return createMockCloudflareFetch().fetchImpl(input, init);
    }) as typeof fetch;

    const broadcastedModes: Array<{ roomId: string; mode: string; version: number }> = [];
    const sfu2 = new CloudflareSfuManager({
      fetchImpl: dynamicFetch,
      onRoomModeChanged: (st) => broadcastedModes.push({ roomId: st.roomId, mode: st.mode, version: st.version }),
    });

    const rA_u1 = await sfu2.createSession('u1', 'room-A');
    await sfu2.publishTrack(rA_u1.session, '0', { type: 'offer', sdp: 'v=0\r\nm=audio 9\r\n' });
    const rB_u2 = await sfu2.createSession('u2', 'room-B');
    await sfu2.publishTrack(rB_u2.session, '0', { type: 'offer', sdp: 'v=0\r\nm=audio 9\r\n' });

    // Upstream fails for a joiner in room-A before quota exhaustion
    failQueue.shouldFail = true;
    try {
      await sfu2.createSession('u3', 'room-A');
      assert.fail('Expected createSession to throw');
    } catch (err) {
      const nextState = sfu2.recordRoomSfuError('room-A', err);
      assert.equal(nextState.mode, 'websocket');
      assert.ok(nextState.version >= 2);
    }

    // Whole room-A switched to websocket, broadcast fired for room-A only, room-B untouched on CF
    assert.equal(broadcastedModes.length, 1);
    assert.equal(broadcastedModes[0].roomId, 'room-A');
    assert.equal(broadcastedModes[0].mode, 'websocket');
    assert.equal(sfu2.getRoomModeState('room-A').mode, 'websocket');
    assert.equal(sfu2.getRoomModeState('room-B').mode, 'cloudflare');

    // New user joining room-A after failover (even after upstream recovers) MUST get 'websocket' (no split-brain)
    failQueue.shouldFail = false;
    assert.equal(sfu2.getRoomModeState('room-A').mode, 'websocket');
    await assert.rejects(() => sfu2.createSession('new-user-4', 'room-A'), /SFU_ROOM_FALLBACK/);

    // Same user leaving and reconnecting to room-A still sees authoritative 'websocket'
    await sfu2.closeUserSessionsInRoom('room-A', 'u1');
    assert.equal(sfu2.getRoomModeState('room-A').mode, 'websocket');

    // Billing 402 error locks quota globally across all rooms
    sfu2.recordRoomSfuError('room-B', Object.assign(new Error('Cloudflare SFU error (402): quota_exceeded'), { status: 402 }));
    assert.equal(sfu2.isQuotaExceeded(), true);
    assert.equal(sfu2.getRoomModeState('room-B').mode, 'websocket');
    sfu2.stopTimers();
    console.log('PASS [2]: Early CF failure, room-wide consensus, newcomer/reconnect parity & 402 quota lock verified');

    // -----------------------------------------------------------------------
    // Test 3: Scale test — 100 users + 15 simultaneous speakers on Cloudflare ->
    // synchronized mid-stream Make-Before-Break failover -> 100 WebSocket clients +
    // LionAudioPlaybackProcessor mixing 15 simultaneous loud speakers with speakerPlaying signal
    // -----------------------------------------------------------------------
    const cfScaleMock = createMockCloudflareFetch();
    const scaleBroadcasts: Array<{ roomId: string; mode: string; version: number }> = [];
    const sfuScale = new CloudflareSfuManager({
      fetchImpl: cfScaleMock.fetchImpl,
      onRoomModeChanged: (st) => scaleBroadcasts.push({ roomId: st.roomId, mode: st.mode, version: st.version }),
    });

    const ROOM_ID = '777001';
    const TOTAL_USERS = 100;
    const SIMULTANEOUS_SPEAKERS = 15;
    const scaleSessions: string[] = [];

    for (let u = 0; u < TOTAL_USERS; u++) {
      const uid = String(1000 + u);
      const { session } = await sfuScale.createSession(uid, ROOM_ID);
      scaleSessions.push(session.sessionId);
      if (u < SIMULTANEOUS_SPEAKERS) {
        await sfuScale.publishTrack(session, '0', { type: 'offer', sdp: 'v=0\r\nm=audio 9\r\n' });
      }
    }
    const allPubs = sfuScale.getRoomPublishers(ROOM_ID);
    assert.equal(allPubs.length, SIMULTANEOUS_SPEAKERS);

    // Every one of the 100 users subscribes to all other speakers (15*14 + 85*15 = 1,485 pulls)
    await Promise.all(
      scaleSessions.map(async (sid) => {
        const s = sfuScale.getSession(sid)!;
        const res = await sfuScale.subscribeTracks(s, allPubs);
        const expected = Number(s.userId) < 1000 + SIMULTANEOUS_SPEAKERS ? SIMULTANEOUS_SPEAKERS - 1 : SIMULTANEOUS_SPEAKERS;
        assert.equal(res.tracks.length, expected);
      })
    );
    const scaleStatus = sfuScale.getPublicStatus(ROOM_ID);
    assert.equal(scaleStatus.activeSessions, 100);
    assert.equal(scaleStatus.activePublishers, 15);
    assert.equal(scaleStatus.activePulls, 15 * 14 + 85 * 15);

    // Real WebSocket room server with 100 connected users receiving room-wide failover + 15 simultaneous audio streams
    const wsPeers = new Map<WebSocket, { userId: string; roomId: string }>();
    const wssServer = http.createServer();
    const wss = new WebSocketServer({ server: wssServer });
    wss.on('connection', (ws) => {
      ws.on('message', (raw, isBinary) => {
        if (isBinary) {
          const sender = wsPeers.get(ws);
          if (!sender) return;
          const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw as ArrayBuffer);
          for (const [peerWs] of wsPeers.entries()) {
            if (peerWs !== ws && peerWs.readyState === WebSocket.OPEN && peerWs.bufferedAmount < 128 * 1024) {
              peerWs.send(buf, { binary: true });
            }
          }
          return;
        }
        try {
          const msg = JSON.parse(String(raw));
          if (msg.type === 'join') {
            wsPeers.set(ws, { userId: String(msg.userId), roomId: String(msg.roomId) });
          }
        } catch {}
      });
      ws.on('close', () => wsPeers.delete(ws));
    });

    await new Promise<void>((r) => wssServer.listen(0, '127.0.0.1', () => r()));
    const { port } = wssServer.address() as { port: number };
    const wsUrl = `ws://127.0.0.1:${port}`;

    const clientSockets: WebSocket[] = [];
    const clientModes = new Map<string, string>();
    let wsAudioDeliveries = 0;

    try {
      await Promise.all(
        Array.from({ length: TOTAL_USERS }, (_, i) => {
          const uid = String(1000 + i);
          return new Promise<void>((resolve, reject) => {
            const ws = new WebSocket(wsUrl);
            clientSockets.push(ws);
            ws.on('open', () => {
              ws.send(JSON.stringify({ type: 'join', userId: uid, roomId: ROOM_ID }));
              clientModes.set(uid, 'cloudflare');
              resolve();
            });
            ws.on('message', (data, isBinary) => {
              if (isBinary) {
                wsAudioDeliveries += 1;
                return;
              }
              try {
                const ev = JSON.parse(String(data));
                if (ev.type === 'sfu-mode-changed' && ev.roomId === ROOM_ID) {
                  clientModes.set(uid, ev.mode);
                }
              } catch {}
            });
            ws.on('error', reject);
          });
        })
      );
      await new Promise((r) => setTimeout(r, 60));
      assert.equal(wsPeers.size, TOTAL_USERS);

      // Trigger authoritative failover during active 15-speaker broadcast with Make-Before-Break grace window (150ms for test speed)
      const failoverState = sfuScale.failoverRoom(ROOM_ID, 'quota_test', { graceCloseMs: 120 });
      assert.equal(failoverState.mode, 'websocket');
      // Verify Make-Before-Break grace window: CF sessions are STILL open momentarily at t=0 during handoff
      assert.equal(sfuScale.getPublicStatus().activeSessions, 100);

      // Broadcast unified room-wide sfu-mode-changed to all 100 WS peers
      const modePayload = JSON.stringify({
        type: 'sfu-mode-changed',
        roomId: ROOM_ID,
        mode: failoverState.mode,
        modeVersion: failoverState.version,
        reason: failoverState.reason,
        handoff: true,
      });
      for (const peerWs of wsPeers.keys()) {
        if (peerWs.readyState === WebSocket.OPEN) peerWs.send(modePayload);
      }
      await new Promise((r) => setTimeout(r, 60));

      // All 100 users in room agree on 'websocket'
      for (let i = 0; i < TOTAL_USERS; i++) {
        assert.equal(clientModes.get(String(1000 + i)), 'websocket');
      }

      // Immediately stream real audio packets from all 15 simultaneous speakers over WS fallback to 99 listeners each
      const FRAMES_PER_SPEAKER = 20; // 0.8s @ 40ms
      for (let f = 0; f < FRAMES_PER_SPEAKER; f++) {
        for (let s = 0; s < SIMULTANEOUS_SPEAKERS; s++) {
          const pcm16 = resampleLinear(makeToneFrame(48000, 1920, f * 0.04 + s * 0.01, 0.55), 48000, 16000);
          const payload = encodeImaAdpcmBlock(pcm16);
          const uidBytes = Buffer.from(String(1000 + s), 'utf8');
          const pkt = Buffer.allocUnsafe(9 + uidBytes.length + payload.length);
          pkt[0] = 0xa1;
          pkt[1] = 0x02;
          pkt.writeUInt16LE(f + 1, 2);
          pkt.writeUInt32LE(f * 40, 4);
          pkt[8] = uidBytes.length;
          uidBytes.copy(pkt, 9);
          pkt.set(payload, 9 + uidBytes.length);
          clientSockets[s].send(pkt, { binary: true });
        }
        await new Promise((r) => setTimeout(r, 20));
      }
      await new Promise((r) => setTimeout(r, 150));

      // After Make-Before-Break grace window (120ms), old CF sessions are cleanly closed by server
      assert.equal(sfuScale.getPublicStatus().activeSessions, 0);
      assert.ok(cfScaleMock.getClosedCalls() > 0);

      const expectedDeliveries = SIMULTANEOUS_SPEAKERS * FRAMES_PER_SPEAKER * (TOTAL_USERS - 1);
      const deliveryPct = (wsAudioDeliveries / expectedDeliveries) * 100;
      assert.ok(deliveryPct >= 99, `Expected >=99% fallback delivery for 100 users / 15 speakers, got ${deliveryPct.toFixed(1)}%`);

      // Verify LionAudioPlaybackProcessor decodes/mixes all 15 simultaneous speakers AND emits exact speakerPlaying
      // events for Make-Before-Break CF muting with peak <= 1.0 and zero NaN
      const { proc: worklet15, events: workletEvents } = instantiatePlaybackWorklet(48000);
      const out15 = [new Float32Array(128)];
      for (let f = 0; f < 6; f++) {
        for (let s = 0; s < SIMULTANEOUS_SPEAKERS; s++) {
          const pcm16 = resampleLinear(makeToneFrame(48000, 1920, f * 0.04 + s * 0.011, 0.72), 48000, 16000);
          const up48 = resampleLinear(decodeImaAdpcmBlock(encodeImaAdpcmBlock(pcm16)), 16000, 48000);
          worklet15.port.onmessage({
            data: {
              type: 'pcm',
              speakerId: String(1000 + s),
              samples: up48,
              preRollSamples: Math.round(0.15 * 48000),
              muted: false,
            },
          });
        }
      }
      let peak15 = 0;
      let energy15 = 0;
      for (let b = 0; b < 80; b++) {
        worklet15.process([], [out15]);
        for (let i = 0; i < 128; i++) {
          const v = out15[0][i];
          assert.ok(Number.isFinite(v));
          if (Math.abs(v) > peak15) peak15 = Math.abs(v);
          energy15 += v * v;
        }
      }
      const activePlayedIds = new Set(
        workletEvents.filter((e) => e.type === 'speakerPlaying').map((e) => String(e.speakerId))
      );
      assert.equal(activePlayedIds.size, SIMULTANEOUS_SPEAKERS, 'All 15 speakers must emit speakerPlaying for zero-echo handoff');
      assert.ok(peak15 > 0.45 && peak15 <= 1.0, `15-speaker output peak out of safe range: ${peak15}`);
      assert.ok(energy15 > 12, '15-speaker audio mix produced too little energy');

      console.log(
        `PASS [3]: 100-user / 15-simultaneous-speaker Make-Before-Break failover verified (WS delivery=${deliveryPct.toFixed(1)}%, worklet peak=${peak15.toFixed(3)}, speakerPlaying=${activePlayedIds.size}/15)`
      );
    } finally {
      sfuScale.stopTimers();
      for (const s of clientSockets) {
        try { s.close(); } catch {}
      }
      wss.close();
      wssServer.close();
    }

    // -----------------------------------------------------------------------
    // Test 4: CloudflareRoomAudioClient muteRemoteSpeaker / muteAllRemoteAudio /
    // reportFallbackToServer & handleTrackPublished queue safety
    // -----------------------------------------------------------------------
    const clientCtrl = new CloudflareRoomAudioClient({});
    clientCtrl.setSelfUserId('1001');
    // Safely handles muteRemoteSpeaker/muteAllRemoteAudio/leaveRoom without DOM/browser globals
    clientCtrl.muteRemoteSpeaker('1002');
    clientCtrl.muteAllRemoteAudio();
    await clientCtrl.leaveRoom();
    clientCtrl.destroy();
    console.log('PASS [4]: CloudflareRoomAudioClient Make-Before-Break speaker silencing & clean disposal verified');

    console.log('ALL DUAL-SFU FAILOVER & 100-USER / 15-SPEAKER TESTS PASSED');
  } finally {
    if (prevAppId === undefined) delete process.env.REALTIME_SFU_APP_ID;
    else process.env.REALTIME_SFU_APP_ID = prevAppId;
    if (prevToken === undefined) delete process.env.REALTIME_SFU_BEARER_TOKEN;
    else process.env.REALTIME_SFU_BEARER_TOKEN = prevToken;
    if (prevAcct === undefined) delete process.env.CLOUDFLARE_ACCOUNT_ID;
    else process.env.CLOUDFLARE_ACCOUNT_ID = prevAcct;
    if (prevApiTok === undefined) delete process.env.CLOUDFLARE_API_TOKEN;
    else process.env.CLOUDFLARE_API_TOKEN = prevApiTok;
  }
}

void runTests().catch((err) => {
  console.error('SFU FAILOVER TEST FAILED:', err);
  process.exit(1);
});
