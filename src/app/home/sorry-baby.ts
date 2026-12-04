import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';

interface FloatingHeart {
  id: number;
  left: number;
  size: number;
  sway: number;
  delay: number;
  symbol: string;
}

@Component({
  selector: 'app-sorry-baby',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sorry-baby.html',
  styleUrl: './sorry-baby.scss',
})
export class SorryBaby {
  readonly opened = signal(false);
  readonly revealed = signal(false);
  readonly hugged = signal(false);
  readonly hearts = signal<FloatingHeart[]>([]);
  private readonly letter = viewChild<ElementRef<HTMLElement>>('letter');
  private readonly destroyRef = inject(DestroyRef);
  private timer?: ReturnType<typeof setTimeout>;
  private nextHeartId = 0;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.timer));
  }

  openLetter(): void {
    if (this.opened()) return;
    this.opened.set(true);
    this.timer = setTimeout(
      () => {
        this.revealed.set(true);
        // Wait for Angular to reveal the letter before moving keyboard focus.
        this.timer = setTimeout(() => {
          const letter = this.letter()?.nativeElement;
          letter?.focus({ preventScroll: true });
          letter?.scrollIntoView({
            behavior: this.reducedMotion() ? 'instant' : 'smooth',
            block: 'start',
          });
        });
      },
      this.reducedMotion() ? 0 : 700,
    );
  }

  sendHug(): void {
    this.hugged.set(true);
    if (this.reducedMotion()) return;
    this.hearts.set(
      Array.from({ length: 14 }, (_, index) => ({
        id: this.nextHeartId++,
        left: 15 + Math.random() * 70,
        size: 18 + Math.random() * 20,
        sway: Math.random() * 100 - 50,
        delay: index * 0.055,
        symbol: index % 3 === 0 ? '♡' : '♥',
      })),
    );
  }

  removeHeart(id: number): void {
    this.hearts.update((hearts) => hearts.filter((heart) => heart.id !== id));
  }

  private reducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
}
