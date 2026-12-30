// Web Audio API synthesized soundboard effects & private call ringtone (zero large binary assets)

let sharedFxCtx: AudioContext | null = null;

function getFxCtx(): AudioContext | null {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedFxCtx || sharedFxCtx.state === 'closed') {
      sharedFxCtx = new Ctx();
    }
    if (sharedFxCtx.state === 'suspended') {
      sharedFxCtx.resume().catch(() => {});
    }
    return sharedFxCtx;
  } catch {
    return null;
  }
}

export type SoundboardEffectId =
  | 'clap'
  | 'laugh'
  | 'welcome'
  | 'drum'
  | 'bell'
  | 'cheer';

export const SOUNDBOARD_ITEMS: Array<{
  id: SoundboardEffectId;
  label: string;
  sub: string;
  color: string;
}> = [
  { id: 'clap', label: 'تصفيق حار', sub: 'تشجيع للمتحدث', color: 'from-amber-400 to-orange-500' },
  { id: 'welcome', label: 'ترحيب ملكي', sub: 'تحية دخول للضيف', color: 'from-violet-500 to-purple-700' },
  { id: 'drum', label: 'قرع الطبول', sub: 'حماس وتشويق', color: 'from-rose-500 to-pink-600' },
  { id: 'bell', label: 'جرس القصر', sub: 'تنبيه لطيف', color: 'from-yellow-400 to-amber-600' },
  { id: 'cheer', label: 'هتاف النصر', sub: 'احتفال بالفوز', color: 'from-emerald-400 to-teal-600' },
  { id: 'laugh', label: 'ضحكة خفيفة', sub: 'تفاعل مرح', color: 'from-sky-400 to-indigo-600' },
];

export type VoiceEffectPreset = 'normal' | 'studio' | 'echo' | 'warm';

export const VOICE_PRESET_ITEMS: Array<{
  id: VoiceEffectPreset;
  label: string;
  desc: string;
}> = [
  { id: 'normal', label: 'طبيعي', desc: 'صوت نقي بدون فلاتر' },
  { id: 'studio', label: 'استوديو', desc: 'وضوح احترافي وموازن صوت' },
  { id: 'echo', label: 'صدى القصر', desc: 'صدى خفيف لحفلات الغناء' },
  { id: 'warm', label: 'دافئ عميق', desc: 'تعميق نبرة الصوت للبودكاست' },
];

export function playRoomSoundboardEffect(id: string) {
  try {
    if (localStorage.getItem('sound_effects_enabled') === 'false') return;
  } catch {}
  const ctx = getFxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (
    freq: number,
    startOffset: number,
    dur: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    endFreq?: number
  ) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + dur);
    }
    g.gain.setValueAtTime(0.001, now + startOffset);
    g.gain.linearRampToValueAtTime(gainPeak, now + startOffset + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + dur + 0.03);
  };

  const noiseBurst = (startOffset: number, dur: number, filterFreq = 1800, gainPeak = 0.12) => {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainPeak, now + startOffset);
    g.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now + startOffset);
  };

  switch (id) {
    case 'clap':
      [0, 0.11, 0.22, 0.34, 0.46, 0.58].forEach((offset, idx) => {
        noiseBurst(offset, 0.12, 1600 + (idx % 2) * 500, 0.15);
      });
      break;
    case 'welcome':
      tone(523.25, 0, 0.18, 'triangle', 0.13);
      tone(659.25, 0.12, 0.18, 'triangle', 0.14);
      tone(783.99, 0.24, 0.22, 'triangle', 0.15);
      tone(1046.5, 0.38, 0.35, 'sine', 0.16);
      break;
    case 'drum':
      [0, 0.18, 0.36, 0.52].forEach((offset) => {
        tone(140, offset, 0.16, 'sine', 0.24, 52);
      });
      break;
    case 'bell':
      tone(880, 0, 0.45, 'sine', 0.15);
      tone(1318.5, 0.03, 0.55, 'sine', 0.11);
      break;
    case 'cheer':
      tone(440, 0, 0.14, 'sawtooth', 0.07);
      tone(554.37, 0.1, 0.14, 'triangle', 0.12);
      tone(659.25, 0.2, 0.18, 'triangle', 0.13);
      tone(880, 0.32, 0.4, 'sine', 0.15);
      break;
    case 'laugh':
      [0, 0.13, 0.26, 0.39].forEach((offset, i) => {
        tone(420 - i * 25, offset, 0.11, 'sine', 0.12, 310);
      });
      break;
    default:
      tone(660, 0, 0.2, 'sine', 0.1);
  }
}

export function startRingtoneLoop(): () => void {
  let stopped = false;
  const playPair = () => {
    if (stopped) return;
    const ctx = getFxCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.28].forEach((off) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now + off);
      osc.frequency.setValueAtTime(880, now + off + 0.1);
      g.gain.setValueAtTime(0.001, now + off);
      g.gain.linearRampToValueAtTime(0.11, now + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + off);
      osc.stop(now + off + 0.24);
    });
  };
  playPair();
  const interval = window.setInterval(playPair, 2100);
  return () => {
    stopped = true;
    window.clearInterval(interval);
  };
}
