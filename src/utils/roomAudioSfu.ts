// Client-side Binary WebSocket Audio SFU Engine for Voice Rooms (50-100+ users)
// Primary codec: WebCodecs Opus 48kHz mono (24kbps, 40ms frames)
// Universal fallback: 16kHz mono 4-bit IMA-ADPCM (40ms frames for older WebViews)
// Single shared AudioContext + AudioWorklet ring-buffer mixer for stutter-free multi-speaker Android & Web playback

import {
  setUserVoiceLevel,
  clearUserVoiceLevel,
  clearAllVoiceLevels,
} from './voiceLevelStore.ts';

export type RoomAudioCodecMode = 'opus' | 'adpcm';

export const ROOM_AUDIO_MAGIC = 0xa1;
export const CODEC_OPUS = 0x01;
export const CODEC_ADPCM = 0x02;

export const OPUS_SAMPLE_RATE = 48000;
export const OPUS_FRAME_SAMPLES = 1920; // 40ms @ 48kHz
export const OPUS_FRAME_DURATION_US = 40000;
export const OPUS_BITRATE = 24000;

export const ADPCM_SAMPLE_RATE = 16000;
export const ADPCM_FRAME_SAMPLES = 640; // 40ms @ 16kHz

/**
 * Adaptive Voice Activity Detector (VAD) with ambient noise-floor tracking,
 * hysteresis (separate open/hold thresholds), brief attack check, and hangover.
 */
export class AdaptiveVoiceDetector {
  private noiseFloor = 0.0025;
  private isOpen = false;
  private lastVoiceAt = 0;
  private attackFrames = 0;

  private readonly minFloor: number;
  private readonly maxFloor: number;
  private readonly openRatio: number;
  private readonly holdRatio: number;
  private readonly minOpenRms: number;
  private readonly hangoverMs: number;
  private readonly attackFramesNeeded: number;

  constructor(opts?: {
    minFloor?: number;
    maxFloor?: number;
    openRatio?: number;
    holdRatio?: number;
    minOpenRms?: number;
    hangoverMs?: number;
    attackFramesNeeded?: number;
  }) {
    this.minFloor = opts?.minFloor ?? 0.0012;
    this.maxFloor = opts?.maxFloor ?? 0.020;
    this.openRatio = opts?.openRatio ?? 2.0;
    this.holdRatio = opts?.holdRatio ?? 1.40;
    this.minOpenRms = opts?.minOpenRms ?? 0.0032;
    this.hangoverMs = opts?.hangoverMs ?? 420;
    this.attackFramesNeeded = opts?.attackFramesNeeded ?? 1;
  }

  public reset(nowMs = 0): void {
    this.noiseFloor = 0.0025;
    this.isOpen = false;
    this.lastVoiceAt = nowMs;
    this.attackFrames = 0;
  }

  public getNoiseFloor(): number {
    return this.noiseFloor;
  }

  public getIsOpen(): boolean {
    return this.isOpen;
  }

  public process(rms: number, nowMs: number, freezeNoiseFloorRise = false): boolean {
    const safeRms = Number.isFinite(rms) && rms >= 0 ? rms : 0;

    if (safeRms < this.noiseFloor) {
      this.noiseFloor = Math.max(this.minFloor, this.noiseFloor * 0.85 + safeRms * 0.15);
    } else if (!this.isOpen && !freezeNoiseFloorRise) {
      // Drift upward gently so Android speakerphone AEC pumping never raises the gate over quiet speech
      this.noiseFloor = Math.min(this.maxFloor, this.noiseFloor * 0.994 + safeRms * 0.006);
    }

    const openThreshold = Math.max(this.minOpenRms, this.noiseFloor * this.openRatio);
    const holdThreshold = Math.max(this.minOpenRms * 0.65, this.noiseFloor * this.holdRatio);

    if (this.isOpen) {
      if (safeRms >= holdThreshold) {
        this.lastVoiceAt = nowMs;
        return true;
      }
      if (nowMs - this.lastVoiceAt <= this.hangoverMs) {
        return true;
      }
      this.isOpen = false;
      this.attackFrames = 0;
      return false;
    }

    if (safeRms >= openThreshold) {
      this.attackFrames += 1;
      if (this.attackFrames >= this.attackFramesNeeded) {
        this.isOpen = true;
        this.lastVoiceAt = nowMs;
        return true;
      }
      if (safeRms >= openThreshold * 2.0) {
        this.isOpen = true;
        this.lastVoiceAt = nowMs;
        return true;
      }
      return false;
    }

    this.attackFrames = 0;
    return false;
  }
}

/**
 * Computes adaptive playout delay target (seconds) from observed inter-packet arrival jitter.
 * Clamped smoothly between 95ms (clean Wi-Fi) and 240ms (jittery mobile networks) so mid-word
 * arrival spikes never starve the playback ring buffer.
 */
export function computeAdaptiveJitterTargetSec(jitterSec: number): number {
  const safeJitter = Number.isFinite(jitterSec) && jitterSec > 0 ? jitterSec : 0;
  const target = 0.15 + safeJitter * 2.2;
  return Math.max(0.15, Math.min(0.28, target));
}

// Standard IMA-ADPCM tables
const IMA_INDEX_TABLE = new Int8Array([
  -1, -1, -1, -1, 2, 4, 6, 8,
  -1, -1, -1, -1, 2, 4, 6, 8,
]);

const IMA_STEP_TABLE = new Int16Array([
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31,
  34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143,
  157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658,
  724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024,
  3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899,
  15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
]);

let cachedOpusSupportPromise: Promise<boolean> | null = null;
let cachedOpusDtxSupported = false;

export function isOpusDtxFecSupported(): boolean {
  return cachedOpusDtxSupported;
}

export function detectOpusWebCodecsSupport(): Promise<boolean> {
  if (cachedOpusSupportPromise) return cachedOpusSupportPromise;
  cachedOpusSupportPromise = (async () => {
    try {
      const Enc = (globalThis as any).AudioEncoder;
      const Dec = (globalThis as any).AudioDecoder;
      if (typeof Enc !== 'function' || typeof Dec !== 'function' || typeof (globalThis as any).AudioData !== 'function') {
        return false;
      }
      const encCheck = await Enc.isConfigSupported({
        codec: 'opus',
        sampleRate: OPUS_SAMPLE_RATE,
        numberOfChannels: 1,
        bitrate: OPUS_BITRATE,
      });
      if (!encCheck?.supported) return false;

      const decCheck = await Dec.isConfigSupported({
        codec: 'opus',
        sampleRate: OPUS_SAMPLE_RATE,
        numberOfChannels: 1,
      });
      if (!decCheck?.supported) return false;

      try {
        const dtxCheck = await Enc.isConfigSupported({
          codec: 'opus',
          sampleRate: OPUS_SAMPLE_RATE,
          numberOfChannels: 1,
          bitrate: OPUS_BITRATE,
          opus: {
            frameDuration: OPUS_FRAME_DURATION_US,
            application: 'voip',
            usedtx: true,
            useinbandfec: true,
          },
        });
        cachedOpusDtxSupported = Boolean(dtxCheck?.supported);
      } catch {
        cachedOpusDtxSupported = false;
      }
      return true;
    } catch {
      return false;
    }
  })();
  return cachedOpusSupportPromise;
}

export function resampleLinear(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || input.length === 0) return input;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLen);
  const downsample = ratio > 1.4;
  const maxIdx = input.length - 1;
  for (let i = 0; i < outLen; i++) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    if (downsample) {
      const prev = input[idx > 0 ? idx - 1 : 0];
      const cur = input[idx] ?? 0;
      const nxt = input[idx < maxIdx ? idx + 1 : maxIdx];
      const filtered0 = prev * 0.25 + cur * 0.5 + nxt * 0.25;
      const idx1 = Math.min(idx + 1, maxIdx);
      const prev1 = input[idx1 > 0 ? idx1 - 1 : 0];
      const cur1 = input[idx1] ?? cur;
      const nxt1 = input[idx1 < maxIdx ? idx1 + 1 : maxIdx];
      const filtered1 = prev1 * 0.25 + cur1 * 0.5 + nxt1 * 0.25;
      out[i] = filtered0 + (filtered1 - filtered0) * frac;
    } else {
      const s0 = input[idx] ?? 0;
      const s1 = input[Math.min(idx + 1, maxIdx)] ?? s0;
      out[i] = s0 + (s1 - s0) * frac;
    }
  }
  return out;
}

/**
 * Phase-continuous streaming linear resampler with fractional accumulator and tail carry-over.
 * Eliminates micro-glitches, clicks, and pitch drift on 44.1kHz<->48kHz<->16kHz chunk boundaries
 * (especially on Android devices running at 44.1kHz or ScriptProcessor(1024) fallback).
 */
export class StreamingResampler {
  private prevSample = 0;
  private prevPrevSample = 0;
  private hasHistory = false;
  private phase = 0;
  private lastFromRate = 0;
  private lastToRate = 0;

  public reset(): void {
    this.prevSample = 0;
    this.prevPrevSample = 0;
    this.hasHistory = false;
    this.phase = 0;
    this.lastFromRate = 0;
    this.lastToRate = 0;
  }

  public process(input: Float32Array, fromRate: number, toRate: number): Float32Array {
    if (input.length === 0) return input;
    if (fromRate === toRate) {
      this.reset();
      return input;
    }
    if (this.lastFromRate !== fromRate || this.lastToRate !== toRate) {
      this.reset();
      this.lastFromRate = fromRate;
      this.lastToRate = toRate;
    }

    const ratio = fromRate / toRate;
    const downsample = ratio > 1.4;
    const n = input.length;

    const getSample = (idx: number): number => {
      if (idx >= n) return input[n - 1];
      if (idx >= 0) return input[idx];
      if (idx === -1) return this.hasHistory ? this.prevSample : input[0];
      return this.hasHistory ? this.prevPrevSample : input[0];
    };

    // Estimate exact number of output samples with carried fractional phase
    let pos = this.phase;
    const estCap = Math.max(1, Math.ceil((n - pos) / ratio) + 2);
    const tmp = new Float32Array(estCap);
    let outIdx = 0;

    while (pos < n - 1 || (pos < n && !downsample)) {
      if (outIdx >= tmp.length) break;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      if (downsample) {
        const f0 = getSample(idx - 1) * 0.25 + getSample(idx) * 0.5 + getSample(idx + 1) * 0.25;
        const f1 = getSample(idx) * 0.25 + getSample(idx + 1) * 0.5 + getSample(idx + 2) * 0.25;
        tmp[outIdx++] = f0 + (f1 - f0) * frac;
      } else {
        const s0 = getSample(idx);
        const s1 = getSample(idx + 1);
        tmp[outIdx++] = s0 + (s1 - s0) * frac;
      }
      pos += ratio;
    }

    this.phase = pos - n;
    if (n >= 2) {
      this.prevPrevSample = input[n - 2];
      this.prevSample = input[n - 1];
    } else {
      this.prevPrevSample = this.hasHistory ? this.prevSample : input[0];
      this.prevSample = input[0];
    }
    this.hasHistory = true;

    return outIdx === tmp.length ? tmp : tmp.subarray(0, outIdx);
  }
}

export function encodeImaAdpcmBlock(
  samples: Float32Array,
  stepState?: { index: number }
): Uint8Array {
  const count = samples.length;
  const nibbleBytes = Math.ceil(count / 2);
  const out = new Uint8Array(4 + nibbleBytes);
  const view = new DataView(out.buffer);

  let predictor = Math.max(-32768, Math.min(32767, Math.round((samples[0] || 0) * 32767)));
  let stepIndex = Math.max(0, Math.min(88, stepState ? stepState.index | 0 : 24));
  view.setInt16(0, predictor, true);
  out[2] = stepIndex;
  out[3] = 0;

  let outByte = 4;
  let highNibble = false;
  let currentByte = 0;

  for (let i = 0; i < count; i++) {
    const pcm = Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767)));
    let step = IMA_STEP_TABLE[stepIndex];
    let diff = pcm - predictor;
    let nibble = 0;
    if (diff < 0) {
      nibble = 8;
      diff = -diff;
    }

    let delta = step >> 3;
    if (diff >= step) {
      nibble |= 4;
      diff -= step;
      delta += step;
    }
    step >>= 1;
    if (diff >= step) {
      nibble |= 2;
      diff -= step;
      delta += step;
    }
    step >>= 1;
    if (diff >= step) {
      nibble |= 1;
      delta += step;
    }

    if (nibble & 8) {
      predictor -= delta;
    } else {
      predictor += delta;
    }
    if (predictor > 32767) predictor = 32767;
    else if (predictor < -32768) predictor = -32768;

    stepIndex += IMA_INDEX_TABLE[nibble];
    if (stepIndex < 0) stepIndex = 0;
    else if (stepIndex > 88) stepIndex = 88;

    if (!highNibble) {
      currentByte = nibble & 0x0f;
      highNibble = true;
    } else {
      out[outByte++] = currentByte | ((nibble & 0x0f) << 4);
      highNibble = false;
      currentByte = 0;
    }
  }

  if (highNibble && outByte < out.length) {
    out[outByte] = currentByte;
  }

  if (stepState) {
    stepState.index = stepIndex;
  }

  return out;
}

export function decodeImaAdpcmBlock(payload: Uint8Array): Float32Array {
  if (payload.length < 5) return new Float32Array(0);
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  let predictor = view.getInt16(0, true);
  let stepIndex = Math.max(0, Math.min(88, payload[2]));

  const nibbleDataLen = payload.length - 4;
  const out = new Float32Array(nibbleDataLen * 2);
  let outIdx = 0;

  for (let i = 4; i < payload.length; i++) {
    const byteVal = payload[i];
    for (let shift = 0; shift <= 4; shift += 4) {
      const nibble = (byteVal >> shift) & 0x0f;
      const step = IMA_STEP_TABLE[stepIndex];
      let delta = step >> 3;
      if (nibble & 4) delta += step;
      if (nibble & 2) delta += step >> 1;
      if (nibble & 1) delta += step >> 2;

      if (nibble & 8) predictor -= delta;
      else predictor += delta;
      if (predictor > 32767) predictor = 32767;
      else if (predictor < -32768) predictor = -32768;

      stepIndex += IMA_INDEX_TABLE[nibble];
      if (stepIndex < 0) stepIndex = 0;
      else if (stepIndex > 88) stepIndex = 88;

      out[outIdx++] = predictor / 32768;
    }
  }

  // Note: Do NOT attenuate packet edges here — per-packet edge zeroing creates a 25Hz chop/buzz.
  // Fade-in/out at true speech start & underruns is handled smoothly in the playback ring buffer.
  return out;
}

/**
 * Batches 128-sample Web Audio quanta into ~20ms chunks inside the audio thread,
 * slashing main-thread postMessage wakeups by ~7.5x on Android WebViews.
 */
const CAPTURE_WORKLET_CODE = `
class LionAudioCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunkLen = Math.max(512, Math.round(sampleRate * 0.02));
    this.buf = new Float32Array(this.chunkLen);
    this.offset = 0;
  }
  process(inputs) {
    const input = inputs[0];
    const ch = input && input[0];
    if (!ch || ch.length === 0) return true;
    let i = 0;
    while (i < ch.length) {
      const take = Math.min(this.chunkLen - this.offset, ch.length - i);
      this.buf.set(ch.subarray(i, i + take), this.offset);
      this.offset += take;
      i += take;
      if (this.offset >= this.chunkLen) {
        const out = this.buf;
        this.port.postMessage(out, [out.buffer]);
        this.buf = new Float32Array(this.chunkLen);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('lion-audio-capture-processor', LionAudioCaptureProcessor);
`;

/**
 * Single AudioWorklet multi-speaker ring-buffer mixer.
 * Runs sample-accurately on the Web Audio rendering thread:
 * - Zero per-packet AudioBufferSourceNode churn
 * - Smooth per-speaker adaptive pre-roll before starting playout
 * - Click-free fade-in & exponential underrun decay (zero buzz/pops)
 * - Crossfaded excess-buffer trimming (zero overlapping echo)
 * - Clean multi-speaker headroom mixing + soft limiter
 */
export const PLAYBACK_WORKLET_CODE = `
class LionAudioPlaybackProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.speakers = new Map();
    this.ringCapacity = Math.max(49152, Math.round(sampleRate * 2.0));
    this.masterMuted = false;
    this.mixGain = 1.0;
    this.commGain = 1.02;
    this.targetCommGain = 1.02;
    this.fadeSamples = Math.max(96, Math.round(sampleRate * 0.006));
    this.port.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || !msg.type) return;
      if (msg.type === 'pcm') {
        this.pushSpeakerPcm(
          msg.speakerId,
          msg.samples,
          msg.preRollSamples,
          Boolean(msg.muted)
        );
      } else if (msg.type === 'muteAll') {
        this.masterMuted = Boolean(msg.muted);
      } else if (msg.type === 'commBoost') {
        const g = Number(msg.gain);
        if (Number.isFinite(g) && g >= 0.5 && g <= 1.6) {
          this.targetCommGain = g;
        }
      } else if (msg.type === 'muteSpeaker') {
        const sp = this.speakers.get(msg.speakerId);
        if (sp) sp.muted = Boolean(msg.muted);
      } else if (msg.type === 'removeSpeaker') {
        this.speakers.delete(msg.speakerId);
      } else if (msg.type === 'clearAll') {
        this.speakers.clear();
      }
    };
  }

  getOrCreateSpeaker(id) {
    let sp = this.speakers.get(id);
    if (!sp) {
      const defaultPreRoll = Math.round(sampleRate * 0.15);
      sp = {
        ring: new Float32Array(this.ringCapacity),
        readPos: 0,
        writePos: 0,
        available: 0,
        playing: false,
        preRollSamples: defaultPreRoll,
        rebufferTarget: defaultPreRoll,
        maxBufferSamples: Math.round(sampleRate * 0.60),
        fadeInPos: 0,
        lastSample: 0,
        muted: false,
        idleBlocksSincePush: 9999,
        underrunCount: 0,
        cleanBlocksSinceUnderrun: 0,
        speechEnv: 0.16,
        normGain: 1.0,
      };
      this.speakers.set(id, sp);
    }
    return sp;
  }

  pushSpeakerPcm(id, samples, preRollSamples, muted) {
    if (!id || !(samples instanceof Float32Array) || samples.length === 0) return;
    const sp = this.getOrCreateSpeaker(id);
    sp.muted = muted;

    const minPreRoll = Math.round(sampleRate * 0.15);
    const maxPreRoll = Math.round(sampleRate * 0.30);
    const maxQueueLimit = Math.round(sampleRate * 0.60);
    const targetPreRoll = Math.max(minPreRoll, Math.min(maxPreRoll, preRollSamples | 0));
    sp.preRollSamples = targetPreRoll;
    sp.maxBufferSamples = maxQueueLimit;

    // If resuming after a real silence pause (>420ms), decay underrun cushion gently and wait for pre-roll;
    // otherwise (mid-utterance jitter recovery) preserve the self-stabilized rebufferTarget built on underrun.
    const longSilenceThreshold = Math.round((sampleRate * 0.42) / 128);
    if (!sp.playing && sp.available === 0 && sp.idleBlocksSincePush > longSilenceThreshold) {
      if (sp.underrunCount > 0) {
        sp.underrunCount = Math.max(0, sp.underrunCount - 1);
      }
      const adaptiveFloor = Math.round(sampleRate * (0.15 + sp.underrunCount * 0.03));
      sp.rebufferTarget = Math.max(targetPreRoll, Math.min(maxPreRoll, adaptiveFloor));
    }
    sp.idleBlocksSincePush = 0;

    // Hard 600ms latency guard: drop incoming late/stale burst chunk instead of overlapping or drifting behind
    if (sp.available + samples.length > maxQueueLimit && sp.playing) {
      return;
    }

    const cap = sp.ring.length;
    const len = samples.length;

    // Prevent ring overflow
    if (sp.available + len > cap) {
      const drop = sp.available + len - cap;
      sp.readPos = (sp.readPos + drop) % cap;
      sp.available = Math.max(0, sp.available - drop);
    }

    const firstPart = Math.min(len, cap - sp.writePos);
    sp.ring.set(samples.subarray(0, firstPart), sp.writePos);
    if (firstPart < len) {
      sp.ring.set(samples.subarray(firstPart), 0);
    }
    sp.writePos = (sp.writePos + len) % cap;
    sp.available += len;

    // Smoothly trim runaway backlog (>600ms) without overlapping audio
    if (sp.available > sp.maxBufferSamples) {
      const stableKeep = Math.max(sp.preRollSamples, sp.rebufferTarget);
      const keep = Math.min(sp.maxBufferSamples, Math.max(stableKeep, Math.round(stableKeep * 1.25)));
      const drop = sp.available - keep;
      if (drop > 0) {
        const oldTailPos = sp.readPos;
        const newHeadPos = (sp.readPos + drop) % cap;
        const xfade = Math.min(96, Math.floor(keep / 2));
        for (let i = 0; i < xfade; i++) {
          const oldS = sp.ring[(oldTailPos + i) % cap];
          const newS = sp.ring[(newHeadPos + i) % cap];
          const t = (i + 1) / (xfade + 1);
          sp.ring[(newHeadPos + i) % cap] = oldS * (1 - t) + newS * t;
        }
        sp.readPos = newHeadPos;
        sp.available = keep;
      }
    }
  }

  recordUnderrun(sp) {
    const maxPreRoll = Math.round(sampleRate * 0.30);
    // Escalate cushion smoothly from 150ms upward so repeated spikes stop re-stuttering
    sp.underrunCount = Math.min(5, (sp.underrunCount || 0) + 1);
    sp.cleanBlocksSinceUnderrun = 0;
    const grown = Math.round(sampleRate * (0.15 + sp.underrunCount * 0.03));
    sp.rebufferTarget = Math.min(maxPreRoll, Math.max(sp.preRollSamples, grown));
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    if (!output || !output[0]) return true;
    const out = output[0];
    const blockLen = out.length;
    out.fill(0);

    if (this.speakers.size === 0) {
      this.mixGain += (1.0 - this.mixGain) * 0.08;
      return true;
    }

    let activeCount = 0;
    const tailFlushLimitBlocks = Math.max(16, Math.round((sampleRate * 0.18) / blockLen));
    const relaxBlocks = Math.round((sampleRate * 5.5) / blockLen);

    for (const [id, sp] of this.speakers.entries()) {
      sp.idleBlocksSincePush += 1;

      // Drop speakers idle for >15 seconds to keep map tiny
      if (sp.available === 0 && !sp.playing && sp.idleBlocksSincePush > Math.round((sampleRate * 15) / blockLen)) {
        this.speakers.delete(id);
        continue;
      }

      if (!sp.playing) {
        const needed = Math.max(blockLen, Math.min(Math.round(sampleRate * 0.30), sp.rebufferTarget || sp.preRollSamples));
        // Start playing once self-stabilized rebuffer target builds, OR flush final phrase tail if speaker paused
        if (sp.available >= needed || (sp.available >= blockLen && sp.idleBlocksSincePush >= tailFlushLimitBlocks)) {
          sp.playing = true;
          sp.fadeInPos = 0;
          try {
            this.port.postMessage({ type: 'speakerPlaying', speakerId: id });
          } catch {}
        } else if (Math.abs(sp.lastSample) > 1e-4 && !this.masterMuted && !sp.muted) {
          // Gentle exponential decay tail after underrun to avoid clicks or abrupt mid-word cliffs
          let s = sp.lastSample;
          for (let i = 0; i < blockLen; i++) {
            s *= 0.996;
            out[i] += s;
          }
          sp.lastSample = s;
        } else {
          sp.lastSample = 0;
        }
        if (!sp.playing) continue;
      }

      if (sp.available === 0) {
        sp.playing = false;
        this.recordUnderrun(sp);
        if (Math.abs(sp.lastSample) > 1e-4 && !this.masterMuted && !sp.muted) {
          let s = sp.lastSample;
          for (let i = 0; i < blockLen; i++) {
            s *= 0.996;
            out[i] += s;
          }
          sp.lastSample = s;
        } else {
          sp.lastSample = 0;
        }
        continue;
      }

      const cap = sp.ring.length;
      const toRead = Math.min(blockLen, sp.available);
      const isMuted = this.masterMuted || sp.muted;

      if (!isMuted) {
        activeCount += 1;
      }

      let last = sp.lastSample;
      let rawSq = 0;
      const spGain = sp.normGain || 1.0;
      for (let i = 0; i < toRead; i++) {
        const raw = sp.ring[(sp.readPos + i) % cap];
        rawSq += raw * raw;
        let s = raw * spGain;
        if (sp.fadeInPos < this.fadeSamples) {
          s *= (sp.fadeInPos + 1) / (this.fadeSamples + 1);
          sp.fadeInPos += 1;
        }
        last = s;
        if (!isMuted) {
          out[i] += s;
        }
      }
      if (toRead > 0 && !isMuted) {
        const blkRms = Math.sqrt(rawSq / toRead);
        if (blkRms > 0.008) {
          const alpha = blkRms > sp.speechEnv ? 0.015 : 0.004;
          sp.speechEnv = sp.speechEnv + (blkRms - sp.speechEnv) * alpha;
        }
        const desiredNorm = sp.speechEnv > 0.008
          ? Math.max(1.0, Math.min(1.75, 0.18 / Math.max(0.06, sp.speechEnv)))
          : 1.0;
        sp.normGain = spGain + (desiredNorm - spGain) * 0.04;
      }

      sp.readPos = (sp.readPos + toRead) % cap;
      sp.available -= toRead;

      if (toRead < blockLen) {
        // Buffer ran dry mid-block: gentle decay and escalate rebuffer cushion so next spike won't re-stutter
        sp.playing = false;
        this.recordUnderrun(sp);
        let s = last;
        for (let i = toRead; i < blockLen; i++) {
          s *= 0.996;
          if (!isMuted) out[i] += s;
        }
        sp.lastSample = s;
      } else {
        sp.lastSample = last;
        if (sp.underrunCount > 0) {
          sp.cleanBlocksSinceUnderrun = (sp.cleanBlocksSinceUnderrun || 0) + 1;
          if (sp.cleanBlocksSinceUnderrun >= relaxBlocks) {
            sp.cleanBlocksSinceUnderrun = 0;
            sp.underrunCount = Math.max(0, sp.underrunCount - 1);
            const relaxed = Math.round(sampleRate * (0.095 + sp.underrunCount * 0.032));
            sp.rebufferTarget = Math.max(sp.preRollSamples, relaxed);
          }
        }
      }
    }

    // Scales smoothly from 1..16+ simultaneous speakers without pumping or clipping
    const targetMixGain = activeCount > 1 ? 1 / Math.pow(activeCount, 0.44) : 1.0;
    const startGain = this.mixGain * this.commGain;
    const nextMixGain = this.mixGain + (targetMixGain - this.mixGain) * 0.14;
    const nextCommGain = this.commGain + (this.targetCommGain - this.commGain) * 0.10;
    this.mixGain = nextMixGain;
    this.commGain = nextCommGain;
    const endGain = nextMixGain * nextCommGain;
    const gainStep = (endGain - startGain) / Math.max(1, blockLen);

    // C1-continuous soft-knee limiter (zero hard-step discontinuity/crackle on loud syllables)
    const knee = activeCount > 1 ? 0.62 : 0.72;
    const ceiling = activeCount > 1 ? 0.90 : 0.97;
    const headroom = Math.max(0.05, ceiling - knee);

    for (let i = 0; i < blockLen; i++) {
      const g = startGain + gainStep * i;
      const v = out[i] * g;
      const av = Math.abs(v);
      if (av > knee) {
        const shaped = knee + headroom * Math.tanh((av - knee) / headroom);
        out[i] = v < 0 ? -shaped : shaped;
      } else {
        out[i] = v;
      }
    }

    // Mirror mono to additional output channels if stereo output exists
    for (let ch = 1; ch < output.length; ch++) {
      output[ch].set(out);
    }

    return true;
  }
}
registerProcessor('lion-audio-playback-processor', LionAudioPlaybackProcessor);
`;

interface SpeakerPlaybackState {
  speakerId: string;
  gainNode: GainNode | null;
  nextPlayTime: number;
  opusDecoder: any | null;
  opusErrorStreak: number;
  lastCodec: number;
  lastPacketTimestampMs: number;
  lastTimestampUs: number;
  lastSeq: number;
  hasSeq: boolean;
  staleSeqStreak: number;
  lastActiveAt: number;
  lastPacketArrivalMs: number;
  jitterEstimateSec: number;
  targetDelaySec: number;
  resampler: StreamingResampler;
  hasEmittedActive?: boolean;
}

export interface RoomAudioSfuOptions {
  getSocket: () => WebSocket | null;
  onCodecChange?: (codec: RoomAudioCodecMode) => void;
  onLocalSpeakingChange?: (speaking: boolean, level: number) => void;
  onSpeakerAudioActive?: (speakerId: string) => void;
}

export class RoomAudioSfuClient {
  private getSocket: () => WebSocket | null;
  private onCodecChange?: (codec: RoomAudioCodecMode) => void;
  private onLocalSpeakingChange?: (speaking: boolean, level: number) => void;
  private onSpeakerAudioActive?: (speakerId: string) => void;

  private codecMode: RoomAudioCodecMode = 'adpcm';
  private isPlaybackMuted = false;
  private communicationBoostActive = false;
  private blockedUserIds = new Set<string>();
  private selfUserId = '';

  // Single unified AudioContext shared for both capture and playback
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private playbackWorklet: AudioWorkletNode | null = null;
  private playbackWorkletUrl: string | null = null;
  private playbackWorkletLoading: Promise<void> | null = null;
  private playbackWorkletFailed = false;
  private pendingWorkletFrames: Array<{
    speakerId: string;
    samples: Float32Array;
    sampleRate: number;
    preRollSamples: number;
    muted: boolean;
  }> = [];
  private masterCompressor: DynamicsCompressorNode | null = null;

  private speakers = new Map<string, SpeakerPlaybackState>();
  private idleSweepTimer: ReturnType<typeof setInterval> | null = null;

  // Capture & encode graph (runs on the same shared audioCtx)
  private captureSource: MediaStreamAudioSourceNode | null = null;
  private captureWorklet: AudioWorkletNode | null = null;
  private captureScriptProc: ScriptProcessorNode | null = null;
  private captureMuteGain: GainNode | null = null;
  private captureWorkletBlobUrl: string | null = null;
  private captureWorkletModuleAddedForCtx: AudioContext | null = null;
  private captureWorkletFailedForCtx: AudioContext | null = null;
  private captureStream: MediaStream | null = null;
  private isPublishing = false;
  private isCaptureMuted = false;
  private publishSeq = 0;
  private vadWarmupUntilMs = 0;

  private opusEncoder: any | null = null;
  private opusEncoderErrorCount = 0;
  private opusFramesEncodedSinceOutput = 0;
  private opusDisabledDueToRuntimeError = false;
  private opusTimestampUs = 0;
  private adpcmTimestampMs = 0;
  private captureResampler = new StreamingResampler();
  private pcmAccum = new Float32Array(0);
  private adpcmStepState = { index: 24 };
  private lastVadOpenAt = 0;
  private lastLocalSpeakingState = false;
  private lastLocalVoiceEmitAt = 0;
  private seq = 0;
  private vad = new AdaptiveVoiceDetector({
    minFloor: 0.0010,
    maxFloor: 0.0065,
    openRatio: 1.50,
    holdRatio: 1.20,
    minOpenRms: 0.0018,
    hangoverMs: 480,
    attackFramesNeeded: 1,
  });
  private preSpeechChunks: Array<{ samples: Float32Array; sampleRate: number }> = [];
  private wasVadOpenLastChunk = false;
  private opusDtxSupported = false;
  private textEncoder = new TextEncoder();
  private textDecoder = new TextDecoder();

  constructor(opts: RoomAudioSfuOptions) {
    this.getSocket = opts.getSocket;
    this.onCodecChange = opts.onCodecChange;
    this.onLocalSpeakingChange = opts.onLocalSpeakingChange;
    this.onSpeakerAudioActive = opts.onSpeakerAudioActive;
    detectOpusWebCodecsSupport()
      .then((supported) => {
        this.opusDtxSupported = isOpusDtxFecSupported();
      })
      .catch(() => {});

    this.idleSweepTimer = setInterval(() => {
      const now = Date.now();
      for (const [id, st] of this.speakers.entries()) {
        if (now - st.lastActiveAt > 30000) {
          this.cleanupSpeakerState(st);
          this.speakers.delete(id);
        }
      }
    }, 10000);
  }

  public setSelfUserId(uid: string | number | null | undefined) {
    this.selfUserId = uid ? String(uid) : '';
  }

  public setCodecMode(mode: RoomAudioCodecMode) {
    const resolved: RoomAudioCodecMode =
      mode === 'opus' && this.opusDisabledDueToRuntimeError ? 'adpcm' : mode;
    if (this.codecMode === resolved) return;
    this.codecMode = resolved;
    this.pcmAccum = new Float32Array(0);
    this.captureResampler.reset();
    this.opusTimestampUs = 0;
    this.adpcmTimestampMs = 0;
    this.opusEncoderErrorCount = 0;
    this.opusFramesEncodedSinceOutput = 0;
    this.closeOpusEncoder();
    // Reset all remote speaker decoders so codec/stream transitions never stall playback
    for (const st of this.speakers.values()) {
      if (st.opusDecoder) {
        try {
          if (st.opusDecoder.state !== 'closed') st.opusDecoder.close();
        } catch {}
        st.opusDecoder = null;
      }
      st.opusErrorStreak = 0;
      st.lastCodec = 0;
      st.lastPacketTimestampMs = 0;
      st.lastTimestampUs = 0;
      st.resampler.reset();
    }
    if (resolved === 'opus' && this.isPublishing && !this.isCaptureMuted) {
      this.ensureOpusEncoder();
    }
    this.onCodecChange?.(resolved);
  }

  public getCodecMode(): RoomAudioCodecMode {
    return this.codecMode;
  }

  public setCaptureMuted(muted: boolean) {
    if (this.isCaptureMuted === muted) {
      if (!muted && this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return;
    }
    this.isCaptureMuted = muted;
    if (muted) {
      this.wasVadOpenLastChunk = false;
      this.preSpeechChunks = [];
      this.pcmAccum = new Float32Array(0);
      this.captureResampler.reset();
      this.adpcmStepState.index = 24;
      this.closeOpusEncoder();
      if (this.lastLocalSpeakingState) {
        this.lastLocalSpeakingState = false;
        this.onLocalSpeakingChange?.(false, 0);
      }
      if (this.selfUserId) {
        clearUserVoiceLevel(this.selfUserId);
      }
    } else {
      const now = Date.now();
      this.vad.reset(now);
      this.vadWarmupUntilMs = now + 1200;
      this.opusTimestampUs = 0;
      this.adpcmTimestampMs = 0;
      this.opusFramesEncodedSinceOutput = 0;
      this.pcmAccum = new Float32Array(0);
      this.captureResampler.reset();
      this.preSpeechChunks = [];
      this.wasVadOpenLastChunk = false;
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      if (this.codecMode === 'opus' && !this.opusDisabledDueToRuntimeError && this.isPublishing) {
        this.ensureOpusEncoder();
      }
    }
  }

  public setPlaybackMuted(muted: boolean) {
    this.isPlaybackMuted = muted;
    this.refreshAllSpeakerGains();
  }

  public setCommunicationBoost(active: boolean) {
    const next = Boolean(active);
    if (this.communicationBoostActive === next) return;
    this.communicationBoostActive = next;
    const workletGain = next ? 1.32 : 1.02;
    if (this.playbackWorklet) {
      try {
        this.playbackWorklet.port.postMessage({ type: 'commBoost', gain: workletGain });
      } catch {}
    }
    if (this.audioCtx && this.masterGain && this.audioCtx.state !== 'closed') {
      const fallbackMaster = this.playbackWorkletFailed ? (next ? 1.28 : 1.02) : 1.0;
      try {
        this.masterGain.gain.setTargetAtTime(fallbackMaster, this.audioCtx.currentTime, 0.04);
      } catch {
        this.masterGain.gain.value = fallbackMaster;
      }
    }
  }

  public setBlockedUsers(ids: Array<string | number> | undefined) {
    this.blockedUserIds = new Set((ids || []).map(String));
    this.refreshAllSpeakerGains();
  }

  public async resumePlayback(): Promise<void> {
    const ctx = this.ensureSharedAudioContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore until user gesture unlocks audio
      }
    }
  }

  public async prewarmCaptureAndPlayback(): Promise<void> {
    const ctx = this.ensureSharedAudioContext();
    if (!ctx) return;
    if (this.playbackWorkletLoading) {
      await this.playbackWorkletLoading.catch(() => {});
    }
    if (
      ctx.audioWorklet &&
      this.captureWorkletModuleAddedForCtx !== ctx &&
      this.captureWorkletFailedForCtx !== ctx &&
      typeof Blob === 'function' &&
      typeof URL.createObjectURL === 'function'
    ) {
      try {
        if (!this.captureWorkletBlobUrl) {
          const blob = new Blob([CAPTURE_WORKLET_CODE], { type: 'application/javascript' });
          this.captureWorkletBlobUrl = URL.createObjectURL(blob);
        }
        await Promise.race([
          ctx.audioWorklet.addModule(this.captureWorkletBlobUrl),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Capture AudioWorklet timeout')), 2000)),
        ]);
        this.captureWorkletModuleAddedForCtx = ctx;
      } catch {
        this.captureWorkletFailedForCtx = ctx;
      }
    }
  }

  public removeSpeaker(speakerId: string | number) {
    const key = String(speakerId);
    const st = this.speakers.get(key);
    if (st) {
      this.cleanupSpeakerState(st);
      this.speakers.delete(key);
    }
    if (this.playbackWorklet) {
      try {
        this.playbackWorklet.port.postMessage({ type: 'removeSpeaker', speakerId: key });
      } catch {}
    }
    clearUserVoiceLevel(key);
  }

  public clearAllSpeakers() {
    for (const st of this.speakers.values()) {
      this.cleanupSpeakerState(st);
    }
    this.speakers.clear();
    this.pendingWorkletFrames = [];
    if (this.playbackWorklet) {
      try {
        this.playbackWorklet.port.postMessage({ type: 'clearAll' });
      } catch {}
    }
    clearAllVoiceLevels();
  }

  private cleanupSpeakerState(st: SpeakerPlaybackState) {
    if (st.gainNode) {
      try {
        st.gainNode.disconnect();
      } catch {}
      st.gainNode = null;
    }
    if (st.opusDecoder) {
      try {
        if (st.opusDecoder.state !== 'closed') st.opusDecoder.close();
      } catch {}
      st.opusDecoder = null;
    }
  }

  private refreshAllSpeakerGains() {
    if (this.playbackWorklet) {
      try {
        this.playbackWorklet.port.postMessage({ type: 'muteAll', muted: this.isPlaybackMuted });
        for (const [id] of this.speakers.entries()) {
          this.playbackWorklet.port.postMessage({
            type: 'muteSpeaker',
            speakerId: id,
            muted: this.blockedUserIds.has(id),
          });
        }
      } catch {}
    }
    const ctx = this.audioCtx;
    for (const [id, st] of this.speakers.entries()) {
      if (!st.gainNode) continue;
      const muted = this.isPlaybackMuted || this.blockedUserIds.has(id);
      if (ctx) {
        st.gainNode.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.015);
      } else {
        st.gainNode.gain.value = muted ? 0 : 1;
      }
    }
  }

  private ensureSharedAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      this.audioCtx = new AudioCtx({ latencyHint: 'balanced' });
      this.masterGain = null;
      this.masterCompressor = null;
      this.playbackWorklet = null;
      this.playbackWorkletLoading = null;
      this.playbackWorkletFailed = false;
      this.pendingWorkletFrames = [];
      this.captureWorkletModuleAddedForCtx = null;
      this.captureWorkletFailedForCtx = null;
      try {
        this.audioCtx.addEventListener?.('statechange', () => {
          if (this.audioCtx && this.audioCtx.state === 'suspended' && (this.isPublishing || this.speakers.size > 0)) {
            this.audioCtx.resume().catch(() => {});
          }
        });
      } catch {}
    }
    if (this.audioCtx && !this.masterGain) {
      try {
        const mg = this.audioCtx.createGain();
        mg.gain.value = this.playbackWorkletFailed && this.communicationBoostActive ? 1.28 : 1.0;
        mg.connect(this.audioCtx.destination);
        this.masterGain = mg;
      } catch {
        this.masterGain = null;
      }
    }
    if (this.audioCtx && !this.playbackWorklet && !this.playbackWorkletLoading && !this.playbackWorkletFailed) {
      this.initPlaybackWorklet(this.audioCtx);
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private initPlaybackWorklet(ctx: AudioContext) {
    if (
      !ctx.audioWorklet ||
      typeof AudioWorkletNode !== 'function' ||
      typeof Blob !== 'function' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      this.playbackWorkletFailed = true;
      if (this.masterGain) {
        this.masterGain.gain.value = this.communicationBoostActive ? 1.28 : 1.02;
      }
      this.flushPendingWorkletFramesToFallback();
      return;
    }

    this.playbackWorkletLoading = (async () => {
      try {
        if (!this.playbackWorkletUrl) {
          const blob = new Blob([PLAYBACK_WORKLET_CODE], { type: 'application/javascript' });
          this.playbackWorkletUrl = URL.createObjectURL(blob);
        }
        await Promise.race([
          ctx.audioWorklet.addModule(this.playbackWorkletUrl),
          new Promise((_, reject) => setTimeout(() => reject(new Error('AudioWorklet module timeout')), 2200))
        ]);
        if (this.audioCtx !== ctx || ctx.state === 'closed') return;
        const node = new AudioWorkletNode(ctx, 'lion-audio-playback-processor', {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [1],
        });
        node.port.onmessage = (ev) => {
          const msg = ev.data;
          if (msg && msg.type === 'speakerPlaying' && msg.speakerId) {
            this.onSpeakerAudioActive?.(String(msg.speakerId));
          }
        };
        node.connect(this.masterGain || ctx.destination);
        this.playbackWorklet = node;
        if (this.masterGain) {
          this.masterGain.gain.value = 1.0;
        }
        node.port.postMessage({ type: 'muteAll', muted: this.isPlaybackMuted });
        node.port.postMessage({ type: 'commBoost', gain: this.communicationBoostActive ? 1.32 : 1.02 });

        // Flush queued frames received while addModule() was loading (prevents path-switch overlap)
        const queued = this.pendingWorkletFrames;
        this.pendingWorkletFrames = [];
        const ctxRate = ctx.sampleRate || 48000;
        for (const q of queued) {
          const spState = this.speakers.get(q.speakerId);
          const resampled =
            q.sampleRate === ctxRate
              ? new Float32Array(q.samples)
              : spState
                ? new Float32Array(spState.resampler.process(q.samples, q.sampleRate, ctxRate))
                : resampleLinear(q.samples, q.sampleRate, ctxRate);
          if (resampled.length === 0) continue;
          const preRoll = q.sampleRate === ctxRate ? q.preRollSamples : Math.round((q.preRollSamples / q.sampleRate) * ctxRate);
          const muted = this.isPlaybackMuted || this.blockedUserIds.has(q.speakerId);
          node.port.postMessage(
            {
              type: 'pcm',
              speakerId: q.speakerId,
              samples: resampled,
              preRollSamples: preRoll,
              muted,
            },
            [resampled.buffer]
          );
        }
      } catch {
        this.playbackWorkletFailed = true;
        if (this.masterGain) {
          this.masterGain.gain.value = this.communicationBoostActive ? 1.28 : 1.02;
        }
        this.flushPendingWorkletFramesToFallback();
      } finally {
        this.playbackWorkletLoading = null;
      }
    })();
  }

  private flushPendingWorkletFramesToFallback() {
    const queued = this.pendingWorkletFrames;
    this.pendingWorkletFrames = [];
    for (const q of queued) {
      const st = this.speakers.get(q.speakerId);
      if (st) {
        this.schedulePcmFallback(st, q.samples, q.sampleRate);
      }
    }
  }

  private ensureFallbackCompressor(ctx: AudioContext): DynamicsCompressorNode | null {
    if (this.masterCompressor) return this.masterCompressor;
    try {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 12;
      comp.ratio.value = 8;
      comp.attack.value = 0.003;
      comp.release.value = 0.14;
      comp.connect(this.masterGain || ctx.destination);
      this.masterCompressor = comp;
      return comp;
    } catch {
      return null;
    }
  }

  private getOrCreateSpeaker(speakerId: string): SpeakerPlaybackState | null {
    const ctx = this.ensureSharedAudioContext();
    if (!ctx) return null;

    let st = this.speakers.get(speakerId);
    if (!st) {
      st = {
        speakerId,
        gainNode: null,
        nextPlayTime: ctx.currentTime + 0.085,
        opusDecoder: null,
        opusErrorStreak: 0,
        lastCodec: 0,
        lastPacketTimestampMs: 0,
        lastTimestampUs: 0,
        lastSeq: 0,
        hasSeq: false,
        staleSeqStreak: 0,
        lastActiveAt: Date.now(),
        lastPacketArrivalMs: 0,
        jitterEstimateSec: 0,
        targetDelaySec: 0.15,
        resampler: new StreamingResampler(),
      };
      this.speakers.set(speakerId, st);
    } else {
      st.lastActiveAt = Date.now();
    }
    return st;
  }

  private schedulePcmBuffer(st: SpeakerPlaybackState, pcm: Float32Array, sampleRate: number) {
    const ctx = this.audioCtx;
    if (!ctx || ctx.state === 'closed' || pcm.length === 0) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    // Fast strided RMS calculation (~0 CPU) so remote speaker mic waves scale with speech loudness
    let sq = 0;
    let count = 0;
    for (let i = 0; i < pcm.length; i += 8) {
      const s = pcm[i];
      sq += s * s;
      count++;
    }
    const pcmRms = count > 0 ? Math.sqrt(sq / count) : 0;
    const remoteLevel = pcmRms > 0.004 ? Math.min(1, Math.max(0.18, pcmRms * 6.5)) : 0;
    setUserVoiceLevel(st.speakerId, remoteLevel);

    const targetDelay = Math.max(0.15, Math.min(0.28, st.targetDelaySec || 0.15));

    // Primary path: Transfer resampled PCM into the lock-free AudioWorklet ring-buffer mixer
    if (this.playbackWorklet) {
      const ctxRate = ctx.sampleRate || 48000;
      const outPcm =
        sampleRate === ctxRate
          ? new Float32Array(pcm)
          : new Float32Array(st.resampler.process(pcm, sampleRate, ctxRate));
      if (outPcm.length === 0) return;
      const preRollSamples = Math.round(targetDelay * ctxRate);
      const isMuted = this.isPlaybackMuted || this.blockedUserIds.has(st.speakerId);
      try {
        this.playbackWorklet.port.postMessage(
          {
            type: 'pcm',
            speakerId: st.speakerId,
            samples: outPcm,
            preRollSamples,
            muted: isMuted,
          },
          [outPcm.buffer]
        );
        return;
      } catch {
        // Fall through to AudioBufferSourceNode fallback if port transfer fails
      }
    } else if (this.playbackWorkletLoading && !this.playbackWorkletFailed) {
      // Hold initial frames briefly while AudioWorklet module finishes compiling so paths never collide
      if (this.pendingWorkletFrames.length >= 24) {
        this.pendingWorkletFrames.shift();
      }
      this.pendingWorkletFrames.push({
        speakerId: st.speakerId,
        samples: new Float32Array(pcm),
        sampleRate,
        preRollSamples: Math.round(targetDelay * sampleRate),
        muted: this.isPlaybackMuted || this.blockedUserIds.has(st.speakerId),
      });
      return;
    }

    this.schedulePcmFallback(st, pcm, sampleRate);
  }

  private schedulePcmFallback(st: SpeakerPlaybackState, pcm: Float32Array, sampleRate: number) {
    const ctx = this.audioCtx;
    if (!ctx || ctx.state === 'closed' || pcm.length === 0) return;

    const targetDelay = Math.max(0.15, Math.min(0.28, st.targetDelaySec || 0.15));

    // Fallback path (legacy WebViews without AudioWorklet): fixed jitter scheduling without mid-stream holes
    if (!st.gainNode) {
      const gainNode = ctx.createGain();
      const muted = this.isPlaybackMuted || this.blockedUserIds.has(st.speakerId);
      gainNode.gain.value = muted ? 0 : 1;
      const comp = this.ensureFallbackCompressor(ctx);
      gainNode.connect(comp || this.masterGain || ctx.destination);
      st.gainNode = gainNode;
    }

    const buffer = ctx.createBuffer(1, pcm.length, sampleRate);
    buffer.copyToChannel(pcm, 0);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(st.gainNode);
    src.onended = () => {
      try {
        src.disconnect();
      } catch {}
    };

    const now = ctx.currentTime;
    const maxLead = 0.60;
    if (st.nextPlayTime < now - 0.015) {
      // True underrun after pause/drop: start cleanly with ~150ms target buffer
      st.nextPlayTime = now + targetDelay;
    } else if (st.nextPlayTime < now) {
      // Slightly behind due to minor timer jitter: catch up smoothly right at `now` instead of injecting a gap
      st.nextPlayTime = now + 0.004;
    } else if (st.nextPlayTime > now + maxLead) {
      // Drop late/excessive queued packet (>600ms) instead of overlapping audio
      return;
    }

    try {
      src.start(st.nextPlayTime);
      st.nextPlayTime += buffer.duration;
      if (!st.hasEmittedActive) {
        st.hasEmittedActive = true;
        this.onSpeakerAudioActive?.(st.speakerId);
      }
    } catch {
      st.nextPlayTime = now + targetDelay;
    }
  }

  private handleOpusRuntimeFailure() {
    if (this.opusDisabledDueToRuntimeError) return;
    this.opusDisabledDueToRuntimeError = true;
    this.setCodecMode('adpcm');
    const sock = this.getSocket();
    if (sock && sock.readyState === WebSocket.OPEN) {
      try {
        sock.send(JSON.stringify({
          type: 'audio-codec-capability',
          supportsOpusWebCodecs: false,
        }));
      } catch {}
    }
  }

  private ensureOpusDecoderForSpeaker(st: SpeakerPlaybackState): any | null {
    if (st.opusErrorStreak >= 4) return null;
    if (st.opusDecoder && st.opusDecoder.state !== 'closed') return st.opusDecoder;
    const Dec = (globalThis as any).AudioDecoder;
    if (typeof Dec !== 'function') return null;

    try {
      const decoder = new Dec({
        output: (audioData: any) => {
          try {
            st.opusErrorStreak = 0;
            const numFrames = audioData.numberOfFrames;
            const rate = audioData.sampleRate || OPUS_SAMPLE_RATE;
            let pcm: Float32Array;
            const format = audioData.format;
            if (format === 'f32-planar' || format === 'f32') {
              pcm = new Float32Array(numFrames);
              audioData.copyTo(pcm, { planeIndex: 0 });
            } else if (format === 's16' || format === 's16-planar') {
              const s16 = new Int16Array(numFrames);
              audioData.copyTo(s16, { planeIndex: 0 });
              pcm = new Float32Array(numFrames);
              for (let i = 0; i < numFrames; i++) {
                pcm[i] = s16[i] / 32768;
              }
            } else {
              pcm = new Float32Array(numFrames);
              try {
                audioData.copyTo(pcm, { planeIndex: 0, format: 'f32-planar' });
              } catch {
                audioData.copyTo(pcm, { planeIndex: 0 });
              }
            }
            this.schedulePcmBuffer(st, pcm, rate);
          } catch {
            st.opusErrorStreak += 1;
            if (st.opusErrorStreak >= 4) {
              this.handleOpusRuntimeFailure();
            }
          } finally {
            try {
              audioData.close();
            } catch {}
          }
        },
        error: () => {
          st.opusErrorStreak += 1;
          if (st.opusDecoder === decoder) {
            st.opusDecoder = null;
          }
          if (st.opusErrorStreak >= 4) {
            this.handleOpusRuntimeFailure();
          }
        },
      });
      decoder.configure({
        codec: 'opus',
        sampleRate: OPUS_SAMPLE_RATE,
        numberOfChannels: 1,
      });
      st.opusDecoder = decoder;
      return decoder;
    } catch {
      return null;
    }
  }

  public handleIncomingPacket(buffer: ArrayBuffer) {
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 10) return;
    const bytes = new Uint8Array(buffer);
    if (bytes[0] !== ROOM_AUDIO_MAGIC) return;

    const codec = bytes[1];
    const view = new DataView(buffer);
    const seq = view.getUint16(2, true);
    const timestampMs = view.getUint32(4, true);
    const senderIdLen = bytes[8];
    const headerLen = 9 + senderIdLen;
    if (senderIdLen === 0 || headerLen >= bytes.length) return;

    const senderId = this.textDecoder.decode(bytes.subarray(9, headerLen));
    if (!senderId || (this.selfUserId && senderId === this.selfUserId)) return;
    if (this.isPlaybackMuted || this.blockedUserIds.has(senderId)) return;

    const payload = bytes.subarray(headerLen);
    const st = this.getOrCreateSpeaker(senderId);
    if (!st) return;

    const arrivalNowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const silenceGapMs = st.lastPacketArrivalMs > 0 ? arrivalNowMs - st.lastPacketArrivalMs : 9999;

    // Reset decoder/timestamp/resampler cleanly whenever codec changes, sender restarts stream,
    // or there is a silence gap (>= 1.2s) so reopened mics and newly joined peers play immediately.
    const codecChanged = st.lastCodec !== 0 && st.lastCodec !== codec;
    const timestampRestarted = st.lastPacketTimestampMs > 0 && timestampMs + 200 < st.lastPacketTimestampMs;
    if (codecChanged || timestampRestarted || silenceGapMs >= 1200) {
      if (st.opusDecoder) {
        try {
          if (st.opusDecoder.state !== 'closed') st.opusDecoder.close();
        } catch {}
        st.opusDecoder = null;
      }
      st.opusErrorStreak = 0;
      st.lastTimestampUs = 0;
      st.resampler.reset();
      if (codecChanged || timestampRestarted) {
        st.hasSeq = false;
        st.staleSeqStreak = 0;
      }
    }
    st.lastCodec = codec;
    st.lastPacketTimestampMs = timestampMs;

    // Sequence-number ordering & duplicate guard (wrap-around aware uint16)
    // Auto-resync after 3 consecutive stale-looking packets so a fast peer reconnect never gets muted
    if (st.hasSeq && silenceGapMs < 1200) {
      const seqDiff = (seq - st.lastSeq) & 0xffff;
      if (seqDiff === 0) {
        return;
      }
      if (seqDiff > 32768) {
        st.staleSeqStreak += 1;
        if (st.staleSeqStreak < 3) {
          return;
        }
        st.staleSeqStreak = 0;
        st.resampler.reset();
      } else {
        st.staleSeqStreak = 0;
      }
    } else {
      st.staleSeqStreak = 0;
    }
    st.lastSeq = seq;
    st.hasSeq = true;

    // Update adaptive inter-packet jitter estimate: fast attack on spikes, slow release when stable
    if (st.lastPacketArrivalMs > 0) {
      if (silenceGapMs > 800) {
        st.jitterEstimateSec *= 0.65;
        st.targetDelaySec = computeAdaptiveJitterTargetSec(st.jitterEstimateSec);
      } else if (silenceGapMs >= 10 && silenceGapMs <= 340) {
        const expectedGapMs = 40;
        const deviationSec = Math.abs(silenceGapMs - expectedGapMs) / 1000;
        const alpha = deviationSec > st.jitterEstimateSec ? 0.28 : 0.03;
        st.jitterEstimateSec = st.jitterEstimateSec * (1 - alpha) + deviationSec * alpha;
        st.targetDelaySec = computeAdaptiveJitterTargetSec(st.jitterEstimateSec);
      }
    }
    st.lastPacketArrivalMs = arrivalNowMs;

    if (codec === CODEC_OPUS) {
      const EncChunk = (globalThis as any).EncodedAudioChunk;
      if (typeof EncChunk !== 'function') return;
      const decoder = this.ensureOpusDecoderForSpeaker(st);
      if (!decoder || decoder.state !== 'configured') return;
      // Only drop if mobile decoder queue backs up heavily to avoid mid-word holes
      if (typeof decoder.decodeQueueSize === 'number' && decoder.decodeQueueSize > 16) {
        return;
      }
      try {
        let tsUs = timestampMs * 1000;
        if (tsUs <= st.lastTimestampUs) {
          tsUs = st.lastTimestampUs + OPUS_FRAME_DURATION_US;
        }
        st.lastTimestampUs = tsUs;
        const chunk = new EncChunk({
          type: 'key',
          timestamp: tsUs,
          data: payload,
        });
        decoder.decode(chunk);
      } catch {
        try {
          if (st.opusDecoder && st.opusDecoder.state !== 'closed') st.opusDecoder.close();
        } catch {}
        st.opusDecoder = null;
        st.opusErrorStreak += 1;
        if (st.opusErrorStreak >= 4) {
          this.handleOpusRuntimeFailure();
        }
      }
    } else if (codec === CODEC_ADPCM) {
      const pcm = decodeImaAdpcmBlock(payload);
      if (pcm.length > 0) {
        this.schedulePcmBuffer(st, pcm, ADPCM_SAMPLE_RATE);
      }
    }
  }

  private ensureOpusEncoder(): boolean {
    if (this.opusDisabledDueToRuntimeError) return false;
    if (this.opusEncoder && this.opusEncoder.state === 'configured') return true;
    const Enc = (globalThis as any).AudioEncoder;
    if (typeof Enc !== 'function') return false;

    try {
      const encoder = new Enc({
        output: (chunk: any) => {
          this.opusEncoderErrorCount = 0;
          this.opusFramesEncodedSinceOutput = 0;
          const payload = new Uint8Array(chunk.byteLength);
          chunk.copyTo(payload);
          if (payload.length > 0) {
            this.sendBinaryPacket(CODEC_OPUS, payload, Math.floor((chunk.timestamp || 0) / 1000));
          }
        },
        error: () => {
          this.opusEncoderErrorCount += 1;
          this.closeOpusEncoder();
          if (this.opusEncoderErrorCount >= 3) {
            this.handleOpusRuntimeFailure();
          }
        },
      });
      // Avoid usedtx:true in WebCodecs Opus — our own VAD gates silence cleanly without triggering Chromium DTX stalls.
      encoder.configure({
        codec: 'opus',
        sampleRate: OPUS_SAMPLE_RATE,
        numberOfChannels: 1,
        bitrate: OPUS_BITRATE,
        opus: {
          frameDuration: OPUS_FRAME_DURATION_US,
          application: 'voip',
          ...(this.opusDtxSupported ? { useinbandfec: true } : {}),
        },
      });
      this.opusEncoder = encoder;
      this.opusFramesEncodedSinceOutput = 0;
      return true;
    } catch {
      this.closeOpusEncoder();
      return false;
    }
  }

  private closeOpusEncoder() {
    if (this.opusEncoder) {
      try {
        if (this.opusEncoder.state !== 'closed') this.opusEncoder.close();
      } catch {}
      this.opusEncoder = null;
    }
  }

  private sendBinaryPacket(codecByte: number, payload: Uint8Array, timestampMs: number) {
    const sock = this.getSocket();
    if (!sock || sock.readyState !== WebSocket.OPEN) return;
    if (sock.bufferedAmount > 128 * 1024) return;

    const pkt = new Uint8Array(9 + payload.length);
    const view = new DataView(pkt.buffer);
    pkt[0] = ROOM_AUDIO_MAGIC;
    pkt[1] = codecByte;
    this.seq = (this.seq + 1) & 0xffff;
    view.setUint16(2, this.seq, true);
    view.setUint32(4, timestampMs >>> 0, true);
    pkt[8] = 0; // Client sets senderIdLen=0; server stamps verified peer.userId
    pkt.set(payload, 9);

    try {
      sock.send(pkt.buffer);
    } catch {}
  }

  private emitLocalVoiceState(isOpen: boolean, rms: number, now: number) {
    const floor = Math.max(0.002, this.vad.getNoiseFloor());
    const level = isOpen ? Math.min(1, Math.max(0.22, (rms - floor) / Math.max(0.035, floor * 6))) : 0;

    if (now - this.lastLocalVoiceEmitAt >= 33 || isOpen !== this.lastLocalSpeakingState) {
      this.lastLocalVoiceEmitAt = now;
      if (this.selfUserId) {
        if (isOpen) {
          setUserVoiceLevel(this.selfUserId, level);
        } else {
          clearUserVoiceLevel(this.selfUserId);
        }
      }
    }

    if (isOpen !== this.lastLocalSpeakingState) {
      this.lastLocalSpeakingState = isOpen;
      this.onLocalSpeakingChange?.(isOpen, level);
    }
  }

  private encodeAndSendChunk(chunk: Float32Array, inputSampleRate: number) {
    const useOpus =
      this.codecMode === 'opus' &&
      !this.opusDisabledDueToRuntimeError &&
      typeof (globalThis as any).AudioEncoder === 'function';
    const targetRate = useOpus ? OPUS_SAMPLE_RATE : ADPCM_SAMPLE_RATE;
    const frameSize = useOpus ? OPUS_FRAME_SAMPLES : ADPCM_FRAME_SAMPLES;

    const resampled = this.captureResampler.process(chunk, inputSampleRate, targetRate);
    if (resampled.length === 0) return;
    const merged = new Float32Array(this.pcmAccum.length + resampled.length);
    merged.set(this.pcmAccum, 0);
    merged.set(resampled, this.pcmAccum.length);

    let offset = 0;
    while (offset + frameSize <= merged.length) {
      const frame = merged.subarray(offset, offset + frameSize);
      offset += frameSize;

      if (useOpus && this.ensureOpusEncoder()) {
        // Silent-encoder watchdog: if WebCodecs Opus swallows >=14 frames without calling output(), fall back to ADPCM immediately
        if (this.opusFramesEncodedSinceOutput >= 14) {
          this.closeOpusEncoder();
          this.handleOpusRuntimeFailure();
        } else if (typeof this.opusEncoder.encodeQueueSize === 'number' && this.opusEncoder.encodeQueueSize > 10) {
          // Only skip if WebCodecs encoder is heavily backed up so normal mobile GC frames never drop words
          continue;
        } else {
          const AudioDataCtor = (globalThis as any).AudioData;
          try {
            const tsUs = this.opusTimestampUs;
            this.opusTimestampUs += Math.round((frameSize / targetRate) * 1_000_000);
            const audioData = new AudioDataCtor({
              format: 'f32-planar',
              sampleRate: OPUS_SAMPLE_RATE,
              numberOfFrames: frameSize,
              numberOfChannels: 1,
              timestamp: tsUs,
              data: new Float32Array(frame),
            });
            this.opusFramesEncodedSinceOutput += 1;
            this.opusEncoder.encode(audioData);
            audioData.close();
            continue;
          } catch {
            this.closeOpusEncoder();
          }
        }
      }

      // ADPCM fallback with monotonic frame timestamp
      const encoded = encodeImaAdpcmBlock(frame, this.adpcmStepState);
      const tsMs = this.adpcmTimestampMs >>> 0;
      this.adpcmTimestampMs = (this.adpcmTimestampMs + Math.round((frameSize / targetRate) * 1000)) >>> 0;
      this.sendBinaryPacket(CODEC_ADPCM, encoded, tsMs);
    }

    this.pcmAccum = offset < merged.length ? merged.slice(offset) : new Float32Array(0);
  }

  private processCapturedPcm(rawInput: Float32Array, inputSampleRate: number) {
    if (!this.isPublishing || rawInput.length === 0) return;

    // Never encode or send audio when capture is muted, track is disabled, or stopped
    const liveTrack = this.captureStream?.getAudioTracks?.()[0];
    if (this.isCaptureMuted || !liveTrack || !liveTrack.enabled || liveTrack.readyState !== 'live') {
      if (this.lastLocalSpeakingState) {
        this.lastLocalSpeakingState = false;
        this.onLocalSpeakingChange?.(false, 0);
      }
      if (this.selfUserId) clearUserVoiceLevel(this.selfUserId);
      this.wasVadOpenLastChunk = false;
      this.preSpeechChunks = [];
      this.pcmAccum = new Float32Array(0);
      this.captureResampler.reset();
      return;
    }

    let sqSum = 0;
    for (let i = 0; i < rawInput.length; i++) {
      const s = rawInput[i];
      sqSum += s * s;
    }
    const rms = Math.sqrt(sqSum / rawInput.length);
    const now = Date.now();
    // Freeze upward noise-floor adaptation during mic-open warmup so AGC pops never lock the gate shut
    const vadOpen = this.vad.process(rms, now, now < this.vadWarmupUntilMs);
    this.emitLocalVoiceState(vadOpen, rms, now);

    if (!vadOpen) {
      if (this.wasVadOpenLastChunk) {
        // Soft gate-close fade-out tail so phrase endings fade naturally instead of cutting abruptly
        this.wasVadOpenLastChunk = false;
        const tail = new Float32Array(rawInput.length);
        for (let i = 0; i < rawInput.length; i++) {
          tail[i] = rawInput[i] * (1 - (i + 1) / (rawInput.length + 1));
        }
        this.encodeAndSendChunk(tail, inputSampleRate);
        // Flush any remaining partial frame with silence padding so the soft tail always transmits cleanly
        const useOpus =
          this.codecMode === 'opus' &&
          !this.opusDisabledDueToRuntimeError &&
          typeof (globalThis as any).AudioEncoder === 'function';
        const frameSize = useOpus ? OPUS_FRAME_SAMPLES : ADPCM_FRAME_SAMPLES;
        const targetRate = useOpus ? OPUS_SAMPLE_RATE : ADPCM_SAMPLE_RATE;
        if (this.pcmAccum.length > 0 && this.pcmAccum.length < frameSize) {
          const padCount = frameSize - this.pcmAccum.length;
          const padRateRatio = inputSampleRate / targetRate;
          const padLen = Math.max(1, Math.ceil(padCount * padRateRatio));
          this.encodeAndSendChunk(new Float32Array(padLen), inputSampleRate);
        }
        // Reset accumulator cleanly so stale tail samples never glue onto the next utterance
        this.pcmAccum = new Float32Array(0);
        this.captureResampler.reset();
        this.adpcmStepState.index = 24;
      }

      // Maintain a ~150ms pre-speech ring buffer during silence so the first syllable/word is never clipped
      this.preSpeechChunks.push({
        samples: new Float32Array(rawInput),
        sampleRate: inputSampleRate,
      });
      let bufferedMs = 0;
      for (let i = this.preSpeechChunks.length - 1; i >= 0; i--) {
        const entry = this.preSpeechChunks[i];
        bufferedMs += (entry.samples.length / Math.max(1, entry.sampleRate)) * 1000;
        if (bufferedMs > 165 && i > 0) {
          this.preSpeechChunks.splice(0, i);
          break;
        }
      }
      return;
    }

    this.lastVadOpenAt = now;
    if (!this.wasVadOpenLastChunk) {
      this.wasVadOpenLastChunk = true;
      // Flush pre-speech audio first with a tiny 4ms fade-in so speech starts seamlessly
      const pre = this.preSpeechChunks;
      this.preSpeechChunks = [];
      for (let c = 0; c < pre.length; c++) {
        const entry = pre[c];
        if (c === 0) {
          const fadeInLen = Math.min(entry.samples.length, Math.max(64, Math.round(entry.sampleRate * 0.004)));
          for (let i = 0; i < fadeInLen; i++) {
            entry.samples[i] *= (i + 1) / (fadeInLen + 1);
          }
        }
        this.encodeAndSendChunk(entry.samples, entry.sampleRate);
      }
    }

    this.encodeAndSendChunk(rawInput, inputSampleRate);
  }

  public async startPublishing(stream: MediaStream, opts?: { muted?: boolean }): Promise<void> {
    if (this.captureStream === stream && this.isPublishing) {
      if (typeof opts?.muted === 'boolean') {
        this.setCaptureMuted(opts.muted);
      }
      return;
    }
    this.stopPublishing();

    if (typeof window === 'undefined' || !stream || stream.getAudioTracks().length === 0) return;
    const ctx = this.ensureSharedAudioContext();
    if (!ctx) return;

    const myPublishSeq = ++this.publishSeq;
    const now = Date.now();
    this.captureStream = stream;
    this.isPublishing = true;
    this.isCaptureMuted = Boolean(opts?.muted);
    this.vad.reset(now);
    this.vadWarmupUntilMs = now + 1200;
    this.opusTimestampUs = 0;
    this.adpcmTimestampMs = 0;
    this.opusEncoderErrorCount = 0;
    this.opusFramesEncodedSinceOutput = 0;
    this.pcmAccum = new Float32Array(0);
    this.captureResampler.reset();
    this.preSpeechChunks = [];
    this.wasVadOpenLastChunk = false;
    this.lastLocalSpeakingState = false;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const source = ctx.createMediaStreamSource(stream);
    this.captureSource = source;

    // Silent sink keeps Web Audio capture graph active without local sidetone echo
    const muteGain = ctx.createGain();
    muteGain.gain.value = 0;
    muteGain.connect(ctx.destination);
    this.captureMuteGain = muteGain;

    let workletReady = false;
    if (
      ctx.audioWorklet &&
      this.captureWorkletFailedForCtx !== ctx &&
      typeof AudioWorkletNode === 'function' &&
      typeof Blob === 'function' &&
      typeof URL.createObjectURL === 'function'
    ) {
      try {
        if (this.captureWorkletModuleAddedForCtx !== ctx) {
          if (!this.captureWorkletBlobUrl) {
            const blob = new Blob([CAPTURE_WORKLET_CODE], { type: 'application/javascript' });
            this.captureWorkletBlobUrl = URL.createObjectURL(blob);
          }
          await Promise.race([
            ctx.audioWorklet.addModule(this.captureWorkletBlobUrl),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Capture AudioWorklet timeout')), 2000)),
          ]);
          this.captureWorkletModuleAddedForCtx = ctx;
        }
        if (myPublishSeq !== this.publishSeq || !this.isPublishing || this.audioCtx !== ctx) return;
        const workletNode = new AudioWorkletNode(ctx, 'lion-audio-capture-processor', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          channelCount: 1,
        });
        workletNode.port.onmessage = (ev) => {
          if (ev.data instanceof Float32Array) {
            this.processCapturedPcm(ev.data, ctx.sampleRate);
          }
        };
        source.connect(workletNode);
        workletNode.connect(muteGain);
        this.captureWorklet = workletNode;
        workletReady = true;
      } catch {
        this.captureWorkletFailedForCtx = ctx;
        workletReady = false;
      }
    }

    if (!workletReady && myPublishSeq === this.publishSeq && this.isPublishing && this.audioCtx === ctx) {
      const scriptProc = ctx.createScriptProcessor(1024, 1, 1);
      scriptProc.onaudioprocess = (ev) => {
        const inputData = ev.inputBuffer.getChannelData(0);
        this.processCapturedPcm(inputData, ctx.sampleRate);
      };
      source.connect(scriptProc);
      scriptProc.connect(muteGain);
      this.captureScriptProc = scriptProc;
    }

    if (
      myPublishSeq === this.publishSeq &&
      this.isPublishing &&
      !this.isCaptureMuted &&
      this.codecMode === 'opus' &&
      !this.opusDisabledDueToRuntimeError
    ) {
      this.ensureOpusEncoder();
    }
  }

  public stopPublishing() {
    this.publishSeq += 1;
    this.isPublishing = false;
    this.isCaptureMuted = false;
    this.captureStream = null;
    this.pcmAccum = new Float32Array(0);
    this.captureResampler.reset();
    this.preSpeechChunks = [];
    this.wasVadOpenLastChunk = false;
    this.opusTimestampUs = 0;
    this.adpcmTimestampMs = 0;
    this.opusFramesEncodedSinceOutput = 0;
    this.closeOpusEncoder();

    if (this.lastLocalSpeakingState) {
      this.lastLocalSpeakingState = false;
      this.onLocalSpeakingChange?.(false, 0);
    }
    if (this.selfUserId) {
      clearUserVoiceLevel(this.selfUserId);
    }

    if (this.captureWorklet) {
      try {
        this.captureWorklet.port.onmessage = null;
        this.captureWorklet.disconnect();
      } catch {}
      this.captureWorklet = null;
    }
    if (this.captureScriptProc) {
      try {
        this.captureScriptProc.onaudioprocess = null;
        this.captureScriptProc.disconnect();
      } catch {}
      this.captureScriptProc = null;
    }
    if (this.captureSource) {
      try {
        this.captureSource.disconnect();
      } catch {}
      this.captureSource = null;
    }
    if (this.captureMuteGain) {
      try {
        this.captureMuteGain.disconnect();
      } catch {}
      this.captureMuteGain = null;
    }
    // Keep shared audioCtx open so remote speaker playback continues uninterrupted when mic is muted
  }

  public destroy() {
    this.stopPublishing();
    this.clearAllSpeakers();
    if (this.idleSweepTimer) {
      clearInterval(this.idleSweepTimer);
      this.idleSweepTimer = null;
    }
    if (this.playbackWorklet) {
      try {
        this.playbackWorklet.port.onmessage = null;
        this.playbackWorklet.disconnect();
      } catch {}
      this.playbackWorklet = null;
    }
    if (this.playbackWorkletUrl) {
      try {
        URL.revokeObjectURL(this.playbackWorkletUrl);
      } catch {}
      this.playbackWorkletUrl = null;
    }
    if (this.captureWorkletBlobUrl) {
      try {
        URL.revokeObjectURL(this.captureWorkletBlobUrl);
      } catch {}
      this.captureWorkletBlobUrl = null;
    }
    if (this.masterCompressor) {
      try {
        this.masterCompressor.disconnect();
      } catch {}
      this.masterCompressor = null;
    }
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {}
      this.masterGain = null;
    }
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
    this.captureWorkletModuleAddedForCtx = null;
  }
}
