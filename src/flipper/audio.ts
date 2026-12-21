import { FlipperSfxType } from './types';

export class MobileKidAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.getCtx();
  }

  public play(type: FlipperSfxType, pitchFactor = 1): void {
    const ac = this.getCtx();
    if (!ac) return;
    const now = ac.currentTime;

    if (type === 'flipper') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190 * pitchFactor, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.065);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } else if (type === 'spring') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.exponentialRampToValueAtTime(520 * pitchFactor, now + 0.16);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (type === 'bumper') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660 * pitchFactor, now);
      osc.frequency.exponentialRampToValueAtTime(1180 * pitchFactor, now + 0.09);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'obstacle') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(420 * pitchFactor, now);
      osc.frequency.exponentialRampToValueAtTime(840 * pitchFactor, now + 0.06);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } else if (type === 'wall') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.035);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    } else if (type === 'explosion') {
      const sub = ac.createOscillator();
      const subG = ac.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(150, now);
      sub.frequency.exponentialRampToValueAtTime(38, now + 0.24);
      subG.gain.setValueAtTime(0.24, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      sub.connect(subG).connect(ac.destination);
      sub.start(now);
      sub.stop(now + 0.27);

      const bufSize = Math.floor(ac.sampleRate * 0.22);
      const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      }
      const noise = ac.createBufferSource();
      noise.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.2);
      const nG = ac.createGain();
      nG.gain.setValueAtTime(0.2, now);
      nG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      noise.connect(filter).connect(nG).connect(ac.destination);
      noise.start(now);
    } else if (type === 'jackpot' || type === 'win') {
      const notes =
        type === 'jackpot'
          ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
          : [440, 554.37, 659.25, 880];
      notes.forEach((freq, i) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.075;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g).connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    } else if (type === 'tilt') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.setValueAtTime(95, now + 0.12);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'drain') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.32);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'spinner') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(780 * pitchFactor, now);
      osc.frequency.exponentialRampToValueAtTime(1420 * pitchFactor, now + 0.025);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.036);
    } else if (type === 'ramp') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(2100 * pitchFactor, now + 0.36);
      filter.Q.value = 3.2;
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(640 * pitchFactor, now + 0.36);
      g.gain.setValueAtTime(0.15, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(filter).connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    } else if (type === 'combo') {
      const base = 523.25 * Math.min(1.6, pitchFactor);
      [base, base * 1.25, base * 1.5].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g).connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.18);
      });
    } else if (type === 'laser') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1040 * pitchFactor, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.085);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } else if (type === 'shipboom') {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210 * pitchFactor, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.2);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === 'monster') {
      [78, 112].forEach((f0, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        const filter = ac.createBiquadFilter();
        osc.type = idx === 0 ? 'sawtooth' : 'square';
        osc.frequency.setValueAtTime(f0 * pitchFactor, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.85);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(620, now);
        filter.frequency.exponentialRampToValueAtTime(140, now + 0.85);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.2 : 0.11, now + 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
        osc.connect(filter).connect(g).connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.92);
      });
    }
  }
}
