// Synthesized electromechanical arcade audio using Web Audio API

export class PinballAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.25;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playFlipper(up: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Solenoid punch
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(up ? 190 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(up ? 58 : 48, now + (up ? 0.055 : 0.035));
    gain.gain.setValueAtTime(up ? 0.22 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (up ? 0.065 : 0.04));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);

    // Mechanical click transient
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(up ? 1900 : 1100, now);
      filter.Q.setValueAtTime(2.4, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(up ? 0.14 : 0.05, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      src.connect(filter).connect(ng).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.03);
    }
  }

  public playBumper(combo = 0): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitchBoost = Math.min(combo, 10) * 32;

    // Coil thump
    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(240 + pitchBoost * 0.4, now);
    thump.frequency.exponentialRampToValueAtTime(62, now + 0.09);
    tg.gain.setValueAtTime(0.28, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thump.connect(tg).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.11);

    // Classic brass chime ring
    const bell = ctx.createOscillator();
    const bg = ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(587 + pitchBoost, now);
    bg.gain.setValueAtTime(0.14, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    bell.connect(bg).connect(ctx.destination);
    bell.start(now);
    bell.stop(now + 0.25);

    const overtone = ctx.createOscillator();
    const og = ctx.createGain();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime((587 + pitchBoost) * 2.02, now);
    og.gain.setValueAtTime(0.045, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    overtone.connect(og).connect(ctx.destination);
    overtone.start(now);
    overtone.stop(now + 0.13);
  }

  public playSlingshot(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.075);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1350, now);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playDropTarget(bankComplete: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(1600, now);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(flt).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);

    if (bankComplete) {
      this.playArpeggio([523.25, 659.25, 783.99, 1046.5], 0.065, 0.14);
    }
  }

  public playRollover(allLit: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(allLit ? 987.77 : 783.99, now);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
    if (allLit) {
      this.playArpeggio([587.33, 739.99, 880, 1174.66], 0.06, 0.13);
    }
  }

  public playSpinnerTick(speedFactor: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const freq = 950 + Math.min(speedFactor, 1) * 700;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.025);
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playLaunch(power: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(280 + power * 240, now + 0.11);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(900 + power * 1100, now);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(flt).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playSaucerHit(isMultiball: boolean): void {
    if (isMultiball) {
      this.playArpeggio([440, 554.37, 659.25, 880, 1108.73, 1318.5], 0.075, 0.17);
    } else {
      this.playArpeggio([523.25, 783.99, 1046.5], 0.06, 0.14);
    }
  }

  public playBallSave(): void {
    this.playArpeggio([392, 523.25, 659.25, 783.99], 0.055, 0.14);
  }

  public playWallTap(speed: number): void {
    const ctx = this.ready();
    if (!ctx || speed < 140) return;
    const now = ctx.currentTime;
    const intensity = Math.min(1, (speed - 140) / 700);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175 + intensity * 90, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.03);
    g.gain.setValueAtTime(0.045 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playNudge(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playDrain(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [330, 261.63, 196, 146.83];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playTilt(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(88, now + 0.4);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(420, now);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(flt).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playStartGame(): void {
    this.playArpeggio([392, 493.88, 587.33, 783.99, 987.77], 0.065, 0.16);
  }

  private playArpeggio(freqs: number[], step: number, vol: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    freqs.forEach((freq, i) => {
      const t = now + i * step;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
}
