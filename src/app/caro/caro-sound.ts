import { Injectable, signal } from '@angular/core';
import { Mark } from './caro-engine';

@Injectable({ providedIn: 'root' })
export class CaroSound {
  private ctx: AudioContext | null = null;
  readonly muted = signal(false);

  toggleMute(): void {
    this.muted.update(m => !m);
  }

  playPlace(mark: Mark): void {
    const freq = mark === 'X' ? 520 : 390;
    this.playTone(freq, 0.06, 'triangle', 0.14);
  }

  playUndo(): void {
    this.playTone(310, 0.05, 'sine', 0.1);
    this.playTone(250, 0.06, 'sine', 0.09, 0.035);
  }

  playInvalid(): void {
    this.playTone(190, 0.09, 'sawtooth', 0.06);
  }

  playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 0.16, 'triangle', 0.15, idx * 0.085);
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
