export type SkyThroneFanfareKind =
  | 'normal'
  | 'big'
  | 'mega'
  | 'super'
  | 'fs_intro'
  | 'fs_summary';

/**
 * Flagship Olympus-grade procedural Web Audio engine for «عرش السماء».
 * Signal chain: Voices -> Soft Analog Tape Saturator (WaveShaper)
 *             -> Master Bus + Grand Marble Temple Reverb (Stereo Convolver)
 *             -> Punchy DynamicsCompressor -> Destination.
 * Zero external audio files — instant load, silky mobile performance.
 */
export class SkyThroneAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private warmBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientActive = false;
  public enabled = true;

  private createSoftClipCurve(amount = 2.4): Float32Array<ArrayBuffer> {
    const samples = 2048;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
    }
    return curve;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();

        // Analog warmth soft-saturator gives thin synths real casino-cabinet weight & punch
        const saturator = ctx.createWaveShaper();
        saturator.curve = this.createSoftClipCurve(1.85);
        saturator.oversample = '2x';

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-16, ctx.currentTime);
        comp.knee.setValueAtTime(14, ctx.currentTime);
        comp.ratio.setValueAtTime(6, ctx.currentTime);
        comp.attack.setValueAtTime(0.003, ctx.currentTime);
        comp.release.setValueAtTime(0.18, ctx.currentTime);

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.95, ctx.currentTime);

        // Low-shelf chest punch boost for rich marble slams & thunder
        const lowShelf = ctx.createBiquadFilter();
        lowShelf.type = 'lowshelf';
        lowShelf.frequency.setValueAtTime(140, ctx.currentTime);
        lowShelf.gain.setValueAtTime(4.2, ctx.currentTime);

        const highShelf = ctx.createBiquadFilter();
        highShelf.type = 'highshelf';
        highShelf.frequency.setValueAtTime(4200, ctx.currentTime);
        highShelf.gain.setValueAtTime(2.6, ctx.currentTime);

        // Grand stereo marble sky-temple reverb (~1.65s rich shimmering tail)
        const reverb = ctx.createConvolver();
        reverb.buffer = this.createTempleImpulse(ctx, 1.65, 2.55);

        const reverbFilter = ctx.createBiquadFilter();
        reverbFilter.type = 'lowpass';
        reverbFilter.frequency.setValueAtTime(4600, ctx.currentTime);

        const reverbReturn = ctx.createGain();
        reverbReturn.gain.setValueAtTime(0.38, ctx.currentTime);

        const warmBus = ctx.createGain();
        warmBus.gain.setValueAtTime(1.0, ctx.currentTime);

        // Dry path
        warmBus.connect(saturator);
        saturator.connect(lowShelf);
        lowShelf.connect(highShelf);
        highShelf.connect(master);

        // Wet temple reverb path
        reverb.connect(reverbFilter);
        reverbFilter.connect(reverbReturn);
        reverbReturn.connect(master);

        master.connect(comp);
        comp.connect(ctx.destination);

        this.ctx = ctx;
        this.warmBus = warmBus;
        this.masterGain = master;
        this.reverbNode = reverb;
        this.noiseBuffer = this.createWhiteNoiseBuffer(ctx, 1.6);

        if (this.ambientActive) {
          this.startAmbienceInternal(ctx);
        }
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createTempleImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Pre-delay + subtle early-reflection taps for huge cavernous marble temple feel
        const env = (t < 0.012 ? t / 0.012 : 1) * Math.pow(1 - t, decay);
        const earlyTap =
          i === Math.floor(ctx.sampleRate * (ch === 0 ? 0.022 : 0.031)) ||
          i === Math.floor(ctx.sampleRate * (ch === 0 ? 0.048 : 0.059))
            ? 1.55
            : 1;
        data[i] = (Math.random() * 2 - 1) * env * earlyTap;
      }
    }
    return impulse;
  }

  private connectOutput(node: AudioNode, ctx: AudioContext, wetAmount = 0): void {
    const dest = this.warmBus || this.masterGain || ctx.destination;
    node.connect(dest);
    if (wetAmount > 0 && this.reverbNode) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(wetAmount, ctx.currentTime);
      node.connect(send);
      send.connect(this.reverbNode);
    }
  }

  /** Rich stereo-like detuned unison oscillator voice */
  private playBellTone(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    volume: number,
    wet = 0.52
  ): void {
    const partials: Array<{ ratio: number; amp: number; durScale: number; type: OscillatorType; detune?: number }> = [
      { ratio: 1, amp: 0.9, durScale: 1.0, type: 'triangle', detune: -5 },
      { ratio: 1, amp: 0.9, durScale: 1.0, type: 'sine', detune: 5 },
      { ratio: 2.0, amp: 0.44, durScale: 0.72, type: 'sine', detune: 3 },
      { ratio: 3.01, amp: 0.22, durScale: 0.48, type: 'triangle', detune: -4 },
      { ratio: 4.02, amp: 0.11, durScale: 0.3, type: 'sine' },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const end = startTime + Math.max(0.06, duration * p.durScale);
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.ratio, startTime);
      if (p.detune) osc.detune.setValueAtTime(p.detune, startTime);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume * p.amp * 0.55, startTime + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, end);
      osc.connect(gain);
      this.connectOutput(gain, ctx, wet);
      osc.start(startTime);
      osc.stop(end + 0.04);
    }
  }

  /** Soft choir-like mythic pad swell during Free Spins mode */
  private startAmbienceInternal(ctx: AudioContext): void {
    this.stopAmbienceInternal();
    const ambGain = ctx.createGain();
    ambGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    ambGain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 1.1);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, ctx.currentTime);
    lp.Q.setValueAtTime(1.1, ctx.currentTime);

    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.setValueAtTime(0.18, ctx.currentTime);
    lfoG.gain.setValueAtTime(190, ctx.currentTime);
    lfo.connect(lfoG);
    lfoG.connect(lp.frequency);
    lfo.start();

    const nodes: AudioNode[] = [ambGain, lp, lfo, lfoG];
    // Mystical D-minor/Dorian ethereal drone chord (D2 + A2 + F3 + C4)
    [73.42, 110.0, 146.83, 220.0].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.detune.setValueAtTime(idx % 2 === 0 ? -6 : 6, ctx.currentTime);
      const g = ctx.createGain();
      g.gain.setValueAtTime(idx < 2 ? 0.32 : 0.16, ctx.currentTime);
      osc.connect(g);
      g.connect(lp);
      osc.start();
      nodes.push(osc, g);
    });

    lp.connect(ambGain);
    this.connectOutput(ambGain, ctx, 0.72);
    this.ambientGain = ambGain;
    this.ambientNodes = nodes;
  }

  private stopAmbienceInternal(): void {
    const oldNodes = this.ambientNodes;
    const oldGain = this.ambientGain;
    this.ambientNodes = [];
    this.ambientGain = null;
    if (oldGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
        oldGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      } catch {
        // ignore
      }
      window.setTimeout(() => {
        oldNodes.forEach((n) => {
          try {
            if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
              (n as OscillatorNode).stop();
            }
            n.disconnect();
          } catch {
            // ignore
          }
        });
      }, 650);
    }
  }

  public setFreeSpinsAmbience(active: boolean): void {
    if (this.ambientActive === active) return;
    this.ambientActive = active;
    if (!active) {
      this.stopAmbienceInternal();
      return;
    }
    const ctx = this.ensureContext();
    if (ctx) this.startAmbienceInternal(ctx);
  }

  public unlock(): void {
    this.ensureContext();
  }

  public destroy(): void {
    this.ambientActive = false;
    this.stopAmbienceInternal();
    try {
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close().catch(() => {});
      }
    } catch {
      // ignore teardown errors
    }
    this.ctx = null;
    this.masterGain = null;
    this.warmBus = null;
    this.reverbNode = null;
    this.noiseBuffer = null;
  }

  /** Sculpted-gold tactile mechanical button click */
  public playClick(pitchScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720 * pitchScale, now);
    osc.frequency.exponentialRampToValueAtTime(280 * pitchScale, now + 0.045);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.056);
    osc.connect(gain);
    this.connectOutput(gain, ctx, 0.16);
    osc.start(now);
    osc.stop(now + 0.06);

    const ping = ctx.createOscillator();
    const pGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1920 * pitchScale, now);
    pGain.gain.setValueAtTime(0.042, now);
    pGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
    ping.connect(pGain);
    this.connectOutput(pGain, ctx, 0.32);
    ping.start(now);
    ping.stop(now + 0.065);
  }

  /** Satisfying switch chord for Ante Bet ON/OFF */
  public playAnteToggle(isOn: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (isOn) {
      this.playTympani(ctx, now, 110, 0.11);
      this.playBellTone(ctx, 587.33, now, 0.36, 0.09, 0.5);
      this.playBellTone(ctx, 880.0, now + 0.06, 0.48, 0.1, 0.58);
      this.playBellTone(ctx, 1174.66, now + 0.12, 0.55, 0.075, 0.62);
    } else {
      this.playBellTone(ctx, 493.88, now, 0.2, 0.065, 0.3);
      this.playBellTone(ctx, 369.99, now + 0.055, 0.24, 0.055, 0.25);
    }
  }

  /** Dramatic heavy temple-gate launch swoosh when a spin begins */
  public playSpinStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep hydraulic marble release
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    subG.gain.setValueAtTime(0.2, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    sub.connect(subG);
    this.connectOutput(subG, ctx, 0.28);
    sub.start(now);
    sub.stop(now + 0.22);

    // Wide sweeping sky-wind rush
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340, now);
      bp.frequency.exponentialRampToValueAtTime(2200, now + 0.16);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.38);
      bp.Q.setValueAtTime(1.5, now);
      const nG = ctx.createGain();
      nG.gain.setValueAtTime(0.001, now);
      nG.gain.linearRampToValueAtTime(0.12, now + 0.05);
      nG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      noise.connect(bp);
      bp.connect(nG);
      this.connectOutput(nG, ctx, 0.42);
      noise.start(now);
      noise.stop(now + 0.4);
    }

    // Crisp gilded ratchet click
    const latch = ctx.createOscillator();
    const lG = ctx.createGain();
    latch.type = 'triangle';
    latch.frequency.setValueAtTime(1120, now);
    latch.frequency.exponentialRampToValueAtTime(480, now + 0.05);
    lG.gain.setValueAtTime(0.08, now);
    lG.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    latch.connect(lG);
    this.connectOutput(lG, ctx, 0.25);
    latch.start(now);
    latch.stop(now + 0.07);
  }

  /** Heavy, addictive Olympus marble-block THUMP + stone clack; winged orb adds celestial halo */
  public playColumnLand(colIndex: number, heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const lift = 1 + colIndex * 0.055;

    // 1. Thick chest-punch sub thump
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime((heavy ? 132 : 158) * lift, now);
    sub.frequency.exponentialRampToValueAtTime(heavy ? 36 : 44, now + (heavy ? 0.19 : 0.11));
    subGain.gain.setValueAtTime(heavy ? 0.28 : 0.18, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.125));
    sub.connect(subGain);
    this.connectOutput(subGain, ctx, heavy ? 0.35 : 0.18);
    sub.start(now);
    sub.stop(now + (heavy ? 0.24 : 0.14));

    // 2. Crisp carved-marble knock transient
    const body = ctx.createOscillator();
    const bLp = ctx.createBiquadFilter();
    const bG = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(340 * lift, now);
    body.frequency.exponentialRampToValueAtTime(110, now + 0.055);
    bLp.type = 'lowpass';
    bLp.frequency.setValueAtTime(1150, now);
    bG.gain.setValueAtTime(heavy ? 0.13 : 0.085, now);
    bG.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    body.connect(bLp);
    bLp.connect(bG);
    this.connectOutput(bG, ctx, 0.22);
    body.start(now);
    body.stop(now + 0.07);

    // 3. Stone surface grit snap
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((heavy ? 760 : 1220) * lift, now);
      bp.Q.setValueAtTime(2.2, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(heavy ? 0.14 : 0.09, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.09 : 0.055));
      noise.connect(bp);
      bp.connect(nGain);
      this.connectOutput(nGain, ctx, 0.28);
      noise.start(now);
      noise.stop(now + 0.11);
    }

    // 4. Shimmering golden chord halo when a winged multiplier orb drops onto the board!
    if (heavy) {
      [587.33, 880, 1174.66, 1760].forEach((f, i) => {
        this.playBellTone(ctx, f, now + i * 0.025, 0.72, 0.088 - i * 0.012, 0.76);
      });
    }
  }

  /** Dramatic rising heartbeat + celestial shimmer when 2+ Scatters are already on screen */
  public playScatterAnticipation(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deep tension heartbeat pulse
    this.playTympani(ctx, now, 82.4, 0.18);
    // Shimmering high anticipation chord
    const pad = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    pad.type = 'sawtooth';
    pad.frequency.setValueAtTime(440, now);
    pad.frequency.exponentialRampToValueAtTime(587.33, now + 0.42);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(2600, now + 0.42);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    pad.connect(lp);
    lp.connect(g);
    this.connectOutput(g, ctx, 0.72);
    pad.start(now);
    pad.stop(now + 0.48);
  }

  /** Staggered tumbling gemstones refill sound after winning symbols explode */
  public playCascadeDrop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.052;
      const sub = ctx.createOscillator();
      const sG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(165 + i * 26 + Math.random() * 14, t);
      sub.frequency.exponentialRampToValueAtTime(58, t + 0.085);
      sG.gain.setValueAtTime(0.095, t);
      sG.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      sub.connect(sG);
      this.connectOutput(sG, ctx, 0.22);
      sub.start(t);
      sub.stop(t + 0.11);

      if (this.noiseBuffer) {
        const n = ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1350 + i * 220, t);
        bp.Q.setValueAtTime(3.0, t);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.05, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
        n.connect(bp);
        bp.connect(ng);
        this.connectOutput(ng, ctx, 0.3);
        n.start(t);
        n.stop(t + 0.06);
      }
    }
  }

  /** Iconic escalating Olympus bronze gong + heavenly temple bell when Scatter medallion lands */
  public playScatterLand(scatterCount: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
    const base = scale[Math.min(scale.length - 1, Math.max(0, scatterCount - 1))];

    // Huge sacred tympani boom
    this.playTympani(ctx, now, base * 0.25, 0.24);

    // Resonant bronze temple gong swell
    const gong = ctx.createOscillator();
    const gLp = ctx.createBiquadFilter();
    const gGain = ctx.createGain();
    gong.type = 'sawtooth';
    gong.frequency.setValueAtTime(base * 0.5, now);
    gong.frequency.exponentialRampToValueAtTime(base * 0.49, now + 1.15);
    gLp.type = 'lowpass';
    gLp.frequency.setValueAtTime(780 + scatterCount * 150, now);
    gLp.frequency.exponentialRampToValueAtTime(220, now + 1.1);
    gGain.gain.setValueAtTime(0.001, now);
    gGain.gain.linearRampToValueAtTime(0.15, now + 0.014);
    gGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.18);
    gong.connect(gLp);
    gLp.connect(gGain);
    this.connectOutput(gGain, ctx, 0.78);
    gong.start(now);
    gong.stop(now + 1.25);

    // Multi-partial golden temple bell choir
    this.playBellTone(ctx, base, now, 1.05, 0.14, 0.8);
    this.playBellTone(ctx, base * 1.5, now + 0.02, 0.82, 0.088, 0.82);

    if (scatterCount >= 3) {
      this.playBellTone(ctx, base * 2, now + 0.075, 1.0, 0.095, 0.86);
      this.playBrassChord(ctx, [base * 0.5, base, base * 1.5], now + 0.04, 0.75, 0.12);
    }
    if (scatterCount >= 4) {
      this.playBellTone(ctx, base * 2.5, now + 0.14, 1.25, 0.09, 0.9);
      this.playBellTone(ctx, base * 3, now + 0.22, 1.1, 0.068, 0.9);
    }
  }

  /** Snowballing crystalline harp + brass bloom win chime escalating with combo depth */
  public playClusterWin(comboDepth: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const transpose = Math.pow(1.06, Math.min(comboDepth - 1, 12));
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];

    // Warm base harmonic boom
    this.playTympani(ctx, now, 130.8 * transpose * 0.5, Math.min(0.22, 0.11 + comboDepth * 0.018));

    // Bright ascending harp arpeggio
    notes.forEach((n, idx) => {
      const t = now + idx * 0.038;
      this.playBellTone(ctx, n * transpose, t, 0.5 + idx * 0.045, 0.092 - idx * 0.005, 0.62);
    });

    // Rich golden brass chord swell that intensifies every tumble!
    const chord = [261.63 * transpose, 329.63 * transpose, 392.0 * transpose];
    this.playBrassChord(ctx, chord, now + 0.02, 0.55, Math.min(0.16, 0.075 + comboDepth * 0.016));

    // Subtle coin sparkle tail
    for (let i = 0; i < Math.min(6, 2 + comboDepth); i++) {
      this.playCoinTickAt(ctx, now + 0.08 + i * 0.048, 0.98 + i * 0.07);
    }
  }

  /** Explosive gem shatter: punchy bass pop + high-energy crystal smash + sparkling shards */
  public playBurst(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Deep explosive impact pop
    const pop = ctx.createOscillator();
    const pGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(320, now);
    pop.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    pGain.gain.setValueAtTime(0.2, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    pop.connect(pGain);
    this.connectOutput(pGain, ctx, 0.28);
    pop.start(now);
    pop.stop(now + 0.18);

    // 2. Layered shattering diamond noise sweep
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3600, now);
      bp.frequency.exponentialRampToValueAtTime(680, now + 0.24);
      bp.Q.setValueAtTime(1.4, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      noise.connect(bp);
      bp.connect(gain);
      this.connectOutput(gain, ctx, 0.45);
      noise.start(now);
      noise.stop(now + 0.28);

      // Extra high glass crackle
      const hi = ctx.createBufferSource();
      hi.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4800, now);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.095, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      hi.connect(hp);
      hp.connect(hg);
      this.connectOutput(hg, ctx, 0.58);
      hi.start(now);
      hi.stop(now + 0.2);
    }

    // 3. Cascading crystal sparkle shards
    [1567.98, 2093, 2637, 3135.96].forEach((f, i) => {
      const t = now + i * 0.02 + Math.random() * 0.01;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + Math.random() * 140, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.85, t + 0.16);
      g.gain.setValueAtTime(0.052, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
      osc.connect(g);
      this.connectOutput(g, ctx, 0.65);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /** Cinema-grade Zeus/Guardian lightning bolt tear + double-crack + rolling sky thunder */
  public playLightningStrike(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      // 1. Primary razor electric whip crack
      const crack1 = ctx.createBufferSource();
      crack1.buffer = this.noiseBuffer;
      const hp1 = ctx.createBiquadFilter();
      hp1.type = 'highpass';
      hp1.frequency.setValueAtTime(1400, now);
      hp1.frequency.exponentialRampToValueAtTime(420, now + 0.16);
      const c1G = ctx.createGain();
      c1G.gain.setValueAtTime(0.36, now);
      c1G.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      crack1.connect(hp1);
      hp1.connect(c1G);
      this.connectOutput(c1G, ctx, 0.55);
      crack1.start(now);
      crack1.stop(now + 0.22);

      // 2. Secondary forked electric snap ~65ms later
      const crack2 = ctx.createBufferSource();
      crack2.buffer = this.noiseBuffer;
      const bp2 = ctx.createBiquadFilter();
      bp2.type = 'bandpass';
      bp2.frequency.setValueAtTime(2400, now + 0.065);
      bp2.Q.setValueAtTime(1.2, now + 0.065);
      const c2G = ctx.createGain();
      c2G.gain.setValueAtTime(0.24, now + 0.065);
      c2G.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      crack2.connect(bp2);
      bp2.connect(c2G);
      this.connectOutput(c2G, ctx, 0.62);
      crack2.start(now + 0.065);
      crack2.stop(now + 0.26);

      // 3. Long booming sky-thunder rolling tail
      const rumble = ctx.createBufferSource();
      rumble.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now + 0.02);
      lp.frequency.exponentialRampToValueAtTime(75, now + 1.15);
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.001, now);
      rGain.gain.linearRampToValueAtTime(0.34, now + 0.045);
      rGain.gain.setValueAtTime(0.24, now + 0.24);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      rumble.connect(lp);
      lp.connect(rGain);
      this.connectOutput(rGain, ctx, 0.85);
      rumble.start(now);
      rumble.stop(now + 1.28);
    }

    // 4. Earth-shaking sub thunder slam
    const sub = ctx.createOscillator();
    const sLp = ctx.createBiquadFilter();
    const sGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(240, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.42);
    sLp.type = 'lowpass';
    sLp.frequency.setValueAtTime(580, now);
    sLp.frequency.exponentialRampToValueAtTime(90, now + 0.44);
    sGain.gain.setValueAtTime(0.34, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    sub.connect(sLp);
    sLp.connect(sGain);
    this.connectOutput(sGain, ctx, 0.62);
    sub.start(now);
    sub.stop(now + 0.55);

    // 5. Electric plasma ring shimmer
    this.playBellTone(ctx, 1174.66, now + 0.05, 0.58, 0.075, 0.82);
  }

  /** Thrilling upward energy launch when orbs fly toward the multiplier badge */
  public playMultiplierCollect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [-12, 0, 12].forEach((cents) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.detune.setValueAtTime(cents, now);
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(1480, now + 0.34);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(750, now);
      lp.frequency.exponentialRampToValueAtTime(4200, now + 0.34);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(lp);
      lp.connect(gain);
      this.connectOutput(gain, ctx, 0.68);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }

  /** Massive golden anvil-bell + bass drop SLAM when total multiplier strikes the win! */
  public playMultiplierSlam(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTympani(ctx, now, 98, 0.32);
    this.playBrassChord(ctx, [293.66, 440, 587.33], now, 0.78, 0.17);
    [880, 1108.73, 1318.51, 1760, 2217.46].forEach((f, idx) => {
      this.playBellTone(ctx, f, now + idx * 0.02, 0.85, 0.1 - idx * 0.01, 0.82);
    });
    for (let i = 0; i < 8; i++) {
      this.playCoinTickAt(ctx, now + 0.08 + i * 0.055, 0.96 + i * 0.09);
    }
  }

  /** Deep orchestral tympani drum hit */
  private playTympani(ctx: AudioContext, startTime: number, freq: number, vol: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.55, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, startTime + 0.42);
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.52);
    osc.connect(g);
    this.connectOutput(g, ctx, 0.58);
    osc.start(startTime);
    osc.stop(startTime + 0.55);
  }

  /** Rich thick detuned French-horn/brass swell chord */
  private playBrassChord(
    ctx: AudioContext,
    freqs: number[],
    startTime: number,
    duration: number,
    vol: number
  ): void {
    freqs.forEach((freq) => {
      [-9, 0, 9].forEach((detune) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, startTime);
        osc.detune.setValueAtTime(detune, startTime);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(420, startTime);
        lp.frequency.exponentialRampToValueAtTime(2800, startTime + Math.min(0.24, duration * 0.35));
        lp.frequency.exponentialRampToValueAtTime(1150, startTime + duration);
        g.gain.setValueAtTime(0.0001, startTime);
        g.gain.linearRampToValueAtTime((vol / freqs.length) * 0.55, startTime + 0.065);
        g.gain.setValueAtTime((vol / freqs.length) * 0.45, startTime + duration * 0.65);
        g.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);
        osc.connect(lp);
        lp.connect(g);
        this.connectOutput(g, ctx, 0.72);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.04);
      });
    });
  }

  /** Grand orchestral Olympus fanfare scaled by celebration tier */
  public playFanfare(kind: SkyThroneFanfareKind = 'normal'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'fs_intro') {
      this.playTympani(ctx, now, 98, 0.28);
      this.playTympani(ctx, now + 0.32, 110, 0.3);
      this.playTympani(ctx, now + 0.64, 146.83, 0.34);
      this.playBrassChord(ctx, [293.66, 369.99, 440, 587.33], now + 0.04, 1.4, 0.2);
      this.playBrassChord(ctx, [293.66, 440, 587.33, 739.99, 880], now + 0.68, 1.65, 0.24);
      [587.33, 739.99, 880, 1174.66, 1479.98, 1760, 2349.32].forEach((f, i) => {
        this.playBellTone(ctx, f, now + 0.08 + i * 0.09, 1.1, 0.088, 0.85);
      });
      return;
    }

    if (kind === 'fs_summary' || kind === 'super') {
      this.playTympani(ctx, now, 98, 0.3);
      this.playTympani(ctx, now + 0.28, 146.83, 0.32);
      this.playTympani(ctx, now + 0.72, 196, 0.3);
      this.playBrassChord(ctx, [261.63, 329.63, 392, 523.25], now, 0.75, 0.2);
      this.playBrassChord(ctx, [349.23, 440, 523.25, 698.46], now + 0.38, 0.75, 0.21);
      this.playBrassChord(ctx, [392, 493.88, 587.33, 783.99, 1046.5], now + 0.76, 1.55, 0.25);
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093, 2637].forEach((f, i) => {
        this.playBellTone(ctx, f, now + 0.06 + i * 0.07, 1.0, 0.082, 0.84);
      });
      for (let i = 0; i < 18; i++) {
        this.playCoinTickAt(ctx, now + 0.2 + i * 0.078, 0.9 + (i / 18) * 0.5);
      }
      return;
    }

    if (kind === 'mega' || kind === 'big') {
      const isMega = kind === 'mega';
      this.playTympani(ctx, now, 110, isMega ? 0.28 : 0.22);
      this.playBrassChord(
        ctx,
        isMega ? [293.66, 369.99, 440, 587.33] : [261.63, 329.63, 392, 523.25],
        now + 0.02,
        isMega ? 1.25 : 0.95,
        isMega ? 0.21 : 0.16
      );
      const harp = isMega
        ? [587.33, 739.99, 880, 1174.66, 1479.98, 1760]
        : [523.25, 659.25, 783.99, 1046.5, 1318.51];
      harp.forEach((freq, i) => {
        this.playBellTone(ctx, freq, now + i * 0.065, 0.82, 0.088, 0.78);
      });
      const ticks = isMega ? 13 : 9;
      for (let i = 0; i < ticks; i++) {
        this.playCoinTickAt(ctx, now + 0.18 + i * 0.078, 0.92 + (i / ticks) * 0.38);
      }
      return;
    }

    this.playBrassChord(ctx, [261.63, 329.63, 392], now, 0.7, 0.12);
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
      this.playBellTone(ctx, freq, now + i * 0.062, 0.7, 0.09, 0.72);
    });
  }

  private playCoinTickAt(ctx: AudioContext, startTime: number, pitchScale = 1): void {
    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const gain = ctx.createGain();
    const f = (1460 + Math.random() * 240) * pitchScale;
    osc.type = 'sine';
    harm.type = 'triangle';
    osc.frequency.setValueAtTime(f, startTime);
    harm.frequency.setValueAtTime(f * 2.01, startTime);
    gain.gain.setValueAtTime(0.062, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.062);
    osc.connect(gain);
    harm.connect(gain);
    this.connectOutput(gain, ctx, 0.44);
    osc.start(startTime);
    harm.start(startTime);
    osc.stop(startTime + 0.072);
    harm.stop(startTime + 0.072);
  }

  /** Sparkling gold coin shower tick */
  public playCoinTick(pitchScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playCoinTickAt(ctx, ctx.currentTime, pitchScale);
  }
}
