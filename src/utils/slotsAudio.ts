/**
 * Synthesized Web Audio API Music & SFX engine for the 3D SLOTS Spin game.
 * Supports independent Music (`موسيقى`) & SFX (`تأثير`) toggles with clean unmount disposal.
 */
export class SlotsAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private echoInput: GainNode | null = null;
  private reverbInput: GainNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;
  private musicEnabled = true;
  private sfxEnabled = true;
  private disposed = false;

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.88;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicEnabled ? 0.14 : 0;
        this.musicGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxEnabled ? 0.42 : 0;
        this.sfxGain.connect(this.masterGain);

        // Warm Stadium Echo Delay Bus (multi-tap low-passed delay)
        const echoInput = this.ctx.createGain();
        echoInput.gain.value = 1;
        const delayNode = this.ctx.createDelay(1.0);
        delayNode.delayTime.value = 0.19;
        const echoFilter = this.ctx.createBiquadFilter();
        echoFilter.type = 'lowpass';
        echoFilter.frequency.value = 1650;
        const echoFeedback = this.ctx.createGain();
        echoFeedback.gain.value = 0.38;
        const echoWet = this.ctx.createGain();
        echoWet.gain.value = 0.48;

        echoInput.connect(delayNode);
        delayNode.connect(echoFilter);
        echoFilter.connect(echoWet);
        echoWet.connect(this.sfxGain);
        echoFilter.connect(echoFeedback);
        echoFeedback.connect(delayNode);
        this.echoInput = echoInput;

        // Lush Arena Hall Reverb Convolver Bus
        const reverbInput = this.ctx.createGain();
        reverbInput.gain.value = 0.56;
        const convolver = this.ctx.createConvolver();
        const irLen = Math.floor(this.ctx.sampleRate * 1.85);
        const ir = this.ctx.createBuffer(2, irLen, this.ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const data = ir.getChannelData(ch);
          let lp = 0;
          for (let i = 0; i < irLen; i++) {
            const t = i / this.ctx.sampleRate;
            const decay = Math.exp(-t * 2.35);
            const white = (Math.random() * 2 - 1) * decay;
            lp = lp * 0.72 + white * 0.28;
            data[i] = lp * (ch === 0 ? 1 : 0.94);
          }
        }
        convolver.buffer = ir;
        reverbInput.connect(convolver);
        convolver.connect(this.sfxGain);
        this.reverbInput = reverbInput;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlockAndStartMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicEnabled && !this.musicTimer) {
      this.startMusicLoop();
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    const ctx = this.ensureContext();
    if (ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.14 : 0, ctx.currentTime, 0.04);
    }
    if (enabled) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    const ctx = this.ensureContext();
    if (ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.42 : 0, ctx.currentTime, 0.03);
    }
  }

  private duckMusicBriefly(durationSec = 2.4): void {
    if (!this.ctx || !this.musicGain || !this.musicEnabled) return;
    const now = this.ctx.currentTime;
    try {
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.025, now, 0.05);
      this.musicGain.gain.setTargetAtTime(0.14, now + durationSec, 0.35);
    } catch {
      // Ignore
    }
  }

  private startMusicLoop(): void {
    if (this.disposed || this.musicTimer || !this.musicEnabled) return;
    // Playful royal carnival synth motif (C5 major pentatonic / pop groove at ~128 BPM)
    const melodyNotes = [
      523.25, 0, 659.25, 783.99, 659.25, 0, 880.0, 783.99,
      587.33, 0, 698.46, 880.0, 783.99, 659.25, 587.33, 0,
      523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 0,
      698.46, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 0,
    ];
    const bassNotes = [
      130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
      146.83, 0, 220.0, 0, 196.0, 0, 146.83, 0,
      130.81, 0, 196.0, 0, 174.61, 0, 220.0, 0,
      196.0, 0, 146.83, 0, 130.81, 0, 196.0, 0,
    ];

    this.musicTimer = setInterval(() => {
      if (this.disposed || !this.musicEnabled) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running' || !this.musicGain) return;

      const idx = this.musicStep % melodyNotes.length;
      const now = ctx.currentTime;
      const mel = melodyNotes[idx];
      const bass = bassNotes[idx];

      if (mel > 0) {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(mel, now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.28, now + 0.015);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.connect(env);
        env.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.19);
      }

      if (bass > 0) {
        const bOsc = ctx.createOscillator();
        const bEnv = ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bass, now);
        bEnv.gain.setValueAtTime(0.001, now);
        bEnv.gain.linearRampToValueAtTime(0.32, now + 0.02);
        bEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        bOsc.connect(bEnv);
        bEnv.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + 0.26);
      }

      this.musicStep++;
    }, 235);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.28,
    delay = 0,
    endFreq?: number,
    withEchoReverb = false
  ): void {
    if (!this.sfxEnabled || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
      }
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      if (withEchoReverb) {
        if (this.echoInput) gain.connect(this.echoInput);
        if (this.reverbInput) gain.connect(this.reverbInput);
      }
      osc.start(start);
      osc.stop(start + duration + 0.03);
    } catch {
      // Ignore audio edge cases
    }
  }

  /**
   * Warm detuned orchestral brass note shaped through a dynamic low-pass horn filter.
   */
  private brassNote(freq: number, delay: number, duration: number, volume = 0.22): void {
    if (!this.sfxEnabled || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const start = ctx.currentTime + delay;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.4;
      filter.frequency.setValueAtTime(Math.min(4800, freq * 5.2), start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(680, freq * 2.1), start + duration);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0008, start);
      env.gain.linearRampToValueAtTime(volume, start + Math.min(0.045, duration * 0.18));
      env.gain.setValueAtTime(volume * 0.88, start + duration * 0.65);
      env.gain.exponentialRampToValueAtTime(0.0008, start + duration);

      filter.connect(env);
      env.connect(this.sfxGain);
      if (this.reverbInput) env.connect(this.reverbInput);
      if (this.echoInput) env.connect(this.echoInput);

      const detunes = [-7, 0, 7];
      detunes.forEach((cents, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 1 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freq, start);
        osc.detune.setValueAtTime(cents, start);
        const oscGain = ctx.createGain();
        oscGain.gain.value = idx === 1 ? 0.55 : 0.34;
        osc.connect(oscGain);
        oscGain.connect(filter);
        osc.start(start);
        osc.stop(start + duration + 0.05);
      });
    } catch {
      // Ignore audio edge cases
    }
  }

  /**
   * Shimmering golden bell / crystal harp chime with rich harmonic overtone.
   */
  private bellSparkle(freq: number, delay: number, duration = 0.62, volume = 0.16): void {
    if (!this.sfxEnabled || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const start = ctx.currentTime + delay;

      const fund = ctx.createOscillator();
      const fundGain = ctx.createGain();
      fund.type = 'sine';
      fund.frequency.setValueAtTime(freq, start);
      fundGain.gain.setValueAtTime(0.0008, start);
      fundGain.gain.linearRampToValueAtTime(volume, start + 0.008);
      fundGain.gain.exponentialRampToValueAtTime(0.0008, start + duration);
      fund.connect(fundGain);
      fundGain.connect(this.sfxGain);
      if (this.reverbInput) fundGain.connect(this.reverbInput);
      if (this.echoInput) fundGain.connect(this.echoInput);
      fund.start(start);
      fund.stop(start + duration + 0.04);

      // Crystal overtone ping (octave + fifth shimmer)
      const shimmer = ctx.createOscillator();
      const shimmerGain = ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(freq * 2, start);
      shimmerGain.gain.setValueAtTime(0.0005, start);
      shimmerGain.gain.linearRampToValueAtTime(volume * 0.42, start + 0.006);
      shimmerGain.gain.exponentialRampToValueAtTime(0.0005, start + duration * 0.45);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(this.sfxGain);
      if (this.reverbInput) shimmerGain.connect(this.reverbInput);
      shimmer.start(start);
      shimmer.stop(start + duration * 0.5);
    } catch {
      // Ignore audio edge cases
    }
  }

  /**
   * Deep ceremonial timpani / victory drum impact.
   */
  private timpaniHit(freq: number, delay: number, volume = 0.55): void {
    this.tone(freq * 1.45, 0.46, 'sine', volume, delay, Math.max(36, freq * 0.65), true);
    this.tone(freq, 0.34, 'triangle', volume * 0.45, delay, Math.max(34, freq * 0.55), true);
  }

  public playClick(): void {
    this.tone(720, 0.055, 'triangle', 0.22, 0, 520);
  }

  public playBetChange(up: boolean): void {
    this.tone(up ? 640 : 480, 0.07, 'sine', 0.24, 0, up ? 840 : 380);
  }

  public playSpinStart(): void {
    this.tone(330, 0.08, 'triangle', 0.3, 0, 520);
    this.tone(520, 0.1, 'triangle', 0.26, 0.06, 780);
  }

  public playSlamStop(): void {
    this.tone(240, 0.08, 'triangle', 0.36, 0, 95);
    this.tone(680, 0.06, 'sine', 0.2, 0.01, 420);
  }

  public playReelTick(): void {
    this.tone(420, 0.03, 'square', 0.08, 0, 280);
  }

  public playReelStop(reelIndex: number, isAnticipationMatch = false): void {
    const base = 155 + reelIndex * 35;
    // Tactile mechanical clunk + crystal accent
    this.tone(base, 0.11, 'triangle', 0.42, 0, 82);
    this.tone(isAnticipationMatch ? 987.77 : 520 + reelIndex * 110, 0.14, 'sine', 0.26, 0.02);
  }

  public playCoinCountTick(): void {
    this.tone(980, 0.035, 'triangle', 0.12, 0, 1280);
  }

  public playWinTier(tier: 'big' | 'mega' | 'super', isJackpot = false): void {
    this.ensureContext();
    const isLegendary = isJackpot || tier === 'super';
    this.duckMusicBriefly(isLegendary ? 3.8 : tier === 'mega' ? 3.0 : 2.4);

    if (isLegendary) {
      // SUPER WIN / 777 JACKPOT — Legendary Crown Anthem (~3.4s)
      // 1. Ceremonial triple timpani roll + cinema sub boom
      this.timpaniHit(72, 0.0, 0.56);
      this.timpaniHit(82, 0.15, 0.46);
      this.timpaniHit(98, 0.29, 0.62);
      this.timpaniHit(65, 1.32, 0.68);

      // 2. Heroic Brass Anthem (Bb -> C triumphal modulation feel in C Major)
      // Pick-up horn call: G4 -> G4 -> G4 -> C5
      this.brassNote(392.0, 0.04, 0.18, 0.22);
      this.brassNote(392.0, 0.19, 0.18, 0.22);
      this.brassNote(392.0, 0.34, 0.18, 0.24);
      this.brassNote(523.25, 0.52, 0.42, 0.28);
      this.brassNote(261.63, 0.52, 0.42, 0.18); // Bass octave

      // Soaring ascent: D5 -> E5 -> G5 -> A5 -> C6!
      this.brassNote(587.33, 0.9, 0.19, 0.24);
      this.brassNote(659.25, 1.07, 0.19, 0.26);
      this.brassNote(783.99, 1.24, 0.22, 0.28);
      this.brassNote(880.0, 1.44, 0.24, 0.28);

      // Grand Climax Sustained Royal Chord (C Major 9: C3 + G3 + C4 + E4 + G4 + C5 + D5 + G5)
      const climaxChord = [130.81, 196.0, 261.63, 329.63, 392.0, 523.25, 587.33, 783.99, 1046.5];
      climaxChord.forEach((f, idx) => {
        this.brassNote(f, 1.66, 1.55, idx < 2 ? 0.16 : 0.14);
      });

      // 3. Cascading Golden Harp & Crown Chimes
      const sparkleLadder = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0, 2637.02];
      sparkleLadder.forEach((f, idx) => {
        this.bellSparkle(f, 0.54 + idx * 0.06, 0.65, 0.14);
      });
      const finaleCrown = [1046.5, 1318.51, 1567.98, 1975.53, 2093.0, 2637.02, 3135.96];
      finaleCrown.forEach((f, idx) => {
        this.bellSparkle(f, 1.68 + idx * 0.085, 0.95, 0.17);
      });
      return;
    }

    if (tier === 'mega') {
      // MEGA WIN — Grand Imperial Triumph (~2.6s)
      this.timpaniHit(76, 0.0, 0.55);
      this.timpaniHit(98, 0.2, 0.58);
      this.timpaniHit(65, 0.98, 0.64);

      // Rising royal horn phrase: G4 -> C5 -> E5 -> G5 -> E5 -> G5 -> C6!
      const phrase: Array<[number, number, number, number]> = [
        [392.0, 0.02, 0.22, 0.22],
        [523.25, 0.22, 0.22, 0.25],
        [659.25, 0.42, 0.22, 0.26],
        [783.99, 0.62, 0.24, 0.27],
        [659.25, 0.84, 0.18, 0.24],
        [783.99, 1.0, 0.22, 0.26],
      ];
      phrase.forEach(([f, d, dur, v]) => {
        this.brassNote(f, d, dur, v);
        this.brassNote(f * 0.5, d, dur, v * 0.65);
      });

      // Imperial Finale Chord (C4, E4, G4, C5, G5, C6)
      [130.81, 261.63, 329.63, 392.0, 523.25, 783.99, 1046.5].forEach((f, idx) => {
        this.brassNote(f, 1.22, 1.25, idx === 0 ? 0.18 : 0.14);
      });

      // Sparkling diamond arpeggio sweep
      [659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0, 2637.02].forEach((f, idx) => {
        this.bellSparkle(f, 1.22 + idx * 0.075, 0.85, 0.16);
      });
      return;
    }

    // BIG WIN — Royal Victory Fanfare (~2.0s)
    this.timpaniHit(78, 0.0, 0.52);
    this.timpaniHit(65, 0.72, 0.58);

    // Classic Heroic Fanfare: C4 -> E4 -> G4 -> C5 (held with warm brass chord + golden chimes)
    this.brassNote(261.63, 0.02, 0.22, 0.21);
    this.brassNote(329.63, 0.2, 0.22, 0.23);
    this.brassNote(392.0, 0.38, 0.24, 0.25);

    [130.81, 261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, idx) => {
      this.brassNote(f, 0.62, 1.15, idx === 0 ? 0.17 : 0.14);
    });

    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0].forEach((f, idx) => {
      this.bellSparkle(f, 0.62 + idx * 0.075, 0.75, 0.15);
    });
  }

  public playWin(multiplier: number): void {
    if (multiplier >= 70) {
      this.playJackpotFanfare();
      return;
    }
    const notes =
      multiplier >= 10
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
        : multiplier >= 3
        ? [523.25, 659.25, 783.99, 1046.5]
        : [523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      this.tone(n, 0.22, 'triangle', 0.34, idx * 0.075);
      this.tone(n * 2, 0.14, 'sine', 0.14, idx * 0.075 + 0.02);
    });
  }

  public playJackpotFanfare(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
    fanfare.forEach((n, idx) => {
      this.tone(n, 0.28, 'triangle', 0.42, idx * 0.085, undefined, true);
      this.tone(n * 1.5, 0.22, 'sine', 0.18, idx * 0.085 + 0.02, undefined, true);
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopMusicLoop();
    try {
      if (this.ctx && this.ctx.state !== 'closed') {
        this.ctx.close().catch(() => {});
      }
    } catch {
      // Ignore close error
    }
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.echoInput = null;
    this.reverbInput = null;
  }
}
