// Procedural Web Audio Arcade Sound Engine for 3D Fishing Game

let synthContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
const lastSoundTimestamps: Record<string, number> = {};
let noiseBufferCache: AudioBuffer | null = null;
let isFishingAudioActive = false;

export function setFishingAudioActive(active: boolean) {
  isFishingAudioActive = active;
  if (!active) {
    stopFishingAudio();
  }
}

export function stopFishingAudio() {
  try {
    if (masterGain && synthContext) {
      try {
        masterGain.gain.cancelScheduledValues(synthContext.currentTime);
        masterGain.gain.setValueAtTime(0, synthContext.currentTime);
      } catch {
        // Ignore scheduled audio cancellation errors
      }
      try {
        masterGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    if (synthContext) {
      const ctxToClose = synthContext;
      synthContext = null;
      masterGain = null;
      noiseBufferCache = null;
      if (ctxToClose.state !== 'closed') {
        ctxToClose.close().catch(() => {});
      }
    } else {
      masterGain = null;
      noiseBufferCache = null;
    }
  } catch {
    synthContext = null;
    masterGain = null;
    noiseBufferCache = null;
  }
}

function getAudioContext(): AudioContext | null {
  if (!isFishingAudioActive) return null;
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!synthContext || synthContext.state === 'closed') {
      synthContext = new AudioContextClass();
      masterGain = synthContext.createGain();
      masterGain.gain.setValueAtTime(0.34, synthContext.currentTime);
      masterGain.connect(synthContext.destination);
      noiseBufferCache = null;
    }
    if (synthContext.state === 'suspended') {
      synthContext.resume().catch(() => {});
    }
    return synthContext;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

export type FishingSoundType =
  | 'click'
  | 'weapon_upgrade'
  | 'weapon_downgrade'
  | 'lock_on'
  | 'freeze'
  | 'bounce'
  | 'error'
  | 'laser_light'
  | 'laser_medium'
  | 'laser_heavy'
  | 'hit'
  | 'lightning'
  | 'coin_reward'
  | 'big_win'
  | 'boss_arrived'
  | 'boss_defeated'
  | 'fish_tide';

export function playFishingSound(type: FishingSoundType, enabled: boolean) {
  if (!enabled || !isFishingAudioActive) return;
  try {
    const ctx = getAudioContext();
    if (!ctx || !isFishingAudioActive) return;
    const now = ctx.currentTime;
    const dest = masterGain || ctx.destination;

    const lastTime = lastSoundTimestamps[type] || 0;
    if (type === 'bounce' && now - lastTime < 0.06) return;
    if (type === 'hit' && now - lastTime < 0.04) return;
    lastSoundTimestamps[type] = now;

    if (type === 'click') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(720, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    } else if (type === 'weapon_upgrade') {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.045;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.13);
      });
      return;
    } else if (type === 'weapon_downgrade') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.12);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    } else if (type === 'lock_on') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    } else if (type === 'freeze') {
      [1760, 2349, 3136, 3951].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.045;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.94, t + 0.25);
        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } else if (type === 'fish_tide') {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(400, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + 0.45);
      filter.frequency.exponentialRampToValueAtTime(300, now + 0.9);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.11, now + 0.35);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      noise.start(now);
      noise.stop(now + 1.0);
    } else if (type === 'bounce') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1760, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.04);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'error') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(150, now + 0.14);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.16);
      return;
    } else if (type === 'laser_light' || type === 'laser_medium' || type === 'laser_heavy') {
      const startFreq = type === 'laser_heavy' ? 680 : type === 'laser_medium' ? 860 : 1040;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.085);
      gain.gain.setValueAtTime(type === 'laser_heavy' ? 0.08 : 0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.095);
      return;
    } else if (type === 'hit') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.045);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.055);
      return;
    } else if (type === 'lightning') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.setValueAtTime(680, now + 0.06);
      osc.frequency.setValueAtTime(180, now + 0.14);
      osc.frequency.setValueAtTime(920, now + 0.22);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.36);
    } else if (type === 'coin_reward') {
      [1318.5, 1760].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.05;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.15);
      });
      return;
    } else if (type === 'big_win' || type === 'boss_defeated') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.075;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.26);
      });
      return;
    } else if (type === 'boss_arrived') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.linearRampToValueAtTime(95, now + 0.4);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.46);
      return;
    }
  } catch {
    // Ignore audio context limitations
  }
}
