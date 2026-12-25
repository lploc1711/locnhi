import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MemberLayout } from '../shared/member-layout/member-layout';
import {
  FruitSliceEvent,
  FruitSliceState,
  GameMode,
  GameScreen,
  createGameState,
  endBladeSwipe,
  pushBladePoint,
  sliceSegment,
  stepSimulation,
} from './fruit-slice-engine';
import { FruitSliceRenderer } from './fruit-slice-renderer';
import { FruitSliceSound } from './fruit-slice-sound';

const BEST_STORAGE_KEY = 'locnhi:fruit-slice:best:v1';

export interface BestScores {
  classic: number;
  zen: number;
  arcade: number;
}

@Component({
  selector: 'app-fruit-slice',
  imports: [MemberLayout, RouterLink],
  templateUrl: './fruit-slice.html',
  styleUrl: './fruit-slice.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FruitSlice implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly sound = inject(FruitSliceSound);

  private readonly stageRef = viewChild<ElementRef<HTMLDivElement>>('stage');
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('gameCanvas');

  readonly lifeSlots = [1, 2, 3];
  readonly mode = signal<GameMode>('classic');
  readonly screen = signal<GameScreen>('menu');
  readonly score = signal(0);
  readonly maxCombo = signal(0);
  readonly fruitsSliced = signal(0);
  readonly lives = signal(3);
  readonly timeLeft = signal(0);
  readonly freezeTimer = signal(0);
  readonly frenzyTimer = signal(0);
  readonly doubleTimer = signal(0);
  readonly isNewBest = signal(false);
  readonly bestScores = signal<BestScores>(this.loadBestScores());

  readonly currentBest = computed(() => this.bestScores()[this.mode()]);
  readonly formattedTime = computed(() => {
    const secs = Math.max(0, Math.ceil(this.timeLeft()));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  });

  private state: FruitSliceState = createGameState('classic', 900, 560, 'menu');
  private readonly renderer = new FruitSliceRenderer();
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private resizeObserver: ResizeObserver | null = null;
  private activePointerId: number | null = null;
  private lastPointer: { x: number; y: number } | null = null;
  private canvasW = 900;
  private canvasH = 560;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopLoop();
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
    });
  }

  ngAfterViewInit(): void {
    this.syncCanvasSize();
    const stage = this.stageRef()?.nativeElement;
    if (stage && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.syncCanvasSize();
        this.drawFrame(this.nowMs());
      });
      this.resizeObserver.observe(stage);
    }
    this.drawFrame(this.nowMs());
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' || event.key === 'p' || event.key === 'P') {
      if (this.screen() === 'playing' || this.screen() === 'paused') {
        event.preventDefault();
        this.togglePause();
      }
    }
  }

  startGame(selectedMode: GameMode): void {
    this.mode.set(selectedMode);
    this.syncCanvasSize();
    this.state = createGameState(selectedMode, this.canvasW, this.canvasH, 'playing');
    this.isNewBest.set(false);
    this.activePointerId = null;
    this.lastPointer = null;
    this.syncHudSignals();
    this.startLoop();
  }

  playAgain(): void {
    this.startGame(this.mode());
  }

  returnToMenu(): void {
    this.stopLoop();
    this.activePointerId = null;
    this.lastPointer = null;
    this.state = createGameState(this.mode(), this.canvasW, this.canvasH, 'menu');
    this.syncHudSignals();
    this.drawFrame(this.nowMs());
  }

  togglePause(): void {
    if (this.screen() === 'playing') {
      this.state.screen = 'paused';
      this.activePointerId = null;
      this.lastPointer = null;
      this.state.bladePoints = [];
      this.syncHudSignals();
      this.drawFrame(this.nowMs());
    } else if (this.screen() === 'paused') {
      this.state.screen = 'playing';
      this.lastFrameMs = this.nowMs();
      this.syncHudSignals();
      this.startLoop();
    }
  }

  protected onPointerDown(event: PointerEvent): void {
    if (this.screen() !== 'playing') return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const canvas = this.canvasRef()?.nativeElement;
    if (canvas) {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Ignore synthetic events without active pointer capture.
      }
    }

    this.activePointerId = event.pointerId;
    const pt = this.localPoint(event);
    this.lastPointer = pt;
    pushBladePoint(this.state, pt.x, pt.y, this.nowMs());
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.screen() !== 'playing' || this.activePointerId !== event.pointerId) return;
    const pt = this.localPoint(event);
    const now = this.nowMs();
    pushBladePoint(this.state, pt.x, pt.y, now);

    if (this.lastPointer) {
      const dist = Math.hypot(pt.x - this.lastPointer.x, pt.y - this.lastPointer.y);
      if (dist >= 16) {
        this.sound.playWhoosh(dist / 36);
      }
      const events = sliceSegment(
        this.state,
        this.lastPointer.x,
        this.lastPointer.y,
        pt.x,
        pt.y,
        now,
      );
      if (events.length > 0) {
        this.handleEvents(events);
        this.syncHudSignals();
      }
    }
    this.lastPointer = pt;
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    this.finishSwipe();
  }

  protected onPointerCancel(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    this.finishSwipe();
  }

  /** Exposed for unit tests to inspect / finish a simulated game cleanly. */
  triggerGameOverForTest(finalScore: number, bestCombo = 3): void {
    this.state.score = finalScore;
    this.state.maxCombo = bestCombo;
    this.state.screen = 'gameover';
    this.handleEvents([{ type: 'gameover', score: finalScore, maxCombo: bestCombo }]);
    this.syncHudSignals();
  }

  private finishSwipe(): void {
    this.activePointerId = null;
    this.lastPointer = null;
    const comboEv = endBladeSwipe(this.state);
    if (comboEv) {
      this.handleEvents([comboEv]);
      this.syncHudSignals();
    }
  }

  private handleEvents(events: FruitSliceEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'slice':
          this.sound.playSlice(ev.count >= 2);
          break;
        case 'combo':
          this.sound.playCombo(ev.count);
          break;
        case 'powerup':
          this.sound.playPowerup(ev.kind);
          break;
        case 'explosion':
          this.sound.playExplosion();
          break;
        case 'miss':
          this.sound.playMiss();
          break;
        case 'gameover':
          this.recordPersonalBest(this.state.mode, ev.score);
          this.sound.playGameOver();
          break;
      }
    }
  }

  private startLoop(): void {
    if (typeof requestAnimationFrame === 'undefined') return;
    this.stopLoop();
    this.lastFrameMs = this.nowMs();
    const tick = () => {
      const now = this.nowMs();
      const dtSec = Math.max(0, Math.min(0.05, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      if (this.state.screen === 'playing' || this.state.flashAlpha > 0.01 || this.state.shakeIntensity > 0.2) {
        const events = stepSimulation(this.state, dtSec, now);
        if (events.length > 0) this.handleEvents(events);
        this.syncHudSignals();
        this.drawFrame(now);
      }

      if (
        this.state.screen === 'playing' ||
        this.state.flashAlpha > 0.01 ||
        this.state.shakeIntensity > 0.2
      ) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private drawFrame(nowMs: number): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const targetW = Math.round(this.canvasW * dpr);
    const targetH = Math.round(this.canvasH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.renderer.render(ctx, this.state, nowMs);
  }

  private syncCanvasSize(): void {
    const stage = this.stageRef()?.nativeElement;
    if (!stage) return;
    const w = Math.max(320, Math.round(stage.clientWidth || 900));
    const h = Math.max(320, Math.round(stage.clientHeight || 560));
    this.canvasW = w;
    this.canvasH = h;
    this.state.width = w;
    this.state.height = h;
  }

  private syncHudSignals(): void {
    this.screen.set(this.state.screen);
    this.score.set(this.state.score);
    this.maxCombo.set(this.state.maxCombo);
    this.fruitsSliced.set(this.state.fruitsSliced);
    this.lives.set(this.state.lives);
    this.timeLeft.set(this.state.timeLeft);
    this.freezeTimer.set(this.state.freezeTimer);
    this.frenzyTimer.set(this.state.frenzyTimer);
    this.doubleTimer.set(this.state.doubleTimer);
  }

  private localPoint(event: PointerEvent): { x: number; y: number } {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private nowMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  private loadBestScores(): BestScores {
    const fallback: BestScores = { classic: 0, zen: 0, arcade: 0 };
    try {
      const raw = localStorage.getItem(BEST_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<BestScores>;
      return {
        classic: typeof parsed.classic === 'number' ? parsed.classic : 0,
        zen: typeof parsed.zen === 'number' ? parsed.zen : 0,
        arcade: typeof parsed.arcade === 'number' ? parsed.arcade : 0,
      };
    } catch {
      return fallback;
    }
  }

  private recordPersonalBest(mode: GameMode, score: number): void {
    const current = this.bestScores();
    if (score > current[mode]) {
      const updated: BestScores = { ...current, [mode]: score };
      this.bestScores.set(updated);
      this.isNewBest.set(true);
      try {
        localStorage.setItem(BEST_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors in restricted environments.
      }
    }
  }
}
