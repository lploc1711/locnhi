import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class OAnQuanSound {
  private ctx: AudioContext | null = null;
  readonly muted = signal(false);

  toggleMute(): void {
    this.muted.update(m => !m);
  }

  playPickup(): void {
    this.playTone(320, 0.045, 'triangle', 0.14);
  }

  playDrop(stepOffset = 0): void {
    const freq = 430 + (stepOffset % 5) * 28;
    this.playTone(freq, 0.04, 'sine', 0.12);
  }

  playCapture(isChain = false): void {
    const base = isChain ? 640 : 520;
    this.playTone(base, 0.09, 'triangle', 0.18);
    this.playTone(base * 1.25, 0.12, 'sine', 0.14, 0.055);
  }

  playStop(): void {
    this.playTone(210, 0.08, 'sine', 0.1);
  }

  playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 0.14, 'triangle', 0.14, idx * 0.08);
    });
  }

  private getContext(): AudioContext | null {
    if (this.muted() || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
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
