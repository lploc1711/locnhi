import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import {
  type Bilingual,
  DRAW_ROOM_CODE,
  type Lang,
  type OnlineGalleryEntry,
  type OnlineRoomPublic,
  type OnlineRoomSecret,
  ROUND_OPTIONS,
  type RoundOption,
  type SavedFavorite,
  TIMER_OPTIONS,
  TOPIC_PACKS,
  type TimerOption,
  type TopicPack,
  determineWinner,
  drawTopicFromDeck,
  findPunishmentById,
  findTopicById,
  pickRandomPunishment,
} from '../draw-guess-data';
import { DrawGuessRoomService } from '../draw-guess-room.service';
import { DrawingCanvas } from '../drawing-canvas/drawing-canvas';

const MAX_FAVORITES = 24;

@Component({
  selector: 'app-online-room',
  imports: [FormsModule, DrawingCanvas],
  templateUrl: './online-room.html',
  styleUrl: './online-room.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnlineRoom {
  readonly lang = input.required<Lang>();
  readonly activeChange = output<boolean>();

  private readonly auth = inject(AuthService);
  private readonly rooms = inject(DrawGuessRoomService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly canvas = viewChild(DrawingCanvas);

  private stopPublic?: () => void;
  private stopSecret?: () => void;
  private countdownTimer?: ReturnType<typeof setInterval>;
  private generation = 0;
  private assigningTurn = 0;
  private activeTimerTurn = 0;
  private lastPunishmentId?: string;

  protected readonly roundOptions = ROUND_OPTIONS;
  protected readonly timerOptions = TIMER_OPTIONS;
  protected readonly topicPacks = TOPIC_PACKS;

  protected readonly hostName = signal('Anh');
  protected readonly guestName = signal('Em');
  protected readonly rounds = signal<RoundOption>(6);
  protected readonly timer = signal<TimerOption>(60);
  protected readonly pack = signal<TopicPack>('all');
  protected readonly joinCode = signal('');

  protected readonly online = signal(false);
  protected readonly busy = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  protected readonly code = signal('');
  protected readonly room = signal<OnlineRoomPublic | null>(null);
  protected readonly secret = signal<OnlineRoomSecret | null>(null);
  protected readonly guessInput = signal('');
  protected readonly secondsLeft = signal(0);
  protected readonly savedFavorites = signal<SavedFavorite[]>([]);

  protected readonly uid = computed(() => this.auth.user()?.uid ?? '');
  protected readonly mySeat = computed<0 | 1 | null>(() => {
    const room = this.room();
    const uid = this.uid();
    if (!room || !uid) return null;
    if (room.host.uid === uid) return 0;
    if (room.guest?.uid === uid) return 1;
    return null;
  });
  protected readonly isHost = computed(() => this.mySeat() === 0);
  protected readonly isDrawer = computed(() => {
    const room = this.room();
    const seat = this.mySeat();
    return !!room && seat !== null && room.drawerSeat === seat;
  });
  protected readonly drawerName = computed(() => {
    const room = this.room();
    if (!room) return '';
    return room.drawerSeat === 0 ? room.host.name : (room.guest?.name ?? 'Em');
  });
  protected readonly guesserName = computed(() => {
    const room = this.room();
    if (!room) return '';
    return room.drawerSeat === 0 ? (room.guest?.name ?? 'Em') : room.host.name;
  });
  protected readonly secretTopic = computed(() => {
    const room = this.room();
    const sec = this.secret();
    if (!room || !sec || sec.turn !== room.turn) return null;
    return findTopicById(sec.topicId);
  });
  protected readonly revealedTopic = computed(() => findTopicById(this.room()?.revealedTopicId));
  protected readonly punishment = computed(() => findPunishmentById(this.room()?.punishmentId));
  protected readonly galleryEntries = computed(() => {
    const map = this.room()?.gallery;
    if (!map) return [];
    return Object.values(map).sort((a, b) => a.turn - b.turn);
  });
  protected readonly winner = computed(() => {
    const scores = this.room()?.scores;
    return scores ? determineWinner([scores[0] ?? 0, scores[1] ?? 0]) : 'tie';
  });
  protected readonly favoriteKeys = computed(
    () => new Set(this.savedFavorites().map((item) => item.imageDataUrl + '|' + item.topic.id)),
  );

  constructor() {
    this.restoreFavorites();
    const stopConn = this.rooms.connection((status) => this.online.set(status));
    const sub = this.route.queryParamMap.subscribe((params) => {
      const code = params.get('room') ?? '';
      if (!code) {
        this.resetRoom();
        return;
      }
      if (code !== this.code()) void this.openRoom(code);
    });

    effect(() => {
      this.activeChange.emit(!!this.code());
    });

    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      this.stopPublic?.();
      this.stopSecret?.();
      this.stopCountdown();
      stopConn();
      sub.unsubscribe();
    });
  }

  protected t(vi: string, en: string): string {
    return this.lang() === 'vi' ? vi : en;
  }

  protected bi(text: Bilingual): string {
    return text[this.lang()];
  }

  protected async createRoom(): Promise<void> {
    if (this.busy() || !this.online()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const name = this.hostName().trim() || 'Anh';
      const code = await this.rooms.createRoom(this.uid(), name, {
        rounds: this.rounds(),
        timer: this.timer(),
        pack: this.pack(),
      });
      await this.router.navigate([], { relativeTo: this.route, queryParams: { room: code } });
    } catch {
      this.error.set(this.t('Không tạo được phòng. Thử lại nhé!', 'Could not create room. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async joinByCode(): Promise<void> {
    const code = this.joinCode().trim().toLowerCase();
    if (!DRAW_ROOM_CODE.test(code)) {
      this.error.set(
        this.t(
          'Mã phòng gồm 24 ký tự. Bạn cũng có thể mở trực tiếp liên kết mời.',
          'Room codes are 24 characters. You can also open the invite link directly.',
        ),
      );
      return;
    }
    this.error.set('');
    await this.router.navigate([], { relativeTo: this.route, queryParams: { room: code } });
  }

  protected inviteUrl(): string {
    const url = new URL(location.href);
    url.search = new URLSearchParams({ room: this.code() }).toString();
    url.hash = '';
    return url.href;
  }

  protected async copyInvite(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.inviteUrl());
      this.notice.set(this.t('Đã sao chép liên kết mời!', 'Invite link copied!'));
    } catch {
      this.notice.set(this.t('Hãy sao chép liên kết ở ô bên trên.', 'Copy the link from the box above.'));
    }
  }

  protected async startMatch(): Promise<void> {
    const room = this.room();
    if (!room || !this.isHost() || !room.guest || this.saving() || !this.online()) return;
    this.saving.set(true);
    this.error.set('');
    try {
      await this.rooms.startMatch(this.code(), room.settings);
    } catch {
      this.error.set(this.t('Không bắt đầu được ván. Thử lại nhé!', 'Could not start match.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async rerollTopic(): Promise<void> {
    const room = this.room();
    if (!room || !this.isDrawer() || room.rerollsUsed >= 1 || this.saving() || !this.online()) return;
    this.saving.set(true);
    this.error.set('');
    try {
      const used = new Set(Object.keys(room.usedTopics ?? {}));
      const next = drawTopicFromDeck(room.settings.pack, used);
      await this.rooms.setSecretTopic(this.code(), room.turn, next.id, true);
    } catch {
      this.error.set(this.t('Chưa đổi được từ. Thử lại nhé!', 'Could not reroll topic.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async sendDrawing(): Promise<void> {
    const room = this.room();
    if (!room || !this.isDrawer() || room.stage !== 'drawing' || this.saving() || !this.online()) {
      return;
    }
    this.stopCountdown();
    this.saving.set(true);
    this.error.set('');
    try {
      const imageUrl = this.canvas()?.exportImage() ?? '';
      await this.rooms.sendDrawing(this.code(), imageUrl);
    } catch {
      this.error.set(this.t('Chưa gửi được tranh. Thử lại nhé!', 'Could not send drawing.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async lockInGuess(): Promise<void> {
    const room = this.room();
    const text = this.guessInput().trim();
    if (!room || this.isDrawer() || room.stage !== 'guessing' || !text || this.saving() || !this.online()) {
      return;
    }
    this.saving.set(true);
    this.error.set('');
    try {
      await this.rooms.lockInGuess(this.code(), text);
      this.guessInput.set('');
    } catch {
      this.error.set(this.t('Chưa gửi được đáp án. Thử lại nhé!', 'Could not lock in guess.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async revealAnswer(): Promise<void> {
    const room = this.room();
    const topic = this.secretTopic();
    if (!room || !this.isDrawer() || !room.guessText || !topic || this.saving() || !this.online()) {
      return;
    }
    this.saving.set(true);
    this.error.set('');
    try {
      await this.rooms.revealAnswer(this.code(), topic.id);
    } catch {
      this.error.set(this.t('Chưa mở được đáp án.', 'Could not reveal answer.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async confirmOutcome(guessed: boolean): Promise<void> {
    const room = this.room();
    const topic = this.revealedTopic();
    if (!room || !this.isDrawer() || room.stage !== 'revealed' || !topic || this.saving() || !this.online()) {
      return;
    }
    this.saving.set(true);
    this.error.set('');
    try {
      const guesserSeat: 0 | 1 = room.drawerSeat === 0 ? 1 : 0;
      const nextScores = {
        0: (room.scores[0] ?? 0) + (guessed && guesserSeat === 0 ? 1 : 0),
        1: (room.scores[1] ?? 0) + (guessed && guesserSeat === 1 ? 1 : 0),
      };
      const punishment = guessed ? undefined : pickRandomPunishment(this.lastPunishmentId);
      if (punishment) this.lastPunishmentId = punishment.id;

      const entry: OnlineGalleryEntry = {
        turn: room.turn,
        drawerSeat: room.drawerSeat,
        drawerName: this.drawerName(),
        guesserName: this.guesserName(),
        topicId: topic.id,
        guessText: room.guessText ?? '',
        imageDataUrl: room.drawingUrl ?? '',
        guessed,
        ...(punishment ? { punishmentId: punishment.id } : {}),
      };
      await this.rooms.confirmOutcome(this.code(), entry, nextScores);
    } catch {
      this.error.set(this.t('Chưa lưu được kết quả.', 'Could not save outcome.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async nextTurn(): Promise<void> {
    const room = this.room();
    if (!room || room.stage !== 'scored' || this.saving() || !this.online()) return;
    this.saving.set(true);
    this.error.set('');
    try {
      const finished = room.turn >= room.settings.rounds;
      const nextSeat: 0 | 1 = room.drawerSeat === 0 ? 1 : 0;
      await this.rooms.nextTurn(this.code(), finished, room.turn + 1, nextSeat);
    } catch {
      this.error.set(this.t('Chưa chuyển lượt được.', 'Could not advance turn.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected leaveRoom(): void {
    this.error.set('');
    this.notice.set('');
    void this.router.navigate([], { relativeTo: this.route, queryParams: { room: null } });
  }

  protected topicFor(id: string): ReturnType<typeof findTopicById> {
    return findTopicById(id);
  }

  protected punishmentFor(id: string | undefined): ReturnType<typeof findPunishmentById> {
    return findPunishmentById(id);
  }

  protected isFavorited(entry: OnlineGalleryEntry): boolean {
    return this.favoriteKeys().has(entry.imageDataUrl + '|' + entry.topicId);
  }

  protected toggleFavorite(entry: OnlineGalleryEntry): void {
    const topic = findTopicById(entry.topicId);
    if (!topic) return;
    const key = entry.imageDataUrl + '|' + entry.topicId;
    if (this.favoriteKeys().has(key)) {
      this.savedFavorites.update((list) =>
        list.filter((item) => item.imageDataUrl + '|' + item.topic.id !== key),
      );
    } else {
      const next: SavedFavorite = {
        id: `fav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        savedAt: Date.now(),
        drawerName: entry.drawerName,
        topic,
        imageDataUrl: entry.imageDataUrl,
      };
      this.savedFavorites.update((list) => [next, ...list].slice(0, MAX_FAVORITES));
    }
    this.persistFavorites();
  }

  protected downloadDrawing(entry: OnlineGalleryEntry): void {
    if (!entry.imageDataUrl) return;
    try {
      const link = document.createElement('a');
      link.href = entry.imageDataUrl;
      link.download = `draw-guess-${entry.topicId}.png`;
      link.click();
    } catch {
      // Ignore download errors in headless environments.
    }
  }

  private resetRoom(): void {
    this.generation++;
    this.stopPublic?.();
    this.stopSecret?.();
    this.stopPublic = undefined;
    this.stopSecret = undefined;
    this.stopCountdown();
    this.assigningTurn = 0;
    this.activeTimerTurn = 0;
    this.code.set('');
    this.room.set(null);
    this.secret.set(null);
    this.guessInput.set('');
    this.busy.set(false);
    this.saving.set(false);
  }

  private async openRoom(code: string): Promise<void> {
    this.resetRoom();
    this.error.set('');
    this.notice.set('');
    if (!DRAW_ROOM_CODE.test(code)) {
      this.error.set(this.t('Liên kết phòng không hợp lệ.', 'Invalid room link.'));
      return;
    }
    const gen = this.generation;
    this.busy.set(true);
    try {
      const name = this.guestName().trim() || 'Em';
      await this.rooms.joinRoom(code, this.uid(), name);
      if (gen !== this.generation) return;

      this.stopPublic = this.rooms.watchPublic(
        code,
        (room) => {
          if (gen !== this.generation) return;
          this.code.set(code);
          this.room.set(room);
          this.busy.set(false);
          if (!room) {
            this.error.set(this.t('Không tìm thấy phòng này.', 'Room not found.'));
            return;
          }
          this.syncTurnLifecycle(code, room, gen);
        },
        () => {
          if (gen !== this.generation) return;
          this.busy.set(false);
          this.error.set(this.t('Không đọc được dữ liệu phòng.', 'Could not read room data.'));
        },
      );
    } catch {
      if (gen !== this.generation) return;
      this.busy.set(false);
      this.error.set(
        this.t(
          'Không thể tham gia phòng. Phòng không tồn tại hoặc đã đủ 2 người.',
          'Could not join room. It may not exist or already has two players.',
        ),
      );
    }
  }

  private syncTurnLifecycle(code: string, room: OnlineRoomPublic, gen: number): void {
    const uid = this.uid();
    const drawerUid = room.drawerSeat === 0 ? room.host.uid : room.guest?.uid;
    const isDrawerNow = room.status === 'playing' && !!uid && drawerUid === uid;

    if (isDrawerNow && !this.stopSecret) {
      this.stopSecret = this.rooms.watchSecret(code, (sec) => {
        if (gen !== this.generation) return;
        this.secret.set(sec);
        const current = this.room();
        if (
          current &&
          current.status === 'playing' &&
          current.stage === 'drawing' &&
          (!sec || sec.turn !== current.turn) &&
          this.assigningTurn !== current.turn
        ) {
          this.assigningTurn = current.turn;
          const used = new Set(Object.keys(current.usedTopics ?? {}));
          const topic = drawTopicFromDeck(current.settings.pack, used);
          void this.rooms.setSecretTopic(code, current.turn, topic.id, false).catch(() => {
            this.assigningTurn = 0;
          });
        }
      });
    } else if (!isDrawerNow && this.stopSecret) {
      this.stopSecret();
      this.stopSecret = undefined;
      this.secret.set(null);
    }

    if (room.status === 'playing' && room.stage === 'drawing') {
      if (this.activeTimerTurn !== room.turn) {
        this.activeTimerTurn = room.turn;
        this.startCountdown(room.settings.timer, isDrawerNow);
      }
    } else {
      this.activeTimerTurn = 0;
      this.stopCountdown();
    }
  }

  private startCountdown(seconds: number, autoSendOnExpiry: boolean): void {
    this.stopCountdown();
    this.secondsLeft.set(seconds);
    this.countdownTimer = setInterval(() => {
      const next = this.secondsLeft() - 1;
      if (next <= 0) {
        this.secondsLeft.set(0);
        this.stopCountdown();
        if (autoSendOnExpiry) void this.sendDrawing();
        return;
      }
      this.secondsLeft.set(next);
    }, 1000);
  }

  private stopCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = undefined;
    }
  }

  private storageKey(): string {
    return `locnhi:draw-guess:favorites:${this.uid() || 'guest'}`;
  }

  private restoreFavorites(): void {
    try {
      const raw = localStorage.getItem(this.storageKey());
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      this.savedFavorites.set(parsed.slice(0, MAX_FAVORITES));
    } catch {
      // Ignore unavailable storage.
    }
  }

  private persistFavorites(): void {
    try {
      localStorage.setItem(this.storageKey(), JSON.stringify(this.savedFavorites()));
    } catch {
      // Ignore storage quota errors.
    }
  }
}
