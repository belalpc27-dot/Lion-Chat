import type { ShowcaseSceneType } from '../components/GiftSheet.tsx';

let sharedAudioCtx: AudioContext | null = null;
let sharedMasterBus: GainNode | null = null;
let sharedReverbSend: GainNode | null = null;
let activeGiftStopFn: (() => void) | null = null;
let cachedWarmCurve: Float32Array<ArrayBuffer> | null = null;
let cachedRoarCurve: Float32Array<ArrayBuffer> | null = null;
let gestureHookRegistered = false;

function isSoundEffectsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem('sound_effects_enabled') !== 'false';
  } catch {
    return true;
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
    sharedMasterBus = null;
    sharedReverbSend = null;
  }
  return sharedAudioCtx;
}

const SCENE_AUDIO_URLS: Partial<Record<ShowcaseSceneType, string>> = {
  cloud_bear_svga: '/sounds/gifts/aeroplane_cruise.mp3',
  balloon_arch_svga: '/sounds/gifts/crown_celebration.mp3',
  royal_crown_scene: '/sounds/gifts/royal_crown.mp3',
  candy_town_svga: '/sounds/gifts/candy_town.mp3',
  carriage_svga: '/sounds/gifts/royal_carriage.mp3',
  extra_castle_svga: '/sounds/gifts/moon_castle.mp3',
  rolls_royce_svga: '/vip/sounds/vip4_rolls.mp3',
  yacht_svga: '/sounds/gifts/luxury_yacht.mp3',
  yacht_sea: '/sounds/gifts/luxury_yacht.mp3',
  bugatti_svga: '/vip/sounds/vip2_bugatti.mp3',
  posche_svga: '/sounds/gifts/supercar_drive.mp3',
  jet_svga: '/sounds/gifts/stealth_jet.mp3',
  jet_sky: '/sounds/gifts/stealth_jet.mp3',
  whale_svga: '/sounds/gifts/ocean_whale.mp3',
  castle_svga: '/sounds/gifts/imperial_castle.mp3',
  castle_fireworks: '/sounds/gifts/imperial_castle.mp3',
  fireworks_svga: '/sounds/gifts/fireworks.mp3',
  kiss_svga: '/sounds/gifts/kiss_love.mp3',
  teddy_heart_svga: '/sounds/gifts/teddy_love.mp3',
  velvet_rose_svga: '/sounds/gifts/velvet_rose.mp3',
  rose_svga: '/sounds/gifts/velvet_rose.mp3',
  romance_petals: '/sounds/gifts/velvet_rose.mp3',
  cupid_arrow_svga: '/sounds/gifts/cupid_arrow.mp3',
  moon_lotus_svga: '/sounds/gifts/phoenix_lotus.mp3',
  pearl_necklace_svga: '/sounds/gifts/pearl_necklace.mp3',
  diamond_ring_svga: '/sounds/gifts/diamond_ring.mp3',
  magic_book_svga: '/sounds/gifts/magic_book.mp3',
  wedding_dress_svga: '/sounds/gifts/wedding_dress.mp3',
  dream_wedding_svga: '/sounds/gifts/dream_wedding.mp3',
  astronaut_svga: '/sounds/gifts/astronaut_space.mp3',
  moto_cruiser_svga: '/sounds/gifts/moto_cruiser.mp3',
  wolf_svga: '/sounds/gifts/wolf_howl.mp3',
  falcon_cry: '/sounds/gifts/falcon_cry.mp3',
  phoenix_svga: '/sounds/gifts/phoenix_lotus.mp3',
  fire_horse: '/sounds/gifts/fire_horse.mp3',
  angel_svga: '/sounds/gifts/angel_choir.mp3',
  angel_wings_svga: '/sounds/gifts/angel_choir.mp3',
  kingset_svga: '/sounds/gifts/kingset_fanfare.mp3',
  rocket_svga: '/sounds/gifts/rocket_launch.mp3',
  thunder_truck: '/sounds/gifts/thunder_truck.mp3',
  frost_truck: '/sounds/gifts/frost_truck.mp3',
  money_tree_alpha: '/sounds/gifts/crown_celebration.mp3',
  lightning_car_alpha: '/sounds/gifts/supercar_drive.mp3',
  gold_heli_alpha: '/sounds/gifts/aeroplane_cruise.mp3',
  white_eagle_alpha: '/sounds/gifts/falcon_cry.mp3',
  phoenix_lava_alpha: '/sounds/gifts/phoenix_lotus.mp3',
  twin_dragon_alpha: '/sounds/gifts/angel_choir.mp3',
  thunder_dragon_alpha: '/sounds/gifts/thunder_dragon.mp3',
  warrior_chariot_svga: '/sounds/gifts/golden_warrior_chariot.mp3',
  roaring_lion_svga: '/sounds/gifts/roaring_golden_lion.mp3',
  cp_perfume_svga: '/sounds/gifts/diamond_heart.mp3',
  rose_bouquet_svga: '/sounds/gifts/velvet_rose.mp3',
  twin_hearts_cp_svga: '/sounds/gifts/ruby_romance.mp3',
  love_roadster_svga: '/vip/sounds/vip2_bugatti.mp3',
  cp_castle_svga: '/sounds/gifts/imperial_castle.mp3',
};

const GIFT_ID_AUDIO_OVERRIDES: Record<string, string> = {
  diamond_heart_cp: '/sounds/gifts/diamond_heart.mp3',
  cp_ruby_ring: '/sounds/gifts/ruby_romance.mp3',
};

const preloadedAudioMap = new Map<string, HTMLAudioElement>();
const decodedBufferCache = new Map<string, AudioBuffer>();
const decodedBufferInFlight = new Map<string, Promise<AudioBuffer | null>>();

function resolveGiftAudioUrl(scene?: ShowcaseSceneType, giftId?: string): string | undefined {
  if (giftId && GIFT_ID_AUDIO_OVERRIDES[giftId]) {
    return GIFT_ID_AUDIO_OVERRIDES[giftId];
  }
  if (scene && SCENE_AUDIO_URLS[scene]) {
    return SCENE_AUDIO_URLS[scene];
  }
  return undefined;
}

function getPreloadedAudio(url: string): HTMLAudioElement {
  let cached = preloadedAudioMap.get(url);
  if (!cached) {
    cached = new Audio(url);
    cached.preload = 'auto';
    cached.volume = 0.88;
    preloadedAudioMap.set(url, cached);
  }
  return cached;
}

function loadDecodedAudioBuffer(url: string, ctx: AudioContext): Promise<AudioBuffer | null> {
  const ready = decodedBufferCache.get(url);
  if (ready) return Promise.resolve(ready);

  const pending = decodedBufferInFlight.get(url);
  if (pending) return pending;

  const task = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((arr) => ctx.decodeAudioData(arr))
    .then((decoded) => {
      decodedBufferCache.set(url, decoded);
      return decoded;
    })
    .catch(() => null)
    .finally(() => {
      decodedBufferInFlight.delete(url);
    });

  decodedBufferInFlight.set(url, task);
  return task;
}

/**
 * Unlocks the audio engine and pre-decodes the gift's real MP3 clip synchronously inside
 * user gesture so showcase audio starts with zero delay in tight visual sync.
 */
export function unlockGiftAudio(scene?: ShowcaseSceneType, giftId?: string): void {
  if (!isSoundEffectsEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const url = resolveGiftAudioUrl(scene, giftId);
    if (url) {
      if (ctx) {
        void loadDecodedAudioBuffer(url, ctx);
      } else if (typeof Audio !== 'undefined') {
        const el = getPreloadedAudio(url);
        if (el.readyState === 0) {
          try {
            el.load();
          } catch {}
        }
      }
    }
  } catch {
    // Ignore audio context restriction errors
  }
}

if (typeof window !== 'undefined' && !gestureHookRegistered) {
  gestureHookRegistered = true;
  const warmOnGesture = () => {
    unlockGiftAudio();
  };
  window.addEventListener('pointerdown', warmOnGesture, { passive: true, capture: true });
  window.addEventListener('keydown', warmOnGesture, { passive: true, capture: true });
}

function runWithAudioCtx(
  build: (ctx: AudioContext, now: number) => (() => void) | void
): () => void {
  const ctx = getAudioContext();
  if (!ctx) return () => {};
  let cancelled = false;
  let cleanupFn: (() => void) | null = null;

  const invoke = () => {
    if (cancelled) return;
    try {
      const res = build(ctx, ctx.currentTime);
      cleanupFn = typeof res === 'function' ? res : null;
    } catch {
      // Ignore transient audio graph errors
    }
  };

  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(invoke)
      .catch(() => {});
  } else {
    invoke();
  }

  return () => {
    cancelled = true;
    try {
      if (cleanupFn) cleanupFn();
    } catch {
      // Ignore cleanup errors
    }
  };
}

function getWarmDriveCurve(): Float32Array<ArrayBuffer> {
  if (cachedWarmCurve) return cachedWarmCurve;
  const n = 512;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * 2.4) / Math.tanh(2.4);
  }
  cachedWarmCurve = curve;
  return curve;
}

function getRoarDriveCurve(): Float32Array<ArrayBuffer> {
  if (cachedRoarCurve) return cachedRoarCurve;
  const n = 512;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * 4.5 + 0.12 * x * x) / Math.tanh(4.5);
  }
  cachedRoarCurve = curve;
  return curve;
}

/**
 * Returns dry + lush stereo hall reverb buses routed through a gentle DynamicsCompressor
 * so layered acoustic partials & foley sound warm, spatial, and authentic without clipping.
 */
function getOutputBuses(ctx: AudioContext): { dry: AudioNode; wet: AudioNode } {
  if (sharedMasterBus && sharedReverbSend) {
    return { dry: sharedMasterBus, wet: sharedReverbSend };
  }

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-15, ctx.currentTime);
  compressor.knee.setValueAtTime(18, ctx.currentTime);
  compressor.ratio.setValueAtTime(3.6, ctx.currentTime);
  compressor.attack.setValueAtTime(0.005, ctx.currentTime);
  compressor.release.setValueAtTime(0.24, ctx.currentTime);
  compressor.connect(ctx.destination);

  const dry = ctx.createGain();
  dry.gain.setValueAtTime(0.92, ctx.currentTime);
  dry.connect(compressor);

  const convolver = ctx.createConvolver();
  const irLen = Math.floor(ctx.sampleRate * 1.65);
  const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < irLen; i++) {
      const t = i / ctx.sampleRate;
      const preDelay = t < 0.014 ? 0 : 1;
      const decay = Math.exp(-t * 2.85);
      const white = (Math.random() * 2 - 1) * decay * preDelay;
      lp = lp * 0.76 + white * 0.24;
      data[i] = lp * (ch === 0 ? 1 : 0.94);
    }
  }
  convolver.buffer = ir;

  const wet = ctx.createGain();
  wet.gain.setValueAtTime(0.34, ctx.currentTime);
  wet.connect(convolver);
  convolver.connect(compressor);

  sharedMasterBus = dry;
  sharedReverbSend = wet;
  return { dry, wet };
}

const connectedGates = new WeakSet<GainNode>();

function connectOut(
  ctx: AudioContext,
  node: AudioNode,
  reverbAmount = 0.35,
  gate?: GainNode
): void {
  const { dry, wet } = getOutputBuses(ctx);
  if (gate) {
    node.connect(gate);
    if (!connectedGates.has(gate)) {
      connectedGates.add(gate);
      gate.connect(dry);
      if (reverbAmount > 0) {
        const send = ctx.createGain();
        send.gain.setValueAtTime(reverbAmount, ctx.currentTime);
        gate.connect(send);
        send.connect(wet);
      }
    }
    return;
  }
  node.connect(dry);
  if (reverbAmount > 0) {
    const send = ctx.createGain();
    send.gain.setValueAtTime(reverbAmount, ctx.currentTime);
    node.connect(send);
    send.connect(wet);
  }
}

function createSceneChannel(ctx: AudioContext, now: number, reverbAmount = 0.4): GainNode {
  const { dry, wet } = getOutputBuses(ctx);
  const channel = ctx.createGain();
  channel.gain.setValueAtTime(1.0, now);
  channel.connect(dry);
  if (reverbAmount > 0) {
    const send = ctx.createGain();
    send.gain.setValueAtTime(reverbAmount, now);
    channel.connect(send);
    send.connect(wet);
  }
  return channel;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    lastOut = (lastOut + 0.055 * white) / 1.055;
    data[i] = lastOut * 3.1;
  }
  return buffer;
}

function createWhiteNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createCrackleBuffer(ctx: AudioContext, durationSec: number, density = 0.018): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    if (Math.random() < density) {
      const amp = (0.35 + Math.random() * 0.65) * (Math.random() < 0.5 ? 1 : -1);
      data[i] = amp;
      if (i + 1 < length) data[i + 1] = amp * 0.45;
      if (i + 2 < length) data[i + 2] = -amp * 0.2;
    }
  }
  return buffer;
}

/**
 * Warm FM celesta / bell with controlled harmonic overtone decay.
 */
function triggerCrystalBell(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  freq: number,
  peakGain = 0.07,
  decaySec = 1.15,
  bright = 1.0
): void {
  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const env = ctx.createGain();

  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(freq, startAt);

  mod.type = 'sine';
  mod.frequency.setValueAtTime(freq * 2.0, startAt);
  modGain.gain.setValueAtTime(freq * 0.34 * bright, startAt);
  modGain.gain.exponentialRampToValueAtTime(0.8, startAt + Math.min(0.24, decaySec * 0.32));

  env.gain.setValueAtTime(0.0005, startAt);
  env.gain.linearRampToValueAtTime(peakGain, startAt + 0.014);
  env.gain.exponentialRampToValueAtTime(0.0004, startAt + decaySec);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(env);
  env.connect(dest);

  carrier.start(startAt);
  mod.start(startAt);
  carrier.stop(startAt + decaySec + 0.04);
  mod.stop(startAt + decaySec + 0.04);
}

/**
 * True inharmonic glass/diamond crystal bell (1.0, 2.756, 5.404 partials)
 * so crowns, diamonds, pearls, and rings shimmer like authentic crystal instead of sine tones.
 */
function triggerDiamondChime(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  freq: number,
  peakGain = 0.055,
  decaySec = 1.3
): void {
  const partials: Array<[number, number, number]> = [
    [1.0, 1.0, decaySec],
    [2.756, 0.38, decaySec * 0.55],
    [5.404, 0.14, decaySec * 0.28],
  ];
  partials.forEach(([ratio, amp, dec]) => {
    const f = freq * ratio;
    if (f > 11500) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, startAt);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0004, startAt);
    g.gain.linearRampToValueAtTime(peakGain * amp, startAt + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0003, startAt + dec);
    osc.connect(g);
    g.connect(dest);
    osc.start(startAt);
    osc.stop(startAt + dec + 0.03);
  });
}

/**
 * Natural wooden marimba / kalimba voice with soft mallet tap & warm rounded fundamental.
 */
function triggerMarimbaNote(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  freq: number,
  peakGain = 0.095,
  decaySec = 0.58
): void {
  const fundamental = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const g1 = ctx.createGain();
  const g2 = ctx.createGain();

  fundamental.type = 'sine';
  fundamental.frequency.setValueAtTime(freq, startAt);
  overtone.type = 'sine';
  overtone.frequency.setValueAtTime(freq * 4.0, startAt);

  g1.gain.setValueAtTime(0.0005, startAt);
  g1.gain.linearRampToValueAtTime(peakGain, startAt + 0.007);
  g1.gain.exponentialRampToValueAtTime(0.0004, startAt + decaySec);

  g2.gain.setValueAtTime(0.0005, startAt);
  g2.gain.linearRampToValueAtTime(peakGain * 0.24, startAt + 0.004);
  g2.gain.exponentialRampToValueAtTime(0.0004, startAt + 0.075);

  fundamental.connect(g1);
  overtone.connect(g2);
  g1.connect(dest);
  g2.connect(dest);

  fundamental.start(startAt);
  overtone.start(startAt);
  fundamental.stop(startAt + decaySec + 0.03);
  overtone.stop(startAt + 0.09);
}

/**
 * Warm concert harp pluck with plucked string harmonic decay.
 */
function triggerHarpPluck(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  freq: number,
  peakGain = 0.08,
  decaySec = 1.45
): void {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, startAt);
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, startAt);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(4600, freq * 5.5), startAt);
  lp.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.35), startAt + decaySec * 0.62);

  env.gain.setValueAtTime(0.0005, startAt);
  env.gain.linearRampToValueAtTime(peakGain, startAt + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0004, startAt + decaySec);

  osc1.connect(lp);
  osc2.connect(lp);
  lp.connect(env);
  env.connect(dest);

  osc1.start(startAt);
  osc2.start(startAt);
  osc1.stop(startAt + decaySec + 0.04);
  osc2.stop(startAt + decaySec + 0.04);
}

/**
 * Warm velvety orchestral pad chord voice (soft detuned triangle + waveshaped warmth, no raw buzzy edge).
 */
function triggerWarmPad(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  freq: number,
  durSec = 2.0,
  peakGain = 0.048
): void {
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  oscA.type = 'triangle';
  oscB.type = 'triangle';
  oscA.frequency.setValueAtTime(freq * 0.9975, startAt);
  oscB.frequency.setValueAtTime(freq * 1.0025, startAt);

  const shaper = ctx.createWaveShaper();
  shaper.curve = getWarmDriveCurve();

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(2200, freq * 3.8), startAt);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0005, startAt);
  env.gain.linearRampToValueAtTime(peakGain, startAt + Math.min(0.35, durSec * 0.25));
  env.gain.setValueAtTime(peakGain * 0.85, startAt + Math.max(0.4, durSec * 0.65));
  env.gain.exponentialRampToValueAtTime(0.0004, startAt + durSec);

  oscA.connect(shaper);
  oscB.connect(shaper);
  shaper.connect(lp);
  lp.connect(env);
  env.connect(dest);

  oscA.start(startAt);
  oscB.start(startAt);
  oscA.stop(startAt + durSec + 0.05);
  oscB.stop(startAt + durSec + 0.05);
}

/**
 * Warm cinematic brass horn note with saturated soft-brass formant (avoids harsh 8-bit sawtooth buzz).
 */
function triggerBrassNote(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  freq: number,
  dur = 0.8,
  peakGain = 0.085
): void {
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  oscA.type = 'sawtooth';
  oscB.type = 'triangle';

  oscA.frequency.setValueAtTime(freq * 0.975, startAt);
  oscA.frequency.linearRampToValueAtTime(freq, startAt + 0.055);
  oscB.frequency.setValueAtTime(freq * 0.978, startAt);
  oscB.frequency.linearRampToValueAtTime(freq * 1.003, startAt + 0.055);

  const shaper = ctx.createWaveShaper();
  shaper.curve = getWarmDriveCurve();

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.25;
  lp.frequency.setValueAtTime(340, startAt);
  lp.frequency.linearRampToValueAtTime(Math.min(1850, freq * 4.5), startAt + 0.11);
  lp.frequency.exponentialRampToValueAtTime(620, startAt + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0008, startAt);
  env.gain.linearRampToValueAtTime(peakGain, startAt + 0.055);
  env.gain.setValueAtTime(peakGain * 0.82, startAt + Math.max(0.09, dur - 0.16));
  env.gain.exponentialRampToValueAtTime(0.0008, startAt + dur);

  oscA.connect(shaper);
  oscB.connect(shaper);
  shaper.connect(lp);
  lp.connect(env);
  env.connect(dest);

  oscA.start(startAt);
  oscB.start(startAt);
  oscA.stop(startAt + dur + 0.05);
  oscB.stop(startAt + dur + 0.05);
}

/**
 * Realistic aerial firework shell: faint whistling ascent -> deep chest thump -> crisp crackling bloom.
 */
function triggerFireworkBurst(
  ctx: AudioContext,
  dest: AudioNode,
  now: number,
  tOffset: number,
  whistleTopHz = 1650
): void {
  const launchT = now + tOffset;
  const whistle = ctx.createBufferSource();
  whistle.buffer = createWhiteNoiseBuffer(ctx, 0.34);
  const wbp = ctx.createBiquadFilter();
  wbp.type = 'bandpass';
  wbp.Q.value = 9.0;
  wbp.frequency.setValueAtTime(620, launchT);
  wbp.frequency.exponentialRampToValueAtTime(whistleTopHz, launchT + 0.31);
  const wg = ctx.createGain();
  wg.gain.setValueAtTime(0.001, launchT);
  wg.gain.linearRampToValueAtTime(0.055, launchT + 0.1);
  wg.gain.exponentialRampToValueAtTime(0.001, launchT + 0.33);
  whistle.connect(wbp);
  wbp.connect(wg);
  wg.connect(dest);
  whistle.start(launchT);
  whistle.stop(launchT + 0.34);

  const boomT = launchT + 0.32;
  // Sub chest punch
  const subBoom = ctx.createOscillator();
  subBoom.type = 'sine';
  subBoom.frequency.setValueAtTime(118, boomT);
  subBoom.frequency.exponentialRampToValueAtTime(34, boomT + 0.24);
  const sg = ctx.createGain();
  sg.gain.setValueAtTime(0.24, boomT);
  sg.gain.exponentialRampToValueAtTime(0.001, boomT + 0.26);
  subBoom.connect(sg);
  sg.connect(dest);
  subBoom.start(boomT);
  subBoom.stop(boomT + 0.28);

  // Air pressure boom
  const boom = ctx.createBufferSource();
  boom.buffer = createNoiseBuffer(ctx, 0.9);
  const blp = ctx.createBiquadFilter();
  blp.type = 'lowpass';
  blp.frequency.setValueAtTime(1150, boomT);
  blp.frequency.exponentialRampToValueAtTime(95, boomT + 0.8);
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(0.26, boomT);
  bg.gain.exponentialRampToValueAtTime(0.002, boomT + 0.85);
  boom.connect(blp);
  blp.connect(bg);
  bg.connect(dest);
  boom.start(boomT);
  boom.stop(boomT + 0.88);

  // Authentic crackling sparkler tail
  const crackle = ctx.createBufferSource();
  crackle.buffer = createCrackleBuffer(ctx, 0.9, 0.022);
  const chp = ctx.createBiquadFilter();
  chp.type = 'bandpass';
  chp.frequency.setValueAtTime(3400, boomT + 0.08);
  chp.Q.value = 1.2;
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0.001, boomT + 0.06);
  cg.gain.linearRampToValueAtTime(0.16, boomT + 0.14);
  cg.gain.exponentialRampToValueAtTime(0.001, boomT + 0.92);
  crackle.connect(chp);
  chp.connect(cg);
  cg.connect(dest);
  crackle.start(boomT + 0.06);
  crackle.stop(boomT + 0.94);
}

/**
 * Normal gifts without full-screen animation MUST remain completely silent per user request.
 */
export function playBasicGiftSound(_giftId?: string): void {
  // Intentionally silent for non-animated gifts.
}

/**
 * Plays real recorded sound effects matched to each animated gift or entrance.
 * Falls back to Web Audio synthesis only if HTMLAudio playback fails.
 */
export function playGiftSceneSound(scene?: ShowcaseSceneType, giftId?: string): () => void {
  if (!scene || !isSoundEffectsEnabled()) return () => {};

  if (activeGiftStopFn) {
    try {
      activeGiftStopFn();
    } catch {
      // Ignore stop errors
    }
    activeGiftStopFn = null;
  }

  const audioUrl = resolveGiftAudioUrl(scene, giftId);
  if (audioUrl) {
    let stopped = false;
    let activeSource: AudioBufferSourceNode | null = null;
    let activeGain: GainNode | null = null;
    let fallbackAudio: HTMLAudioElement | null = null;
    let synthStop: (() => void) | null = null;

    const startHtmlFallback = () => {
      if (stopped) return;
      if (typeof Audio !== 'undefined') {
        const audio = getPreloadedAudio(audioUrl);
        fallbackAudio = audio;
        try {
          audio.pause();
          audio.currentTime = 0;
          audio.volume = 0.88;
          const p = audio.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              if (!stopped) {
                synthStop = playGiftSceneSynthFallback(scene, giftId);
              }
            });
          }
          return;
        } catch {
          // Fall through to synth fallback
        }
      }
      synthStop = playGiftSceneSynthFallback(scene, giftId);
    };

    const ctx = getAudioContext();
    if (ctx) {
      const startBuffer = (buffer: AudioBuffer) => {
        if (stopped) return;
        try {
          const { dry } = getOutputBuses(ctx);
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.95, ctx.currentTime);
          src.connect(gain);
          gain.connect(dry);
          src.start(ctx.currentTime);
          activeSource = src;
          activeGain = gain;
        } catch {
          startHtmlFallback();
        }
      };

      const ensureRunningAndPlay = () => {
        if (stopped) return;
        const cached = decodedBufferCache.get(audioUrl);
        if (cached) {
          startBuffer(cached);
          return;
        }
        void loadDecodedAudioBuffer(audioUrl, ctx).then((decoded) => {
          if (stopped) return;
          if (decoded) {
            startBuffer(decoded);
          } else {
            startHtmlFallback();
          }
        });
      };

      if (ctx.state === 'suspended') {
        ctx
          .resume()
          .then(ensureRunningAndPlay)
          .catch(() => startHtmlFallback());
      } else {
        ensureRunningAndPlay();
      }
    } else {
      startHtmlFallback();
    }

    const stopRealAudio = () => {
      stopped = true;
      if (activeGain && ctx) {
        try {
          const t = ctx.currentTime;
          activeGain.gain.cancelScheduledValues(t);
          activeGain.gain.setValueAtTime(activeGain.gain.value, t);
          activeGain.gain.exponentialRampToValueAtTime(0.0005, t + 0.16);
        } catch {}
      }
      if (activeSource) {
        try {
          activeSource.stop(ctx ? ctx.currentTime + 0.18 : 0);
        } catch {}
        activeSource = null;
      }
      if (fallbackAudio) {
        try {
          fallbackAudio.pause();
          fallbackAudio.currentTime = 0;
        } catch {}
        fallbackAudio = null;
      }
      if (synthStop) {
        try {
          synthStop();
        } catch {}
        synthStop = null;
      }
    };

    activeGiftStopFn = stopRealAudio;
    return stopRealAudio;
  }

  const stopSynth = playGiftSceneSynthFallback(scene, giftId);
  activeGiftStopFn = stopSynth;
  return stopSynth;
}

function playGiftSceneSynthFallback(scene: ShowcaseSceneType, giftId?: string): () => void {
  return runWithAudioCtx((ctx, now) => {
    const channel = createSceneChannel(ctx, now, 0.44);

    switch (scene) {
      case 'yacht_sea':
      case 'yacht_svga': {
        // Rolling ocean surf with gentle dual-wave swell + bow splash + warm cruise horn
        const surf = ctx.createBufferSource();
        surf.buffer = createNoiseBuffer(ctx, 4.2);
        const surfFilter = ctx.createBiquadFilter();
        surfFilter.type = 'lowpass';
        surfFilter.Q.value = 0.7;
        surfFilter.frequency.setValueAtTime(190, now);
        surfFilter.frequency.linearRampToValueAtTime(760, now + 1.3);
        surfFilter.frequency.linearRampToValueAtTime(280, now + 2.6);
        surfFilter.frequency.linearRampToValueAtTime(620, now + 3.4);
        surfFilter.frequency.linearRampToValueAtTime(190, now + 4.1);
        const surfGain = ctx.createGain();
        surfGain.gain.setValueAtTime(0.005, now);
        surfGain.gain.linearRampToValueAtTime(0.22, now + 0.85);
        surfGain.gain.exponentialRampToValueAtTime(0.003, now + 4.15);
        surf.connect(surfFilter);
        surfFilter.connect(surfGain);
        surfGain.connect(channel);
        surf.start(now);
        surf.stop(now + 4.2);

        // Sea-foam water spray shimmer
        const spray = ctx.createBufferSource();
        spray.buffer = createWhiteNoiseBuffer(ctx, 3.4);
        const sbp = ctx.createBiquadFilter();
        sbp.type = 'bandpass';
        sbp.frequency.setValueAtTime(2200, now);
        sbp.Q.value = 1.4;
        const spg = ctx.createGain();
        spg.gain.setValueAtTime(0.002, now);
        spg.gain.linearRampToValueAtTime(0.028, now + 1.1);
        spg.gain.exponentialRampToValueAtTime(0.001, now + 3.3);
        spray.connect(sbp);
        sbp.connect(spg);
        spg.connect(channel);
        spray.start(now);
        spray.stop(now + 3.35);

        const playShipHorn = (offset: number, dur: number) => {
          const shaper = ctx.createWaveShaper();
          shaper.curve = getWarmDriveCurve();
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(420, now + offset);
          const hg = ctx.createGain();
          hg.gain.setValueAtTime(0.001, now + offset);
          hg.gain.linearRampToValueAtTime(0.18, now + offset + 0.16);
          hg.gain.setValueAtTime(0.16, now + offset + dur - 0.2);
          hg.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
          shaper.connect(lp);
          lp.connect(hg);
          hg.connect(channel);

          [87.31, 109.99, 130.81, 174.61].forEach((freq) => {
            const osc = ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now + offset);
            osc.frequency.linearRampToValueAtTime(freq * 0.985, now + offset + dur);
            osc.connect(shaper);
            osc.start(now + offset);
            osc.stop(now + offset + dur + 0.05);
          });
        };
        playShipHorn(0.32, 0.9);
        playShipHorn(1.55, 1.25);
        break;
      }

      case 'rolls_royce_svga': {
        // Ultra-refined luxury V12 purr + silky tarmac cruise + welcoming crystal chime
        const shaper = ctx.createWaveShaper();
        shaper.curve = getWarmDriveCurve();
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 1.1;
        lp.frequency.setValueAtTime(210, now);
        lp.frequency.exponentialRampToValueAtTime(640, now + 1.45);
        lp.frequency.exponentialRampToValueAtTime(240, now + 3.6);

        const purrGain = ctx.createGain();
        purrGain.gain.setValueAtTime(0.005, now);
        purrGain.gain.linearRampToValueAtTime(0.19, now + 0.45);
        purrGain.gain.setValueAtTime(0.16, now + 2.2);
        purrGain.gain.exponentialRampToValueAtTime(0.002, now + 3.7);

        shaper.connect(lp);
        lp.connect(purrGain);
        purrGain.connect(channel);

        [1, 1.5, 2.0].forEach((mult) => {
          const osc = ctx.createOscillator();
          osc.type = mult === 1 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(52 * mult, now);
          osc.frequency.exponentialRampToValueAtTime(118 * mult, now + 1.2);
          osc.frequency.setValueAtTime(92 * mult, now + 1.28);
          osc.frequency.exponentialRampToValueAtTime(132 * mult, now + 2.45);
          osc.frequency.exponentialRampToValueAtTime(64 * mult, now + 3.65);
          osc.connect(shaper);
          osc.start(now);
          osc.stop(now + 3.7);
        });

        // Silky tarmac air swoosh
        const glide = ctx.createBufferSource();
        glide.buffer = createNoiseBuffer(ctx, 3.2);
        const gbp = ctx.createBiquadFilter();
        gbp.type = 'bandpass';
        gbp.frequency.setValueAtTime(340, now);
        gbp.frequency.linearRampToValueAtTime(860, now + 1.4);
        gbp.frequency.linearRampToValueAtTime(290, now + 3.1);
        const gg = ctx.createGain();
        gg.gain.setValueAtTime(0.002, now);
        gg.gain.linearRampToValueAtTime(0.085, now + 0.9);
        gg.gain.exponentialRampToValueAtTime(0.002, now + 3.15);
        glide.connect(gbp);
        gbp.connect(gg);
        gg.connect(channel);
        glide.start(now);
        glide.stop(now + 3.2);

        // Prestige cabin chime
        triggerDiamondChime(ctx, channel, now + 0.65, 783.99, 0.048, 1.2);
        triggerDiamondChime(ctx, channel, now + 0.95, 1174.66, 0.042, 1.35);
        break;
      }

      case 'posche_svga':
      case 'bugatti_svga':
      case 'lightning_car_alpha':
      case 'love_roadster_svga': {
        // Multi-cylinder supercar roar with waveshaped combustion + turbo spool + blow-off valve
        const isBugatti = scene === 'bugatti_svga';
        const basePitch = isBugatti ? 1.12 : 1.0;

        const shaper = ctx.createWaveShaper();
        shaper.curve = getRoarDriveCurve();

        const engFilter = ctx.createBiquadFilter();
        engFilter.type = 'lowpass';
        engFilter.Q.value = 1.9;
        engFilter.frequency.setValueAtTime(280, now);
        engFilter.frequency.exponentialRampToValueAtTime(1450, now + 0.85);
        engFilter.frequency.setValueAtTime(680, now + 0.9);
        engFilter.frequency.exponentialRampToValueAtTime(1750, now + 2.05);
        engFilter.frequency.exponentialRampToValueAtTime(310, now + 3.7);

        const engGain = ctx.createGain();
        engGain.gain.setValueAtTime(0.008, now);
        engGain.gain.linearRampToValueAtTime(0.18, now + 0.22);
        engGain.gain.setValueAtTime(0.16, now + 2.5);
        engGain.gain.exponentialRampToValueAtTime(0.002, now + 3.75);

        shaper.connect(engFilter);
        engFilter.connect(engGain);
        engGain.connect(channel);

        [
          { type: 'sawtooth' as OscillatorType, mult: 1.0 },
          { type: 'sawtooth' as OscillatorType, mult: 1.498 },
          { type: 'triangle' as OscillatorType, mult: 0.5 },
        ].forEach(({ type, mult }) => {
          const osc = ctx.createOscillator();
          osc.type = type;
          osc.frequency.setValueAtTime(76 * mult * basePitch, now);
          osc.frequency.exponentialRampToValueAtTime(235 * mult * basePitch, now + 0.84);
          osc.frequency.setValueAtTime(152 * mult * basePitch, now + 0.9);
          osc.frequency.exponentialRampToValueAtTime(288 * mult * basePitch, now + 1.92);
          osc.frequency.setValueAtTime(188 * mult * basePitch, now + 1.98);
          osc.frequency.exponentialRampToValueAtTime(325 * mult * basePitch, now + 2.85);
          osc.frequency.exponentialRampToValueAtTime(98 * mult * basePitch, now + 3.7);
          osc.connect(shaper);
          osc.start(now);
          osc.stop(now + 3.75);
        });

        // Subtle turbo spool + pneumatic blow-off valve on shifts (0.88s & 1.96s)
        [0.86, 1.95].forEach((shiftT) => {
          const bov = ctx.createBufferSource();
          bov.buffer = createWhiteNoiseBuffer(ctx, 0.22);
          const bbp = ctx.createBiquadFilter();
          bbp.type = 'bandpass';
          bbp.Q.value = 3.6;
          bbp.frequency.setValueAtTime(4200, now + shiftT);
          bbp.frequency.exponentialRampToValueAtTime(1400, now + shiftT + 0.18);
          const bg = ctx.createGain();
          bg.gain.setValueAtTime(0.09, now + shiftT);
          bg.gain.exponentialRampToValueAtTime(0.002, now + shiftT + 0.19);
          bov.connect(bbp);
          bbp.connect(bg);
          bg.connect(channel);
          bov.start(now + shiftT);
          bov.stop(now + shiftT + 0.2);
        });

        // Road rush whoosh
        const rush = ctx.createBufferSource();
        rush.buffer = createNoiseBuffer(ctx, 3.2);
        const rbp = ctx.createBiquadFilter();
        rbp.type = 'bandpass';
        rbp.frequency.setValueAtTime(520, now);
        rbp.frequency.exponentialRampToValueAtTime(1650, now + 2.1);
        rbp.frequency.exponentialRampToValueAtTime(420, now + 3.15);
        const rg = ctx.createGain();
        rg.gain.setValueAtTime(0.004, now);
        rg.gain.linearRampToValueAtTime(0.11, now + 1.2);
        rg.gain.exponentialRampToValueAtTime(0.002, now + 3.18);
        rush.connect(rbp);
        rbp.connect(rg);
        rg.connect(channel);
        rush.start(now);
        rush.stop(now + 3.2);
        break;
      }

      case 'moto_cruiser_svga': {
        // Warm V-Twin motorcycle thump & exhaust rumble
        const shaper = ctx.createWaveShaper();
        shaper.curve = getRoarDriveCurve();

        const vTwin = ctx.createOscillator();
        const chugLfo = ctx.createOscillator();
        const chugGain = ctx.createGain();
        const sub = ctx.createOscillator();
        vTwin.type = 'sawtooth';
        sub.type = 'triangle';
        chugLfo.type = 'sine';
        chugLfo.frequency.setValueAtTime(13, now);
        chugLfo.frequency.linearRampToValueAtTime(24, now + 1.5);
        chugGain.gain.setValueAtTime(11, now);
        chugLfo.connect(chugGain);
        chugGain.connect(vTwin.frequency);

        vTwin.frequency.setValueAtTime(46, now);
        vTwin.frequency.exponentialRampToValueAtTime(124, now + 0.95);
        vTwin.frequency.setValueAtTime(86, now + 1.06);
        vTwin.frequency.exponentialRampToValueAtTime(162, now + 2.15);
        vTwin.frequency.exponentialRampToValueAtTime(62, now + 3.4);

        sub.frequency.setValueAtTime(32, now);
        sub.frequency.exponentialRampToValueAtTime(81, now + 2.1);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 1.8;
        lp.frequency.setValueAtTime(200, now);
        lp.frequency.exponentialRampToValueAtTime(640, now + 2.0);
        lp.frequency.exponentialRampToValueAtTime(240, now + 3.4);

        const eg = ctx.createGain();
        eg.gain.setValueAtTime(0.008, now);
        eg.gain.linearRampToValueAtTime(0.21, now + 0.22);
        eg.gain.exponentialRampToValueAtTime(0.002, now + 3.45);

        vTwin.connect(shaper);
        sub.connect(shaper);
        shaper.connect(lp);
        lp.connect(eg);
        eg.connect(channel);

        vTwin.start(now);
        sub.start(now);
        chugLfo.start(now);
        vTwin.stop(now + 3.5);
        sub.stop(now + 3.5);
        chugLfo.stop(now + 3.5);
        break;
      }

      case 'carriage_svga': {
        // Woody cobblestone clip-clop hooves + gentle brass sleigh bells + royal strings
        const hoofBuf = createWhiteNoiseBuffer(ctx, 0.045);
        [0.1, 0.26, 0.45, 0.61, 0.8, 0.96, 1.15, 1.31].forEach((offset, i) => {
          const hit = ctx.createBufferSource();
          hit.buffer = hoofBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(i % 2 === 0 ? 780 : 620, now + offset);
          bp.Q.value = 4.2;
          const hg = ctx.createGain();
          hg.gain.setValueAtTime(0.18, now + offset);
          hg.gain.exponentialRampToValueAtTime(0.002, now + offset + 0.045);
          hit.connect(bp);
          bp.connect(hg);
          hg.connect(channel);
          hit.start(now + offset);
          hit.stop(now + offset + 0.05);
        });

        [0.14, 0.48, 0.86, 1.24].forEach((offset, idx) => {
          triggerDiamondChime(ctx, channel, now + offset, 2100 + idx * 110, 0.028, 0.22);
          triggerDiamondChime(ctx, channel, now + offset + 0.045, 2750 + idx * 90, 0.022, 0.2);
        });

        triggerWarmPad(ctx, channel, now + 0.45, 261.63, 2.5, 0.05);
        triggerWarmPad(ctx, channel, now + 0.55, 392.0, 2.4, 0.045);
        triggerBrassNote(ctx, channel, now + 0.72, 392.0, 0.85, 0.065);
        triggerBrassNote(ctx, channel, now + 0.94, 523.25, 1.1, 0.075);
        triggerHarpPluck(ctx, channel, now + 1.2, 659.25, 0.065, 1.25);
        triggerHarpPluck(ctx, channel, now + 1.32, 783.99, 0.065, 1.35);
        break;
      }

      case 'thunder_truck': {
        // Deep V8 engine + natural thunder rumble
        const shaper = ctx.createWaveShaper();
        shaper.curve = getRoarDriveCurve();

        const v8 = ctx.createOscillator();
        const v8Sub = ctx.createOscillator();
        v8.type = 'sawtooth';
        v8Sub.type = 'triangle';
        v8.frequency.setValueAtTime(48, now);
        v8.frequency.exponentialRampToValueAtTime(132, now + 1.1);
        v8.frequency.exponentialRampToValueAtTime(78, now + 2.3);
        v8Sub.frequency.setValueAtTime(28, now);
        v8Sub.frequency.exponentialRampToValueAtTime(68, now + 1.1);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 1.6;
        lp.frequency.setValueAtTime(220, now);
        lp.frequency.exponentialRampToValueAtTime(620, now + 1.3);
        lp.frequency.exponentialRampToValueAtTime(260, now + 3.4);

        const eg = ctx.createGain();
        eg.gain.setValueAtTime(0.008, now);
        eg.gain.linearRampToValueAtTime(0.18, now + 0.25);
        eg.gain.exponentialRampToValueAtTime(0.002, now + 3.5);

        v8.connect(shaper);
        v8Sub.connect(shaper);
        shaper.connect(lp);
        lp.connect(eg);
        eg.connect(channel);
        v8.start(now);
        v8Sub.start(now);
        v8.stop(now + 3.55);
        v8Sub.stop(now + 3.55);

        const crackT = now + 1.25;
        const crack = ctx.createBufferSource();
        crack.buffer = createNoiseBuffer(ctx, 2.2);
        const clp = ctx.createBiquadFilter();
        clp.type = 'lowpass';
        clp.frequency.setValueAtTime(2800, crackT);
        clp.frequency.exponentialRampToValueAtTime(95, crackT + 1.9);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.28, crackT);
        cg.gain.exponentialRampToValueAtTime(0.003, crackT + 2.1);
        crack.connect(clp);
        clp.connect(cg);
        cg.connect(channel);
        crack.start(crackT);
        crack.stop(crackT + 2.15);
        break;
      }

      case 'frost_truck': {
        // Howling arctic wind + crystalline ice shimmer
        const wind = ctx.createBufferSource();
        wind.buffer = createNoiseBuffer(ctx, 3.6);
        const wbp = ctx.createBiquadFilter();
        wbp.type = 'bandpass';
        wbp.Q.value = 2.4;
        wbp.frequency.setValueAtTime(320, now);
        wbp.frequency.exponentialRampToValueAtTime(1250, now + 1.2);
        wbp.frequency.exponentialRampToValueAtTime(380, now + 3.4);
        const wg = ctx.createGain();
        wg.gain.setValueAtTime(0.008, now);
        wg.gain.linearRampToValueAtTime(0.2, now + 0.65);
        wg.gain.exponentialRampToValueAtTime(0.002, now + 3.55);
        wind.connect(wbp);
        wbp.connect(wg);
        wg.connect(channel);
        wind.start(now);
        wind.stop(now + 3.6);

        [1480, 1975, 2489, 2960].forEach((hz, i) => {
          triggerDiamondChime(ctx, channel, now + 1.3 + i * 0.07, hz, 0.042, 0.9);
        });
        break;
      }

      case 'cloud_bear_svga':
      case 'gold_heli_alpha': {
        // Visual: /svga/gifts/aeroplane.svga — Cute Aeroplane flying across clouds!
        // Smooth propeller/cabin cruise hum + airy cloud rush + cheerful sky-adventure marimba chimes
        const propShaper = ctx.createWaveShaper();
        propShaper.curve = getWarmDriveCurve();
        const propLp = ctx.createBiquadFilter();
        propLp.type = 'lowpass';
        propLp.frequency.setValueAtTime(240, now);
        propLp.frequency.linearRampToValueAtTime(380, now + 1.1);
        propLp.frequency.linearRampToValueAtTime(210, now + 3.2);

        const propGain = ctx.createGain();
        propGain.gain.setValueAtTime(0.004, now);
        propGain.gain.linearRampToValueAtTime(0.11, now + 0.4);
        propGain.gain.setValueAtTime(0.09, now + 2.0);
        propGain.gain.exponentialRampToValueAtTime(0.002, now + 3.25);

        const propOsc = ctx.createOscillator();
        const propSub = ctx.createOscillator();
        propOsc.type = 'triangle';
        propSub.type = 'sine';
        propOsc.frequency.setValueAtTime(92, now);
        propOsc.frequency.linearRampToValueAtTime(126, now + 1.15);
        propOsc.frequency.linearRampToValueAtTime(84, now + 3.2);
        propSub.frequency.setValueAtTime(46, now);
        propSub.frequency.linearRampToValueAtTime(63, now + 1.15);

        propOsc.connect(propShaper);
        propSub.connect(propShaper);
        propShaper.connect(propLp);
        propLp.connect(propGain);
        propGain.connect(channel);
        propOsc.start(now);
        propSub.start(now);
        propOsc.stop(now + 3.3);
        propSub.stop(now + 3.3);

        // Airy cloud breeze passing wings
        const skyWind = ctx.createBufferSource();
        skyWind.buffer = createNoiseBuffer(ctx, 3.2);
        const swBp = ctx.createBiquadFilter();
        swBp.type = 'bandpass';
        swBp.Q.value = 1.1;
        swBp.frequency.setValueAtTime(380, now);
        swBp.frequency.linearRampToValueAtTime(980, now + 1.25);
        swBp.frequency.linearRampToValueAtTime(340, now + 3.1);
        const swGain = ctx.createGain();
        swGain.gain.setValueAtTime(0.004, now);
        swGain.gain.linearRampToValueAtTime(0.14, now + 0.9);
        swGain.gain.exponentialRampToValueAtTime(0.002, now + 3.15);
        skyWind.connect(swBp);
        swBp.connect(swGain);
        swGain.connect(channel);
        skyWind.start(now);
        skyWind.stop(now + 3.2);

        // Cheerful cabin chime + uplifting sky melody
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
          triggerMarimbaNote(ctx, channel, now + 0.16 + i * 0.12, hz, 0.068, 0.65);
        });
        triggerCrystalBell(ctx, channel, now + 0.72, 1318.51, 0.048, 1.1, 0.8);
        break;
      }

      case 'balloon_arch_svga':
      case 'royal_crown_scene':
      case 'money_tree_alpha': {
        // Both render glowing Royal Crowns (sovereign_crown.svga / royal_crown cutout)
        // Noble warm golden pad + diamond tiara crystal cascade + regal harp flourish
        triggerWarmPad(ctx, channel, now + 0.04, 261.63, 2.4, 0.055);
        triggerWarmPad(ctx, channel, now + 0.08, 392.0, 2.3, 0.048);
        triggerHarpPluck(ctx, channel, now + 0.06, 261.63, 0.075, 1.6);
        triggerHarpPluck(ctx, channel, now + 0.18, 392.0, 0.07, 1.5);
        triggerHarpPluck(ctx, channel, now + 0.3, 523.25, 0.07, 1.5);
        triggerBrassNote(ctx, channel, now + 0.25, 523.25, 1.15, 0.065);

        [1046.5, 1318.51, 1567.98, 2093.0, 2637.02].forEach((freq, i) => {
          triggerDiamondChime(ctx, channel, now + 0.35 + i * 0.11, freq, 0.052, 1.35);
        });
        break;
      }

      case 'candy_town_svga': {
        // Enchanted Candy Wonderland: cheerful wooden marimba + bright glockenspiel + bubbly sparkle
        const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1318.51];
        notes.forEach((hz, i) => {
          triggerMarimbaNote(ctx, channel, now + 0.06 + i * 0.11, hz, 0.08, 0.65);
        });
        [1318.51, 1567.98, 2093.0].forEach((hz, i) => {
          triggerCrystalBell(ctx, channel, now + 0.65 + i * 0.1, hz, 0.048, 0.95, 0.95);
        });
        // Subtle magic shimmer dust
        const swirl = ctx.createBufferSource();
        swirl.buffer = createWhiteNoiseBuffer(ctx, 1.3);
        const sbp = ctx.createBiquadFilter();
        sbp.type = 'bandpass';
        sbp.frequency.setValueAtTime(1800, now + 0.1);
        sbp.frequency.exponentialRampToValueAtTime(4200, now + 1.1);
        sbp.Q.value = 3.0;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.001, now + 0.1);
        sg.gain.linearRampToValueAtTime(0.032, now + 0.55);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
        swirl.connect(sbp);
        sbp.connect(sg);
        sg.connect(channel);
        swirl.start(now + 0.1);
        swirl.stop(now + 1.3);
        break;
      }

      case 'jet_sky':
      case 'jet_svga': {
        // Realistic supersonic fighter Doppler pass: approaching whine -> overhead jet roar -> sonic boom
        const jetNoise = ctx.createBufferSource();
        jetNoise.buffer = createNoiseBuffer(ctx, 3.8);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.95;
        bp.frequency.setValueAtTime(210, now);
        bp.frequency.exponentialRampToValueAtTime(2150, now + 1.18);
        bp.frequency.exponentialRampToValueAtTime(220, now + 3.6);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.006, now);
        g.gain.linearRampToValueAtTime(0.28, now + 1.15);
        g.gain.exponentialRampToValueAtTime(0.002, now + 3.7);
        jetNoise.connect(bp);
        bp.connect(g);
        g.connect(channel);
        jetNoise.start(now);
        jetNoise.stop(now + 3.75);

        // Jet turbine whine with Doppler pitch drop on pass
        const whine = ctx.createOscillator();
        whine.type = 'sine';
        whine.frequency.setValueAtTime(1950, now);
        whine.frequency.linearRampToValueAtTime(2150, now + 1.05);
        whine.frequency.exponentialRampToValueAtTime(760, now + 2.9);
        const wg = ctx.createGain();
        wg.gain.setValueAtTime(0.001, now);
        wg.gain.linearRampToValueAtTime(0.028, now + 1.05);
        wg.gain.exponentialRampToValueAtTime(0.001, now + 2.95);
        whine.connect(wg);
        wg.connect(channel);
        whine.start(now);
        whine.stop(now + 3.0);

        // Supersonic shockwave punch
        const boomT = now + 1.24;
        const subPunch = ctx.createOscillator();
        subPunch.type = 'sine';
        subPunch.frequency.setValueAtTime(110, boomT);
        subPunch.frequency.exponentialRampToValueAtTime(34, boomT + 0.3);
        const spg = ctx.createGain();
        spg.gain.setValueAtTime(0.28, boomT);
        spg.gain.exponentialRampToValueAtTime(0.002, boomT + 0.32);
        subPunch.connect(spg);
        spg.connect(channel);
        subPunch.start(boomT);
        subPunch.stop(boomT + 0.34);

        const boom = ctx.createBufferSource();
        boom.buffer = createNoiseBuffer(ctx, 0.85);
        const blp = ctx.createBiquadFilter();
        blp.type = 'lowpass';
        blp.frequency.setValueAtTime(980, boomT);
        blp.frequency.exponentialRampToValueAtTime(88, boomT + 0.72);
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.26, boomT);
        bg.gain.exponentialRampToValueAtTime(0.002, boomT + 0.78);
        boom.connect(blp);
        blp.connect(bg);
        bg.connect(channel);
        boom.start(boomT);
        boom.stop(boomT + 0.82);
        break;
      }

      case 'moon_lotus_svga': {
        // Visual: /svga/gifts/phoenix_fire.svga — Rising Fiery Phoenix / Glowing Moon Lotus!
        // Dramatic sweeping phoenix wing gusts + shimmering flame aura + noble golden chimes
        [0.14, 0.62, 1.18].forEach((off, idx) => {
          const wing = ctx.createBufferSource();
          wing.buffer = createNoiseBuffer(ctx, 0.42);
          const fbp = ctx.createBiquadFilter();
          fbp.type = 'bandpass';
          fbp.Q.value = 1.4;
          fbp.frequency.setValueAtTime(240, now + off);
          fbp.frequency.exponentialRampToValueAtTime(760, now + off + 0.16);
          fbp.frequency.exponentialRampToValueAtTime(220, now + off + 0.38);
          const fg = ctx.createGain();
          fg.gain.setValueAtTime(0.004, now + off);
          fg.gain.linearRampToValueAtTime(idx === 1 ? 0.2 : 0.15, now + off + 0.14);
          fg.gain.exponentialRampToValueAtTime(0.002, now + off + 0.4);
          wing.connect(fbp);
          fbp.connect(fg);
          fg.connect(channel);
          wing.start(now + off);
          wing.stop(now + off + 0.42);
        });

        // Subtle flame crackle shimmer
        const flame = ctx.createBufferSource();
        flame.buffer = createCrackleBuffer(ctx, 1.8, 0.015);
        const fbp = ctx.createBiquadFilter();
        fbp.type = 'bandpass';
        fbp.frequency.setValueAtTime(2600, now + 0.4);
        const flg = ctx.createGain();
        flg.gain.setValueAtTime(0.001, now + 0.4);
        flg.gain.linearRampToValueAtTime(0.11, now + 0.85);
        flg.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
        flame.connect(fbp);
        fbp.connect(flg);
        flg.connect(channel);
        flame.start(now + 0.4);
        flame.stop(now + 2.15);

        // Luminous phoenix lotus harp + rising chime
        triggerWarmPad(ctx, channel, now + 0.2, 293.66, 2.2, 0.048);
        [440.0, 554.37, 659.25, 880.0, 1108.73].forEach((hz, i) => {
          triggerHarpPluck(ctx, channel, now + 0.28 + i * 0.11, hz, 0.072, 1.45);
        });
        triggerDiamondChime(ctx, channel, now + 0.9, 1318.51, 0.052, 1.35);
        break;
      }

      case 'falcon_cry':
      case 'white_eagle_alpha':
      case 'phoenix_svga':
      case 'phoenix_lava_alpha': {
        // Majestic wing flaps + warm formant-filtered raptor cry
        [0.18, 0.6, 1.06, 1.56].forEach((offset, i) => {
          const flap = ctx.createBufferSource();
          flap.buffer = createNoiseBuffer(ctx, 0.36);
          const fbp = ctx.createBiquadFilter();
          fbp.type = 'bandpass';
          fbp.Q.value = 1.5;
          fbp.frequency.setValueAtTime(260, now + offset);
          fbp.frequency.exponentialRampToValueAtTime(680, now + offset + 0.14);
          fbp.frequency.exponentialRampToValueAtTime(210, now + offset + 0.34);
          const fg = ctx.createGain();
          fg.gain.setValueAtTime(0.004, now + offset);
          fg.gain.linearRampToValueAtTime(i === 2 ? 0.21 : 0.15, now + offset + 0.12);
          fg.gain.exponentialRampToValueAtTime(0.002, now + offset + 0.35);
          flap.connect(fbp);
          fbp.connect(fg);
          fg.connect(channel);
          flap.start(now + offset);
          flap.stop(now + offset + 0.36);
        });

        const playCry = (offset: number, startHz: number, endHz: number, dur: number) => {
          const osc = ctx.createOscillator();
          const vib = ctx.createOscillator();
          const vibGain = ctx.createGain();
          osc.type = 'triangle';
          vib.frequency.setValueAtTime(26, now + offset);
          vibGain.gain.setValueAtTime(38, now + offset);
          vib.connect(vibGain);
          vibGain.connect(osc.frequency);

          osc.frequency.setValueAtTime(startHz, now + offset);
          osc.frequency.exponentialRampToValueAtTime(endHz, now + offset + dur);

          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 2.8;
          bp.frequency.setValueAtTime(startHz * 0.95, now + offset);
          bp.frequency.exponentialRampToValueAtTime(endHz * 0.9, now + offset + dur);

          const sg = ctx.createGain();
          sg.gain.setValueAtTime(0.001, now + offset);
          sg.gain.linearRampToValueAtTime(0.13, now + offset + 0.06);
          sg.gain.exponentialRampToValueAtTime(0.002, now + offset + dur);

          osc.connect(bp);
          bp.connect(sg);
          sg.connect(channel);
          osc.start(now + offset);
          vib.start(now + offset);
          osc.stop(now + offset + dur + 0.04);
          vib.stop(now + offset + dur + 0.04);
        };
        playCry(0.45, 2250, 1340, 0.72);
        playCry(1.75, 2080, 1180, 0.65);
        break;
      }

      case 'wolf_svga': {
        // Atmospheric night wind + smooth resonant timber wolf howl
        const wind = ctx.createBufferSource();
        wind.buffer = createNoiseBuffer(ctx, 2.8);
        const wbp = ctx.createBiquadFilter();
        wbp.type = 'bandpass';
        wbp.Q.value = 2.0;
        wbp.frequency.setValueAtTime(320, now);
        wbp.frequency.linearRampToValueAtTime(720, now + 1.3);
        const wg = ctx.createGain();
        wg.gain.setValueAtTime(0.006, now);
        wg.gain.linearRampToValueAtTime(0.12, now + 0.6);
        wg.gain.exponentialRampToValueAtTime(0.002, now + 2.75);
        wind.connect(wbp);
        wbp.connect(wg);
        wg.connect(channel);
        wind.start(now);
        wind.stop(now + 2.8);

        const howl = ctx.createOscillator();
        const howlSub = ctx.createOscillator();
        howl.type = 'triangle';
        howlSub.type = 'sine';
        howl.frequency.setValueAtTime(240, now + 0.35);
        howl.frequency.exponentialRampToValueAtTime(485, now + 1.05);
        howl.frequency.exponentialRampToValueAtTime(300, now + 2.45);
        howlSub.frequency.setValueAtTime(120, now + 0.35);
        howlSub.frequency.exponentialRampToValueAtTime(242, now + 1.05);
        howlSub.frequency.exponentialRampToValueAtTime(150, now + 2.45);

        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0.001, now + 0.35);
        hg.gain.linearRampToValueAtTime(0.12, now + 0.85);
        hg.gain.exponentialRampToValueAtTime(0.002, now + 2.55);
        howl.connect(hg);
        howlSub.connect(hg);
        hg.connect(channel);
        howl.start(now + 0.35);
        howlSub.start(now + 0.35);
        howl.stop(now + 2.6);
        howlSub.stop(now + 2.6);
        break;
      }

      case 'fire_horse': {
        const hoofBuf = createWhiteNoiseBuffer(ctx, 0.045);
        [0.14, 0.3, 0.44, 0.72, 0.88, 1.02].forEach((offset) => {
          const hit = ctx.createBufferSource();
          hit.buffer = hoofBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(640, now + offset);
          bp.Q.value = 3.5;
          const hg = ctx.createGain();
          hg.gain.setValueAtTime(0.16, now + offset);
          hg.gain.exponentialRampToValueAtTime(0.002, now + offset + 0.05);
          hit.connect(bp);
          bp.connect(hg);
          hg.connect(channel);
          hit.start(now + offset);
          hit.stop(now + offset + 0.055);
        });

        const neigh = ctx.createOscillator();
        const vib = ctx.createOscillator();
        const vg = ctx.createGain();
        neigh.type = 'triangle';
        vib.frequency.setValueAtTime(16, now + 1.2);
        vg.gain.setValueAtTime(34, now + 1.2);
        vib.connect(vg);
        vg.connect(neigh.frequency);
        neigh.frequency.setValueAtTime(520, now + 1.2);
        neigh.frequency.linearRampToValueAtTime(840, now + 1.46);
        neigh.frequency.exponentialRampToValueAtTime(320, now + 2.2);
        const nlp = ctx.createBiquadFilter();
        nlp.type = 'bandpass';
        nlp.Q.value = 2.4;
        nlp.frequency.setValueAtTime(980, now + 1.2);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.001, now + 1.2);
        ng.gain.linearRampToValueAtTime(0.13, now + 1.35);
        ng.gain.exponentialRampToValueAtTime(0.002, now + 2.24);
        neigh.connect(nlp);
        nlp.connect(ng);
        ng.connect(channel);
        neigh.start(now + 1.2);
        vib.start(now + 1.2);
        neigh.stop(now + 2.26);
        vib.stop(now + 2.26);
        break;
      }

      case 'lion_roar':
      case 'lion_svga':
      case 'roaring_lion_svga': {
        // Heavy royal paw thuds -> realistic dual-formant lion roar + chest breath + golden wing whoosh
        [0.45, 0.78].forEach((tOff) => {
          const thud = ctx.createOscillator();
          thud.type = 'sine';
          thud.frequency.setValueAtTime(98, now + tOff);
          thud.frequency.exponentialRampToValueAtTime(32, now + tOff + 0.22);
          const tg = ctx.createGain();
          tg.gain.setValueAtTime(0.26, now + tOff);
          tg.gain.exponentialRampToValueAtTime(0.002, now + tOff + 0.24);
          thud.connect(tg);
          tg.connect(channel);
          thud.start(now + tOff);
          thud.stop(now + tOff + 0.26);
        });

        const rStart = now + 0.98;
        const shaper = ctx.createWaveShaper();
        shaper.curve = getRoarDriveCurve();

        const growl = ctx.createOscillator();
        const subGrowl = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        growl.type = 'sawtooth';
        subGrowl.type = 'triangle';
        growl.frequency.setValueAtTime(108, rStart);
        growl.frequency.linearRampToValueAtTime(132, rStart + 0.35);
        growl.frequency.exponentialRampToValueAtTime(52, rStart + 2.15);

        subGrowl.frequency.setValueAtTime(54, rStart);
        subGrowl.frequency.linearRampToValueAtTime(66, rStart + 0.35);
        subGrowl.frequency.exponentialRampToValueAtTime(30, rStart + 2.15);

        mod.frequency.setValueAtTime(24, rStart);
        modGain.gain.setValueAtTime(22, rStart);
        mod.connect(modGain);
        modGain.connect(growl.frequency);

        const breathNoise = ctx.createBufferSource();
        breathNoise.buffer = createNoiseBuffer(ctx, 2.4);

        // Two vocal chest/throat formants give natural lion anatomy rather than raw buzz
        const chestFormant = ctx.createBiquadFilter();
        chestFormant.type = 'bandpass';
        chestFormant.Q.value = 1.6;
        chestFormant.frequency.setValueAtTime(210, rStart);
        chestFormant.frequency.linearRampToValueAtTime(380, rStart + 0.38);
        chestFormant.frequency.exponentialRampToValueAtTime(135, rStart + 2.2);

        const throatFormant = ctx.createBiquadFilter();
        throatFormant.type = 'bandpass';
        throatFormant.Q.value = 2.2;
        throatFormant.frequency.setValueAtTime(520, rStart);
        throatFormant.frequency.linearRampToValueAtTime(760, rStart + 0.38);
        throatFormant.frequency.exponentialRampToValueAtTime(260, rStart + 2.2);

        const rg = ctx.createGain();
        rg.gain.setValueAtTime(0.008, rStart);
        rg.gain.linearRampToValueAtTime(0.32, rStart + 0.28);
        rg.gain.setValueAtTime(0.27, rStart + 1.0);
        rg.gain.exponentialRampToValueAtTime(0.003, rStart + 2.28);

        growl.connect(shaper);
        subGrowl.connect(shaper);
        shaper.connect(chestFormant);
        shaper.connect(throatFormant);
        breathNoise.connect(chestFormant);
        breathNoise.connect(throatFormant);
        chestFormant.connect(rg);
        throatFormant.connect(rg);
        rg.connect(channel);

        growl.start(rStart);
        subGrowl.start(rStart);
        mod.start(rStart);
        breathNoise.start(rStart);
        growl.stop(rStart + 2.35);
        subGrowl.stop(rStart + 2.35);
        mod.stop(rStart + 2.35);
        breathNoise.stop(rStart + 2.35);
        break;
      }

      case 'dragon_svga':
      case 'thunder_dragon_alpha': {
        // Wing beats -> deep chest growl -> roaring crackling fire breath
        [0.08, 0.44].forEach((off) => {
          const wing = ctx.createBufferSource();
          wing.buffer = createNoiseBuffer(ctx, 0.38);
          const wlp = ctx.createBiquadFilter();
          wlp.type = 'bandpass';
          wlp.Q.value = 1.2;
          wlp.frequency.setValueAtTime(220, now + off);
          wlp.frequency.exponentialRampToValueAtTime(580, now + off + 0.16);
          const wg = ctx.createGain();
          wg.gain.setValueAtTime(0.008, now + off);
          wg.gain.linearRampToValueAtTime(0.22, now + off + 0.12);
          wg.gain.exponentialRampToValueAtTime(0.002, now + off + 0.36);
          wing.connect(wlp);
          wlp.connect(wg);
          wg.connect(channel);
          wing.start(now + off);
          wing.stop(now + off + 0.38);
        });

        const roarStart = now + 0.78;
        const fireNoise = ctx.createBufferSource();
        fireNoise.buffer = createNoiseBuffer(ctx, 3.0);
        const fireFilter = ctx.createBiquadFilter();
        fireFilter.type = 'bandpass';
        fireFilter.Q.value = 0.8;
        fireFilter.frequency.setValueAtTime(260, roarStart);
        fireFilter.frequency.exponentialRampToValueAtTime(1550, roarStart + 0.65);
        fireFilter.frequency.exponentialRampToValueAtTime(290, roarStart + 2.75);
        const fireGain = ctx.createGain();
        fireGain.gain.setValueAtTime(0.008, roarStart);
        fireGain.gain.linearRampToValueAtTime(0.3, roarStart + 0.4);
        fireGain.gain.exponentialRampToValueAtTime(0.003, roarStart + 2.85);
        fireNoise.connect(fireFilter);
        fireFilter.connect(fireGain);
        fireGain.connect(channel);
        fireNoise.start(roarStart);
        fireNoise.stop(roarStart + 2.9);

        // Ember crackle layer inside dragon breath
        const ember = ctx.createBufferSource();
        ember.buffer = createCrackleBuffer(ctx, 2.5, 0.025);
        const ebp = ctx.createBiquadFilter();
        ebp.type = 'bandpass';
        ebp.frequency.setValueAtTime(2800, roarStart + 0.2);
        const eg = ctx.createGain();
        eg.gain.setValueAtTime(0.001, roarStart + 0.2);
        eg.gain.linearRampToValueAtTime(0.14, roarStart + 0.65);
        eg.gain.exponentialRampToValueAtTime(0.001, roarStart + 2.65);
        ember.connect(ebp);
        ebp.connect(eg);
        eg.connect(channel);
        ember.start(roarStart + 0.2);
        ember.stop(roarStart + 2.7);

        // Deep subterranean dragon chest bellow
        const shaper = ctx.createWaveShaper();
        shaper.curve = getRoarDriveCurve();
        const subRoar = ctx.createOscillator();
        subRoar.type = 'sawtooth';
        subRoar.frequency.setValueAtTime(76, now + 0.45);
        subRoar.frequency.exponentialRampToValueAtTime(38, now + 2.45);
        const slp = ctx.createBiquadFilter();
        slp.type = 'lowpass';
        slp.frequency.setValueAtTime(210, now + 0.45);
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.008, now + 0.45);
        sg.gain.linearRampToValueAtTime(0.22, now + 0.72);
        sg.gain.exponentialRampToValueAtTime(0.002, now + 2.5);
        subRoar.connect(shaper);
        shaper.connect(slp);
        slp.connect(sg);
        sg.connect(channel);
        subRoar.start(now + 0.45);
        subRoar.stop(now + 2.55);
        break;
      }

      case 'extra_castle_svga': {
        // Moonlit Golden Castle: dreamy harp cascade + warm glowing pad + crisp sky fireworks
        triggerWarmPad(ctx, channel, now + 0.05, 261.63, 2.8, 0.05);
        triggerWarmPad(ctx, channel, now + 0.1, 392.0, 2.7, 0.045);
        [261.63, 329.63, 392.0, 523.25, 659.25].forEach((hz, i) => {
          triggerHarpPluck(ctx, channel, now + 0.08 + i * 0.09, hz, 0.068, 1.5);
        });
        triggerFireworkBurst(ctx, channel, now, 0.22, 1620);
        triggerFireworkBurst(ctx, channel, now, 1.05, 1920);
        triggerDiamondChime(ctx, channel, now + 0.85, 1567.98, 0.045, 1.4);
        break;
      }

      case 'castle_fireworks':
      case 'castle_svga':
      case 'cp_castle_svga':
      case 'fireworks_svga': {
        // Grand Imperial Castle & Fireworks: deep timpani + warm orchestral brass + aerial bursts
        if (scene === 'castle_svga' || scene === 'castle_fireworks' || scene === 'cp_castle_svga') {
          [0.04, 0.24].forEach((off, idx) => {
            const drum = ctx.createOscillator();
            drum.type = 'sine';
            drum.frequency.setValueAtTime(idx === 0 ? 104 : 92, now + off);
            drum.frequency.exponentialRampToValueAtTime(38, now + off + 0.34);
            const dg = ctx.createGain();
            dg.gain.setValueAtTime(0.24, now + off);
            dg.gain.exponentialRampToValueAtTime(0.002, now + off + 0.38);
            drum.connect(dg);
            dg.connect(channel);
            drum.start(now + off);
            drum.stop(now + off + 0.4);
          });
          triggerWarmPad(ctx, channel, now + 0.08, 261.63, 2.8, 0.052);
          triggerBrassNote(ctx, channel, now + 0.14, 261.63, 0.9, 0.068);
          triggerBrassNote(ctx, channel, now + 0.3, 392.0, 1.0, 0.078);
          triggerBrassNote(ctx, channel, now + 0.48, 523.25, 1.2, 0.082);
        }
        triggerFireworkBurst(ctx, channel, now, 0.1, 1650);
        triggerFireworkBurst(ctx, channel, now, 0.82, 1980);
        triggerFireworkBurst(ctx, channel, now, 1.62, 1540);
        break;
      }

      case 'whale_svga': {
        // Underwater acoustic ocean current + soft rising bubbles + hauntingly warm whale call + sea chimes
        const ocean = ctx.createBufferSource();
        ocean.buffer = createNoiseBuffer(ctx, 3.8);
        const olp = ctx.createBiquadFilter();
        olp.type = 'lowpass';
        olp.frequency.setValueAtTime(310, now);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.006, now);
        og.gain.linearRampToValueAtTime(0.17, now + 0.75);
        og.gain.exponentialRampToValueAtTime(0.002, now + 3.7);
        ocean.connect(olp);
        olp.connect(og);
        og.connect(channel);
        ocean.start(now);
        ocean.stop(now + 3.75);

        // Gentle water bubbles
        [0.18, 0.34, 0.48, 1.35, 1.52].forEach((bOff, idx) => {
          const bub = ctx.createOscillator();
          bub.type = 'sine';
          const startF = 340 + idx * 75;
          bub.frequency.setValueAtTime(startF, now + bOff);
          bub.frequency.exponentialRampToValueAtTime(startF * 1.9, now + bOff + 0.075);
          const bg = ctx.createGain();
          bg.gain.setValueAtTime(0.036, now + bOff);
          bg.gain.exponentialRampToValueAtTime(0.0005, now + bOff + 0.085);
          bub.connect(bg);
          bg.connect(channel);
          bub.start(now + bOff);
          bub.stop(now + bOff + 0.09);
        });

        // Expressive humpback whale call
        const whale = ctx.createOscillator();
        const whaleHarm = ctx.createOscillator();
        whale.type = 'sine';
        whaleHarm.type = 'sine';
        whale.frequency.setValueAtTime(160, now + 0.25);
        whale.frequency.linearRampToValueAtTime(248, now + 1.05);
        whale.frequency.exponentialRampToValueAtTime(124, now + 2.65);
        whaleHarm.frequency.setValueAtTime(320, now + 0.25);
        whaleHarm.frequency.linearRampToValueAtTime(496, now + 1.05);
        whaleHarm.frequency.exponentialRampToValueAtTime(248, now + 2.65);
        const wg = ctx.createGain();
        wg.gain.setValueAtTime(0.002, now + 0.25);
        wg.gain.linearRampToValueAtTime(0.11, now + 0.8);
        wg.gain.exponentialRampToValueAtTime(0.001, now + 2.7);
        whale.connect(wg);
        whaleHarm.connect(wg);
        wg.connect(channel);
        whale.start(now + 0.25);
        whaleHarm.start(now + 0.25);
        whale.stop(now + 2.75);
        whaleHarm.stop(now + 2.75);

        [783.99, 1046.5, 1318.51].forEach((hz, i) => {
          triggerDiamondChime(ctx, channel, now + 0.72 + i * 0.26, hz, 0.042, 1.5);
        });
        break;
      }

      case 'rocket_svga': {
        const stopRocket = playRocketLaunchSound(4.8);
        activeGiftStopFn = stopRocket;
        return stopRocket;
      }

      case 'kingset_svga':
      case 'warrior_chariot_svga': {
        // Grand Royal Palace Fanfare: timpani + warm brass horns + royal harp
        [0, 0.22].forEach((off, idx) => {
          const drum = ctx.createOscillator();
          drum.type = 'sine';
          drum.frequency.setValueAtTime(idx === 0 ? 110 : 94, now + off);
          drum.frequency.exponentialRampToValueAtTime(38, now + off + 0.36);
          const dg = ctx.createGain();
          dg.gain.setValueAtTime(0.26, now + off);
          dg.gain.exponentialRampToValueAtTime(0.002, now + off + 0.4);
          drum.connect(dg);
          dg.connect(channel);
          drum.start(now + off);
          drum.stop(now + off + 0.42);
        });

        triggerWarmPad(ctx, channel, now + 0.06, 261.63, 2.2, 0.05);
        [261.63, 329.63, 392.0, 523.25, 659.25].forEach((freq, i) => {
          triggerBrassNote(ctx, channel, now + 0.08 + i * 0.13, freq, 0.85, 0.075);
        });
        [1046.5, 1318.51, 1567.98].forEach((freq, i) => {
          triggerHarpPluck(ctx, channel, now + 0.72 + i * 0.08, freq, 0.06, 1.3);
        });
        break;
      }

      case 'wedding_dress_svga': {
        // Graceful bridal silk & emerald jewel shimmer + warm cathedral harp & soft pad
        triggerWarmPad(ctx, channel, now + 0.04, 261.63, 2.4, 0.046);
        triggerWarmPad(ctx, channel, now + 0.08, 392.0, 2.3, 0.042);
        [261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((hz, i) => {
          triggerHarpPluck(ctx, channel, now + i * 0.085, hz, 0.07, 1.55);
        });
        [1046.5, 1318.51, 1567.98].forEach((hz, i) => {
          triggerDiamondChime(ctx, channel, now + 0.52 + i * 0.14, hz, 0.048, 1.45);
        });
        break;
      }

      case 'dream_wedding_svga': {
        // Grand Wedding Celebration: romantic harp arpeggio + joyful cathedral wedding bells + sparkle
        triggerWarmPad(ctx, channel, now + 0.04, 261.63, 2.8, 0.052);
        triggerWarmPad(ctx, channel, now + 0.08, 329.63, 2.7, 0.045);
        [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
          triggerHarpPluck(ctx, channel, now + i * 0.085, hz, 0.075, 1.55);
        });
        // Iconic joyful church wedding chime intervals
        [
          { t: 0.55, hz: 783.99 },
          { t: 0.76, hz: 1046.5 },
          { t: 0.98, hz: 987.77 },
          { t: 1.22, hz: 1046.5 },
          { t: 1.48, hz: 1318.51 },
        ].forEach(({ t, hz }) => {
          triggerCrystalBell(ctx, channel, now + t, hz, 0.058, 1.45, 0.9);
        });
        break;
      }

      case 'angel_svga':
      case 'angel_wings_svga':
      case 'twin_dragon_alpha': {
        // Serene winged breeze + ethereal angel pad + luminous harp
        const breeze = ctx.createBufferSource();
        breeze.buffer = createNoiseBuffer(ctx, 2.5);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(420, now);
        bp.frequency.linearRampToValueAtTime(1180, now + 1.1);
        bp.frequency.linearRampToValueAtTime(340, now + 2.4);
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.004, now);
        bg.gain.linearRampToValueAtTime(0.11, now + 0.65);
        bg.gain.exponentialRampToValueAtTime(0.002, now + 2.45);
        breeze.connect(bp);
        bp.connect(bg);
        bg.connect(channel);
        breeze.start(now);
        breeze.stop(now + 2.5);

        triggerWarmPad(ctx, channel, now + 0.08, 392.0, 2.3, 0.048);
        triggerWarmPad(ctx, channel, now + 0.14, 523.25, 2.2, 0.044);
        [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((freq, idx) => {
          triggerCrystalBell(ctx, channel, now + 0.1 + idx * 0.11, freq, 0.054, 1.55, 0.72);
        });
        break;
      }

      case 'astronaut_svga': {
        // Zero-gravity Cosmic Space Lovers: deep luminous space pad + starry radio shimmer + celestial chimes
        triggerWarmPad(ctx, channel, now + 0.05, 196.0, 3.2, 0.058);
        triggerWarmPad(ctx, channel, now + 0.12, 293.66, 3.0, 0.046);
        triggerWarmPad(ctx, channel, now + 0.22, 440.0, 2.8, 0.038);

        // Soft zero-gravity starlight sweep
        const cosmos = ctx.createBufferSource();
        cosmos.buffer = createNoiseBuffer(ctx, 2.8);
        const cbp = ctx.createBiquadFilter();
        cbp.type = 'bandpass';
        cbp.Q.value = 2.0;
        cbp.frequency.setValueAtTime(280, now);
        cbp.frequency.exponentialRampToValueAtTime(1400, now + 1.3);
        cbp.frequency.exponentialRampToValueAtTime(340, now + 2.7);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.003, now);
        cg.gain.linearRampToValueAtTime(0.095, now + 0.75);
        cg.gain.exponentialRampToValueAtTime(0.002, now + 2.75);
        cosmos.connect(cbp);
        cbp.connect(cg);
        cg.connect(channel);
        cosmos.start(now);
        cosmos.stop(now + 2.8);

        [587.33, 880.0, 1174.66, 1479.98, 1760.0].forEach((freq, idx) => {
          triggerDiamondChime(ctx, channel, now + 0.2 + idx * 0.18, freq, 0.046, 1.65);
        });
        break;
      }

      case 'teddy_heart_svga': {
        // Cozy soft plush hug thump + gentle sweet kalimba/music-box heart melody
        const hug = ctx.createOscillator();
        hug.type = 'sine';
        hug.frequency.setValueAtTime(118, now + 0.04);
        hug.frequency.exponentialRampToValueAtTime(46, now + 0.18);
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0.14, now + 0.04);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        hug.connect(hg);
        hg.connect(channel);
        hug.start(now + 0.04);
        hug.stop(now + 0.22);

        [523.25, 659.25, 783.99, 659.25, 1046.5].forEach((hz, i) => {
          triggerMarimbaNote(ctx, channel, now + 0.08 + i * 0.12, hz, 0.075, 0.7);
        });
        triggerCrystalBell(ctx, channel, now + 0.7, 1318.51, 0.045, 1.15, 0.8);
        break;
      }

      case 'magic_book_svga': {
        // Authentic crisp parchment page turns + enchanted spell opening chime
        const pageBuf = createWhiteNoiseBuffer(ctx, 0.1);
        [0.06, 0.18, 0.31, 0.44].forEach((off, idx) => {
          const page = ctx.createBufferSource();
          page.buffer = pageBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1500 + idx * 260, now + off);
          bp.Q.value = 1.9;
          const pg = ctx.createGain();
          pg.gain.setValueAtTime(0.002, now + off);
          pg.gain.linearRampToValueAtTime(0.12, now + off + 0.02);
          pg.gain.exponentialRampToValueAtTime(0.001, now + off + 0.095);
          page.connect(bp);
          bp.connect(pg);
          pg.connect(channel);
          page.start(now + off);
          page.stop(now + off + 0.1);
        });

        triggerWarmPad(ctx, channel, now + 0.42, 293.66, 2.0, 0.044);
        [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((hz, i) => {
          triggerDiamondChime(ctx, channel, now + 0.46 + i * 0.095, hz, 0.05, 1.3);
        });
        break;
      }

      case 'cash_gun_svga': {
        // Hot Pink Cash Money Gun: soft motorized roller spin + rapid flying dollar bill snaps + "cha-ching" chimes
        const motor = ctx.createOscillator();
        motor.type = 'triangle';
        motor.frequency.setValueAtTime(118, now + 0.06);
        motor.frequency.exponentialRampToValueAtTime(192, now + 0.42);
        motor.frequency.setValueAtTime(188, now + 3.4);
        motor.frequency.exponentialRampToValueAtTime(92, now + 4.3);
        const mlp = ctx.createBiquadFilter();
        mlp.type = 'lowpass';
        mlp.frequency.setValueAtTime(380, now + 0.06);
        const mg = ctx.createGain();
        mg.gain.setValueAtTime(0.002, now + 0.06);
        mg.gain.linearRampToValueAtTime(0.068, now + 0.25);
        mg.gain.setValueAtTime(0.055, now + 3.3);
        mg.gain.exponentialRampToValueAtTime(0.001, now + 4.35);
        motor.connect(mlp);
        mlp.connect(mg);
        mg.connect(channel);
        motor.start(now + 0.06);
        motor.stop(now + 4.4);

        const billBuf = createWhiteNoiseBuffer(ctx, 0.075);
        for (let i = 0; i < 20; i++) {
          const off = 0.14 + i * 0.175 + (i % 2) * 0.015;
          const snap = ctx.createBufferSource();
          snap.buffer = billBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1750 + (i % 5) * 240, now + off);
          bp.Q.value = 1.85;
          const sg = ctx.createGain();
          sg.gain.setValueAtTime(0.002, now + off);
          sg.gain.linearRampToValueAtTime(0.11, now + off + 0.014);
          sg.gain.exponentialRampToValueAtTime(0.001, now + off + 0.07);
          snap.connect(bp);
          bp.connect(sg);
          sg.connect(channel);
          snap.start(now + off);
          snap.stop(now + off + 0.075);
        }

        // Iconic bright "Cha-Ching!" cash register bell accents & celebratory sparkle
        [0.32, 1.95, 3.6].forEach((tOff) => {
          triggerDiamondChime(ctx, channel, now + tOff, 1567.98, 0.056, 1.05);
          triggerDiamondChime(ctx, channel, now + tOff + 0.09, 2093.0, 0.062, 1.35);
        });
        [783.99, 1046.5, 1318.51, 1567.98].forEach((hz, idx) => {
          triggerCrystalBell(ctx, channel, now + 0.55 + idx * 0.24, hz, 0.04, 1.15, 0.85);
        });
        break;
      }

      case 'diamond_ring_svga':
      case 'pearl_necklace_svga':
      case 'cp_perfume_svga':
      case 'twin_hearts_cp_svga': {
        // Real crystal diamond brilliance / cascading mother-of-pearl taps + velvet harp
        triggerWarmPad(ctx, channel, now + 0.04, 261.63, 2.1, 0.042);
        triggerHarpPluck(ctx, channel, now + 0.04, 523.25, 0.072, 1.45);
        triggerHarpPluck(ctx, channel, now + 0.14, 659.25, 0.068, 1.45);
        if (scene === 'pearl_necklace_svga') {
          [987.77, 1174.66, 1318.51, 1567.98, 1975.53].forEach((freq, i) => {
            triggerDiamondChime(ctx, channel, now + 0.12 + i * 0.095, freq, 0.048, 1.25);
          });
        } else {
          [1046.5, 1318.51, 1567.98, 2093.0, 2637.02].forEach((freq, i) => {
            triggerDiamondChime(ctx, channel, now + 0.1 + i * 0.105, freq, 0.055, 1.35);
          });
        }
        break;
      }

      case 'cupid_arrow_svga': {
        // Real wooden bowstring release twang + rapid feathered arrow zip + sparkling heart bloom
        const twang = ctx.createOscillator();
        twang.type = 'triangle';
        twang.frequency.setValueAtTime(175, now + 0.05);
        twang.frequency.exponentialRampToValueAtTime(98, now + 0.25);
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(0.18, now + 0.05);
        tg.gain.exponentialRampToValueAtTime(0.002, now + 0.27);
        twang.connect(tg);
        tg.connect(channel);
        twang.start(now + 0.05);
        twang.stop(now + 0.29);

        const zip = ctx.createBufferSource();
        zip.buffer = createWhiteNoiseBuffer(ctx, 0.34);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 3.0;
        bp.frequency.setValueAtTime(2400, now + 0.12);
        bp.frequency.exponentialRampToValueAtTime(720, now + 0.42);
        const zg = ctx.createGain();
        zg.gain.setValueAtTime(0.004, now + 0.12);
        zg.gain.linearRampToValueAtTime(0.14, now + 0.19);
        zg.gain.exponentialRampToValueAtTime(0.002, now + 0.44);
        zip.connect(bp);
        bp.connect(zg);
        zg.connect(channel);
        zip.start(now + 0.12);
        zip.stop(now + 0.45);

        triggerHarpPluck(ctx, channel, now + 0.4, 587.33, 0.072, 1.35);
        [880.0, 1174.66, 1760.0].forEach((hz, i) => {
          triggerDiamondChime(ctx, channel, now + 0.44 + i * 0.09, hz, 0.05, 1.2);
        });
        break;
      }

      case 'kiss_svga': {
        // Realistic short gentle air-kiss pop + warm velvety love sparkle (zero laser chirp!)
        const popT = now + 0.1;
        const kissOsc = ctx.createOscillator();
        kissOsc.type = 'sine';
        kissOsc.frequency.setValueAtTime(290, popT);
        kissOsc.frequency.exponentialRampToValueAtTime(640, popT + 0.028);
        kissOsc.frequency.exponentialRampToValueAtTime(240, popT + 0.065);
        const kg = ctx.createGain();
        kg.gain.setValueAtTime(0.002, popT);
        kg.gain.linearRampToValueAtTime(0.16, popT + 0.015);
        kg.gain.exponentialRampToValueAtTime(0.001, popT + 0.072);
        kissOsc.connect(kg);
        kg.connect(channel);
        kissOsc.start(popT);
        kissOsc.stop(popT + 0.085);

        // Soft air puff
        const puff = ctx.createBufferSource();
        puff.buffer = createWhiteNoiseBuffer(ctx, 0.055);
        const sbp = ctx.createBiquadFilter();
        sbp.type = 'bandpass';
        sbp.frequency.setValueAtTime(1850, popT);
        sbp.Q.value = 2.6;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.095, popT);
        sg.gain.exponentialRampToValueAtTime(0.001, popT + 0.05);
        puff.connect(sbp);
        sbp.connect(sg);
        sg.connect(channel);
        puff.start(popT);
        puff.stop(popT + 0.055);

        // Warm romantic sparkle chord
        triggerHarpPluck(ctx, channel, now + 0.22, 523.25, 0.062, 1.15);
        [783.99, 1046.5, 1318.51].forEach((hz, i) => {
          triggerDiamondChime(ctx, channel, now + 0.26 + i * 0.1, hz, 0.045, 1.05);
        });
        break;
      }

      case 'rose_svga':
      case 'romance_petals':
      case 'velvet_rose_svga':
      case 'rose_bouquet_svga': {
        // Silky falling petals breeze + custom sound signature for diamond_heart_cp / cp_ruby_ring / roses
        const breeze = ctx.createBufferSource();
        breeze.buffer = createNoiseBuffer(ctx, 2.2);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.7;
        bp.frequency.setValueAtTime(480, now);
        bp.frequency.linearRampToValueAtTime(920, now + 0.85);
        bp.frequency.linearRampToValueAtTime(380, now + 2.0);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.004, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.5);
        g.gain.exponentialRampToValueAtTime(0.002, now + 2.1);
        breeze.connect(bp);
        bp.connect(g);
        g.connect(channel);
        breeze.start(now);
        breeze.stop(now + 2.15);

        if (giftId === 'diamond_heart_cp') {
          // Warm tender double heartbeat + sparkling diamond heart chime
          [0.06, 0.26].forEach((off, idx) => {
            const hb = ctx.createOscillator();
            hb.type = 'sine';
            hb.frequency.setValueAtTime(idx === 0 ? 78 : 66, now + off);
            hb.frequency.exponentialRampToValueAtTime(38, now + off + 0.14);
            const hbg = ctx.createGain();
            hbg.gain.setValueAtTime(idx === 0 ? 0.18 : 0.13, now + off);
            hbg.gain.exponentialRampToValueAtTime(0.001, now + off + 0.16);
            hb.connect(hbg);
            hbg.connect(channel);
            hb.start(now + off);
            hb.stop(now + off + 0.18);
          });
          [659.25, 880.0, 1174.66, 1567.98].forEach((hz, i) => {
            triggerDiamondChime(ctx, channel, now + 0.34 + i * 0.11, hz, 0.048, 1.3);
          });
        } else if (giftId === 'cp_ruby_ring') {
          // Luminous ruby jewel shimmer + warm romantic harp chord
          triggerWarmPad(ctx, channel, now + 0.06, 293.66, 2.0, 0.046);
          [440.0, 554.37, 659.25, 880.0].forEach((hz, idx) => {
            triggerHarpPluck(ctx, channel, now + 0.08 + idx * 0.1, hz, 0.066, 1.35);
          });
          [1108.73, 1318.51, 1760.0].forEach((hz, i) => {
            triggerDiamondChime(ctx, channel, now + 0.42 + i * 0.11, hz, 0.046, 1.3);
          });
        } else {
          // Velvet Rose / Rose Petals: romantic concert harp glissando
          triggerWarmPad(ctx, channel, now + 0.06, 220.0, 2.0, 0.042);
          [440.0, 554.37, 659.25, 880.0, 1108.73].forEach((freq, idx) => {
            triggerHarpPluck(ctx, channel, now + 0.08 + idx * 0.11, freq, 0.068, 1.4);
          });
        }
        break;
      }
    }

    return () => {
      try {
        const stopAt = ctx.currentTime;
        channel.gain.cancelScheduledValues(stopAt);
        channel.gain.setValueAtTime(channel.gain.value, stopAt);
        channel.gain.exponentialRampToValueAtTime(0.0005, stopAt + 0.18);
      } catch {
        // Ignore cleanup errors
      }
    };
  });
}

/**
 * Plays authentic clinking metallic gold-coin sounds ONLY when a strong Lucky multiplier
 * hits (10x, 50x, 100x, 500x).
 */
export function playLuckyCoinReturnSound(multiplier: number): void {
  if (!multiplier || multiplier < 10 || !isSoundEffectsEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const clickLen = Math.max(1, Math.floor(ctx.sampleRate * 0.014));
    const clickBuf = ctx.createBuffer(1, clickLen, ctx.sampleRate);
    const clickData = clickBuf.getChannelData(0);
    for (let i = 0; i < clickLen; i++) {
      clickData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (clickLen * 0.28));
    }

    const triggerRealCoinClink = (offset: number, baseHz: number, vol: number, ringDecaySec: number) => {
      const startAt = now + offset;

      const clickSrc = ctx.createBufferSource();
      clickSrc.buffer = clickBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(baseHz * 1.45, startAt);
      bp.Q.value = 3.2;
      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(vol * 1.35, startAt);
      clickGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.015);
      clickSrc.connect(bp);
      bp.connect(clickGain);
      connectOut(ctx, clickGain, 0.25);
      clickSrc.start(startAt);
      clickSrc.stop(startAt + 0.016);

      const partials: Array<[number, number, number]> = [
        [1.0, vol * 0.85, ringDecaySec],
        [2.17, vol * 0.55, ringDecaySec * 0.7],
        [3.46, vol * 0.3, ringDecaySec * 0.45],
      ];
      partials.forEach(([ratio, pVol, decay]) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseHz * ratio, startAt);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0008, startAt);
        g.gain.linearRampToValueAtTime(pVol, startAt + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0005, startAt + decay);
        osc.connect(g);
        connectOut(ctx, g, 0.35);
        osc.start(startAt);
        osc.stop(startAt + decay + 0.01);
      });
    };

    if (multiplier >= 50) {
      const count = multiplier >= 100 ? 26 : 18;
      let cursor = 0;
      for (let i = 0; i < count; i++) {
        const progress = i / count;
        const step = 0.022 + progress * 0.032 + Math.random() * 0.014;
        const pitch = 2550 + ((i * 387) % 1450) + (Math.random() - 0.5) * 180;
        const vol = 0.08 + (1 - progress * 0.4) * 0.04;
        triggerRealCoinClink(cursor, pitch, vol, 0.14 + Math.random() * 0.06);
        cursor += step;
      }
    } else {
      let cursor = 0;
      for (let i = 0; i < 9; i++) {
        const step = 0.026 + (i / 9) * 0.024 + Math.random() * 0.012;
        const pitch = 2700 + ((i * 419) % 1200) + (Math.random() - 0.5) * 150;
        triggerRealCoinClink(cursor, pitch, 0.095, 0.12 + Math.random() * 0.05);
        cursor += step;
      }
    }
  } catch (_) {}
}

export function playRoomEntranceSound(
  theme: 'phantom' | 'pegasus' | 'falcon' | 'thunder' | 'carpet' | 'arch'
): void {
  if (!isSoundEffectsEnabled()) return;
  try {
    switch (theme) {
      case 'phantom': {
        playGiftSceneSound('rolls_royce_svga');
        break;
      }
      case 'pegasus': {
        playGiftSceneSound('angel_svga');
        break;
      }
      case 'falcon': {
        playGiftSceneSound('falcon_cry');
        break;
      }
      case 'thunder': {
        playGiftSceneSound('thunder_truck');
        break;
      }
      case 'carpet': {
        runWithAudioCtx((ctx, now) => {
          const channel = createSceneChannel(ctx, now, 0.6);
          [440, 466.16, 554.37, 587.33, 659.25, 880].forEach((freq, i) => {
            triggerHarpPluck(ctx, channel, now + i * 0.095, freq, 0.075, 0.95);
          });
        });
        break;
      }
      case 'arch': {
        playGiftSceneSound('kingset_svga');
        break;
      }
    }
  } catch (_) {}
}

/**
 * Plays a calm, balanced rocket launch ascent sound synchronized to the exact flight
 * duration (e.g. 5.33s - 6.0s), without any harsh roar or explosion bang.
 */
export function playRocketLaunchSound(durationSec = 5.33): () => void {
  if (!isSoundEffectsEnabled()) return () => {};
  return runWithAudioCtx((ctx, now) => {
    const dur = Math.min(7.5, Math.max(2.8, durationSec));
    const channel = createSceneChannel(ctx, now, 0.38);

    // 1. Smooth ascending rocket exhaust air-stream whoosh spanning the entire launch
    const thrust = ctx.createBufferSource();
    thrust.buffer = createNoiseBuffer(ctx, dur + 0.15);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.85;
    bp.frequency.setValueAtTime(185, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + dur * 0.22);
    bp.frequency.exponentialRampToValueAtTime(980, now + dur * 0.56);
    bp.frequency.exponentialRampToValueAtTime(240, now + dur * 0.96);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.002, now);
    g.gain.linearRampToValueAtTime(0.145, now + Math.min(0.65, dur * 0.14));
    g.gain.setValueAtTime(0.14, now + dur * 0.58);
    g.gain.exponentialRampToValueAtTime(0.002, now + dur * 0.97);

    thrust.connect(bp);
    bp.connect(g);
    g.connect(channel);
    thrust.start(now);
    thrust.stop(now + dur + 0.05);

    // 2. Soft low-passed warm turbine hum underneath
    const hum = ctx.createOscillator();
    hum.type = 'triangle';
    hum.frequency.setValueAtTime(62, now);
    hum.frequency.exponentialRampToValueAtTime(106, now + dur * 0.48);
    hum.frequency.exponentialRampToValueAtTime(48, now + dur * 0.96);

    const humLp = ctx.createBiquadFilter();
    humLp.type = 'lowpass';
    humLp.frequency.setValueAtTime(185, now);

    const humG = ctx.createGain();
    humG.gain.setValueAtTime(0.002, now);
    humG.gain.linearRampToValueAtTime(0.06, now + dur * 0.16);
    humG.gain.setValueAtTime(0.052, now + dur * 0.55);
    humG.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.96);

    hum.connect(humLp);
    humLp.connect(humG);
    humG.connect(channel);
    hum.start(now);
    hum.stop(now + dur + 0.05);

    // 3. Delicate ascending sky chime progression synchronized across flight
    const chimeNotes = [
      { ratio: 0.04, hz: 523.25 },
      { ratio: 0.22, hz: 659.25 },
      { ratio: 0.44, hz: 783.99 },
      { ratio: 0.68, hz: 1046.5 },
    ];
    chimeNotes.forEach(({ ratio, hz }) => {
      triggerCrystalBell(ctx, channel, now + dur * ratio, hz, 0.026, 1.15, 0.65);
    });

    return () => {
      try {
        const stopAt = ctx.currentTime;
        channel.gain.cancelScheduledValues(stopAt);
        channel.gain.setValueAtTime(channel.gain.value, stopAt);
        channel.gain.exponentialRampToValueAtTime(0.001, stopAt + 0.22);
      } catch {}
    };
  });
}

export function playAudioEffectUrl(
  url?: string,
  fallbackScene?: ShowcaseSceneType
): () => void {
  if (!isSoundEffectsEnabled()) {
    return () => {};
  }
  if (!url) {
    if (fallbackScene) return playGiftSceneSound(fallbackScene);
    return () => {};
  }

  let stopped = false;
  let audio: HTMLAudioElement | null = null;
  let fallbackStop: (() => void) | null = null;
  try {
    audio = new Audio(url);
    audio.volume = 0.88;
    audio.preload = 'auto';
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (!stopped && fallbackScene) {
          fallbackStop = playGiftSceneSound(fallbackScene);
        }
      });
    }
  } catch {
    if (fallbackScene) fallbackStop = playGiftSceneSound(fallbackScene);
  }

  return () => {
    stopped = true;
    if (fallbackStop) {
      try {
        fallbackStop();
      } catch {}
      fallbackStop = null;
    }
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (_) {}
      audio = null;
    }
  };
}
