import { Injectable, signal } from '@angular/core';
import { SpecialKind } from './fruit-slice-engine';

@Injectable({ providedIn: 'root' })
export class FruitSliceSound {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastWhooshMs = 0;

  readonly muted = signal(false);

  toggleMute(): void {
    this.muted.update(m => !m);
  }

  playWhoosh(speed = 1): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastWhooshMs < 110) return;
    this.lastWhooshMs = nowMs;

    const ctx = this.getContext();
    const buf = this.getNoiseBuffer(ctx);
    if (!ctx || !buf) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    const startFreq = Math.min(2600, 1200 + speed * 420);
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.min(5400, startFreq * 2.4), now + 0.12);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.14);
  }

  playSlice(heavy = false): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Wet low-pass noise burst
    const buf = this.getNoiseBuffer(ctx);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(heavy ? 1850 : 1450, now);
      lp.frequency.exponentialRampToValueAtTime(340, now + 0.11);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.18, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      src.connect(lp);
      lp.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.13);
    }

    // Crisp pitch pop
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 540 : 460, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);

    oGain.gain.setValueAtTime(0.14, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playCombo(count: number): void {
    const base = 440 * Math.pow(1.09, Math.min(8, Math.max(0, count - 3)));
    const ratios = [1, 1.25, 1.5];
    ratios.forEach((r, idx) => {
      this.playTone(base * r, 0.2, 'triangle', 0.15, idx * 0.055);
    });
  }

  playPowerup(kind: SpecialKind): void {
    const notes =
      kind === 'freeze'
        ? [880, 1108, 1320]
        : kind === 'frenzy'
          ? [330, 440, 660, 880]
          : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.playTone(f, 0.18, 'sine', 0.13, i * 0.05));
  }

  playExplosion(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Low-frequency rumble
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    oGain.gain.setValueAtTime(0.26, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);

    // Filtered noise blast
    const buf = this.getNoiseBuffer(ctx);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1100, now);
      lp.frequency.exponentialRampToValueAtTime(120, now + 0.45);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.32, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      src.connect(lp);
      lp.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.5);
    }
  }

  playMiss(): void {
    this.playTone(230, 0.14, 'sine', 0.11);
    this.playTone(165, 0.18, 'sine', 0.1, 0.07);
  }

  playGameOver(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => this.playTone(f, 0.22, 'triangle', 0.13, i * 0.11));
  }

  private getContext(): AudioContext | null {
    if (this.muted() || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext | null): AudioBuffer | null {
    if (!ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }
}
