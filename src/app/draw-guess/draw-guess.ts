import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { MemberLayout } from '../shared/member-layout/member-layout';
import {
  type Bilingual,
  type DrawTopic,
  type DrawingRecord,
  type GamePhase,
  type Lang,
  type PunishmentCard,
  ROUND_OPTIONS,
  type RoundOption,
  type SavedFavorite,
  TIMER_OPTIONS,
  TOPIC_PACKS,
  type TimerOption,
  type TopicPack,
  determineWinner,
  drawTopicFromDeck,
  pickRandomPunishment,
} from './draw-guess-data';
import { DrawingCanvas } from './drawing-canvas/drawing-canvas';
import { OnlineRoom } from './online-room/online-room';

const MAX_FAVORITES = 24;

@Component({
  selector: 'app-draw-guess',
  imports: [FormsModule, RouterLink, MemberLayout, DrawingCanvas, OnlineRoom],
  templateUrl: './draw-guess.html',
  styleUrl: './draw-guess.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrawGuess {
  private readonly auth = inject(AuthService);
  private readonly canvas = viewChild(DrawingCanvas);
  private countdownTimer?: ReturnType<typeof setInterval>;
  private celebrationTimer?: ReturnType<typeof setTimeout>;
  private usedTopicIds = new Set<string>();
  private lastPunishmentId?: string;

  protected readonly roundOptions = ROUND_OPTIONS;
  protected readonly timerOptions = TIMER_OPTIONS;
  protected readonly topicPacks = TOPIC_PACKS;

  protected readonly lang = signal<Lang>('vi');
  protected readonly playMode = signal<'online' | 'local'>('online');
  protected readonly onlineActive = signal(false);
  protected readonly player1 = signal('Anh');
  protected readonly player2 = signal('Em');
  protected readonly totalRounds = signal<RoundOption>(6);
  protected readonly timerSeconds = signal<TimerOption>(60);
  protected readonly topicPack = signal<TopicPack>('all');

  protected readonly phase = signal<GamePhase>('setup');
  protected readonly turn = signal(1);
  protected readonly drawerIndex = signal<0 | 1>(0);
  protected readonly scores = signal<[number, number]>([0, 0]);
  protected readonly currentTopic = signal<DrawTopic | null>(null);
  protected readonly topicRevealed = signal(false);
  protected readonly rerollsUsed = signal(0);
  protected readonly peekTopic = signal(false);
  protected readonly secondsLeft = signal(0);
  protected readonly currentDrawingUrl = signal('');
  protected readonly answerRevealed = signal(false);
  protected readonly turnOutcome = signal<'guessed' | 'missed' | null>(null);
  protected readonly currentPunishment = signal<PunishmentCard | null>(null);
  protected readonly celebrating = signal(false);
  protected readonly gallery = signal<DrawingRecord[]>([]);
  protected readonly savedFavorites = signal<SavedFavorite[]>([]);
  protected readonly showFavorites = signal(false);

  protected readonly guesserIndex = computed<0 | 1>(() => (this.drawerIndex() === 0 ? 1 : 0));
  protected readonly playerNames = computed<[string, string]>(() => [
    this.player1().trim() || 'Anh',
    this.player2().trim() || 'Em',
  ]);
  protected readonly drawerName = computed(() => this.playerNames()[this.drawerIndex()]);
  protected readonly guesserName = computed(() => this.playerNames()[this.guesserIndex()]);
  protected readonly winner = computed(() => determineWinner(this.scores()));
  protected readonly favoriteKeys = computed(
    () => new Set(this.savedFavorites().map((item) => item.imageDataUrl + '|' + item.topic.id)),
  );

  constructor() {
    this.restoreFavorites();
    inject(DestroyRef).onDestroy(() => {
      this.stopCountdown();
      clearTimeout(this.celebrationTimer);
    });
  }

  protected t(vi: string, en: string): string {
    return this.lang() === 'vi' ? vi : en;
  }

  protected bi(text: Bilingual): string {
    return text[this.lang()];
  }

  protected toggleLang(): void {
    this.lang.update((current) => (current === 'vi' ? 'en' : 'vi'));
  }

  protected startGame(): void {
    this.stopCountdown();
    clearTimeout(this.celebrationTimer);
    this.player1.set(this.player1().trim() || 'Anh');
    this.player2.set(this.player2().trim() || 'Em');
    this.usedTopicIds = new Set<string>();
    this.lastPunishmentId = undefined;
    this.scores.set([0, 0]);
    this.gallery.set([]);
    this.turn.set(1);
    this.drawerIndex.set(0);
    this.celebrating.set(false);
    this.prepareTurnTopic();
    this.phase.set('handoff');
  }

  protected revealSecretTopic(): void {
    this.topicRevealed.set(true);
  }

  protected rerollTopic(): void {
    if (this.rerollsUsed() >= 1) return;
    this.rerollsUsed.update((n) => n + 1);
    const next = drawTopicFromDeck(this.topicPack(), this.usedTopicIds);
    this.usedTopicIds.add(next.id);
    this.currentTopic.set(next);
  }

  protected startDrawing(): void {
    this.stopCountdown();
    this.peekTopic.set(false);
    this.secondsLeft.set(this.timerSeconds());
    this.phase.set('drawing');
    this.countdownTimer = setInterval(() => {
      const next = this.secondsLeft() - 1;
      if (next <= 0) {
        this.secondsLeft.set(0);
        this.finishDrawing();
        return;
      }
      this.secondsLeft.set(next);
    }, 1000);
  }

  protected togglePeekTopic(): void {
    this.peekTopic.update((v) => !v);
  }

  protected finishDrawing(): void {
    this.stopCountdown();
    this.currentDrawingUrl.set(this.canvas()?.exportImage() ?? '');
    this.answerRevealed.set(false);
    this.turnOutcome.set(null);
    this.currentPunishment.set(null);
    this.celebrating.set(false);
    this.phase.set('guessing');
  }

  protected revealAnswer(): void {
    this.answerRevealed.set(true);
  }

  protected recordOutcome(guessed: boolean): void {
    if (this.turnOutcome() !== null) return;
    const topic = this.currentTopic();
    if (!topic) return;

    let punishment: PunishmentCard | undefined;
    if (guessed) {
      const gIdx = this.guesserIndex();
      this.scores.update(([s0, s1]) => (gIdx === 0 ? [s0 + 1, s1] : [s0, s1 + 1]));
      this.turnOutcome.set('guessed');
      this.celebrating.set(true);
      clearTimeout(this.celebrationTimer);
      this.celebrationTimer = setTimeout(() => this.celebrating.set(false), 1800);
    } else {
      punishment = pickRandomPunishment(this.lastPunishmentId);
      this.lastPunishmentId = punishment.id;
      this.currentPunishment.set(punishment);
      this.turnOutcome.set('missed');
    }

    this.gallery.update((list) => [
      ...list,
      {
        turn: this.turn(),
        drawerIndex: this.drawerIndex(),
        guesserIndex: this.guesserIndex(),
        drawerName: this.drawerName(),
        guesserName: this.guesserName(),
        topic,
        imageDataUrl: this.currentDrawingUrl(),
        guessed,
        punishment,
      },
    ]);
  }

  protected nextTurn(): void {
    clearTimeout(this.celebrationTimer);
    this.celebrating.set(false);
    if (this.turn() >= this.totalRounds()) {
      this.phase.set('gallery');
      return;
    }
    this.turn.update((n) => n + 1);
    this.drawerIndex.update((i) => (i === 0 ? 1 : 0));
    this.prepareTurnTopic();
    this.phase.set('handoff');
  }

  protected isFavorited(record: DrawingRecord): boolean {
    return this.favoriteKeys().has(record.imageDataUrl + '|' + record.topic.id);
  }

  protected toggleFavorite(record: DrawingRecord): void {
    const key = record.imageDataUrl + '|' + record.topic.id;
    if (this.favoriteKeys().has(key)) {
      this.savedFavorites.update((list) =>
        list.filter((item) => item.imageDataUrl + '|' + item.topic.id !== key),
      );
    } else {
      const next: SavedFavorite = {
        id: `fav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        savedAt: Date.now(),
        drawerName: record.drawerName,
        topic: record.topic,
        imageDataUrl: record.imageDataUrl,
      };
      this.savedFavorites.update((list) => [next, ...list].slice(0, MAX_FAVORITES));
    }
    this.persistFavorites();
  }

  protected removeFavorite(id: string): void {
    this.savedFavorites.update((list) => list.filter((item) => item.id !== id));
    this.persistFavorites();
  }

  protected downloadDrawing(item: { topic: DrawTopic; imageDataUrl: string }): void {
    if (!item.imageDataUrl) return;
    try {
      const link = document.createElement('a');
      link.href = item.imageDataUrl;
      link.download = `draw-guess-${item.topic.id}.png`;
      link.click();
    } catch {
      // Ignore download errors in headless environments.
    }
  }

  protected playAgain(): void {
    this.stopCountdown();
    clearTimeout(this.celebrationTimer);
    this.celebrating.set(false);
    this.phase.set('setup');
  }

  private prepareTurnTopic(): void {
    const topic = drawTopicFromDeck(this.topicPack(), this.usedTopicIds);
    this.usedTopicIds.add(topic.id);
    this.currentTopic.set(topic);
    this.topicRevealed.set(false);
    this.rerollsUsed.set(0);
  }

  private stopCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = undefined;
    }
  }

  private storageKey(): string {
    const uid = this.auth.user()?.uid ?? '';
    return `locnhi:draw-guess:favorites:${uid || 'guest'}`;
  }

  private restoreFavorites(): void {
    try {
      const raw = localStorage.getItem(this.storageKey());
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const valid = parsed
        .filter(
          (item): item is SavedFavorite =>
            !!item &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            typeof item.drawerName === 'string' &&
            typeof item.imageDataUrl === 'string' &&
            !!item.topic &&
            typeof item.topic.text?.vi === 'string' &&
            typeof item.topic.text?.en === 'string',
        )
        .slice(0, MAX_FAVORITES);
      this.savedFavorites.set(valid);
    } catch {
      // Ignore malformed or unavailable storage.
    }
  }

  private persistFavorites(): void {
    try {
      localStorage.setItem(this.storageKey(), JSON.stringify(this.savedFavorites()));
    } catch {
      // Ignore quota or restricted storage failures.
    }
  }
}
