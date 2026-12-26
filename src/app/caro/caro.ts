import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PartyConnection } from '../couple-party/party-connection';
import { PARTY_ROOM_CODE } from '../couple-party/party-room-code';
import { MemberLayout } from '../shared/member-layout/member-layout';
import { OnlineRoomPanel } from '../shared/online-room-panel/online-room-panel';
import { CaroBoard } from './caro-board';
import {
  AiDifficulty,
  CaroState,
  Coord,
  GameMode,
  Mark,
  RuleMode,
  applyMove,
  buildOnlineCaroState,
  canPlace,
  chooseBestAiMove,
  createInitialState,
  otherMark,
  undoMoves,
} from './caro-engine';
import { CaroRules } from './caro-rules';
import { CaroSound } from './caro-sound';

const AI_THINK_DELAY_MS = 320;

const DIFFICULTY_LABELS: Record<AiDifficulty, string> = {
  easy: 'Dễ',
  medium: 'Thường',
  hard: 'Khó',
};

interface OnlineCaroState {
  stage: 'playing' | 'finished';
  blockTwoEnds: boolean;
  firstSeat: 0 | 1;
  turn: 0 | 1;
  seat: 0 | 1;
  moves: { x: number; y: number; seat: 0 | 1 }[];
  lastMove: { x: number; y: number; seat: 0 | 1 } | null;
  winner: 0 | 1 | -1 | null;
  winLine: Coord[];
  reason: 'five-in-a-row' | 'resign' | 'draw-agreed' | null;
  drawOffer: 0 | 1 | null;
  undoRequest: 0 | 1 | null;
}

@Component({
  selector: 'app-caro',
  imports: [MemberLayout, RouterLink, CaroBoard, CaroRules, OnlineRoomPanel],
  providers: [PartyConnection],
  templateUrl: './caro.html',
  styleUrl: './caro.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Caro {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly connection = inject(PartyConnection);
  readonly sound = inject(CaroSound);

  readonly mode = signal<GameMode>('ai');
  readonly difficulty = signal<AiDifficulty>('medium');
  readonly ruleMode = signal<RuleMode>('blocked-ends');
  readonly confirmPlacement = signal(false);
  readonly showRules = signal(false);
  readonly isAiThinking = signal(false);
  readonly confirmResign = signal(false);
  readonly seriesScore = signal<{ X: number; O: number }>({ X: 0, O: 0 });
  readonly startingPlayer = signal<Mark>('X');
  readonly state = signal<CaroState>(createInitialState('blocked-ends', 'X'));

  private readonly pendingMoveCount = signal<number | null>(null);
  private displayedCode = this.route.snapshot.queryParamMap.get('room') ?? '';
  private aiTimer: ReturnType<typeof setTimeout> | null = null;
  private lastOnlineKey = '';
  private lastOnlineMoveCount = 0;
  private lastOnlineStage: 'playing' | 'finished' | null = null;

  readonly onlineRoom = computed(() => this.connection.room());
  readonly online = computed(() => this.connection.status() === 'online');
  readonly isOnlineCaro = computed(() => {
    const room = this.onlineRoom();
    return this.mode() === 'online' && !!room && room.game === 'caro';
  });
  readonly onlineState = computed<OnlineCaroState | null>(() => {
    const room = this.onlineRoom();
    if (!this.isOnlineCaro() || !room?.state) return null;
    return room.state as OnlineCaroState;
  });
  readonly onlineSettings = computed(() => {
    const raw = this.onlineRoom()?.settings as { blockTwoEnds?: boolean } | undefined;
    return { blockTwoEnds: raw?.blockTwoEnds ?? true };
  });
  readonly onlinePlaying = computed(() => {
    const room = this.onlineRoom();
    return (
      this.isOnlineCaro() &&
      !!room &&
      (room.phase === 'PLAYING' || room.phase === 'RESULTS') &&
      !!this.onlineState()
    );
  });
  readonly showBoard = computed(() =>
    this.mode() === 'online' ? this.onlinePlaying() : true,
  );

  readonly activeState = computed<CaroState>(() => {
    if (this.mode() !== 'online') return this.state();
    const st = this.onlineState();
    if (!st) return createInitialState(this.onlineSettings().blockTwoEnds ? 'blocked-ends' : 'freestyle', 'X');
    const rule: RuleMode = st.blockTwoEnds ? 'blocked-ends' : 'freestyle';
    const starter: Mark = st.firstSeat === 0 ? 'X' : 'O';
    const turn: Mark = st.turn === 0 ? 'X' : 'O';
    const winner: Mark | null = st.winner === 0 ? 'X' : st.winner === 1 ? 'O' : null;
    return buildOnlineCaroState(st.moves, rule, starter, turn, winner, st.winLine ?? []);
  });

  readonly p1Label = computed(() => {
    if (this.mode() === 'online') {
      const room = this.onlineRoom();
      const base = room?.players[0]?.name ?? 'Chủ phòng';
      return `${base}${room?.seat === 0 ? ' (bạn)' : ''} · X`;
    }
    return this.mode() === 'ai' ? 'Bạn (X)' : 'Người chơi 1 (X)';
  });

  readonly p2Label = computed(() => {
    if (this.mode() === 'online') {
      const room = this.onlineRoom();
      const base = room?.players[1]?.name ?? 'Người ấy';
      return `${base}${room?.seat === 1 ? ' (bạn)' : ''} · O`;
    }
    return this.mode() === 'ai' ? `Máy · ${DIFFICULTY_LABELS[this.difficulty()]}` : 'Người chơi 2 (O)';
  });

  readonly xCount = computed(() => this.activeState().moves.filter(m => m.mark === 'X').length);
  readonly oCount = computed(() => this.activeState().moves.filter(m => m.mark === 'O').length);

  readonly isHumanTurn = computed(() => {
    if (this.mode() === 'online') {
      const room = this.onlineRoom();
      const st = this.onlineState();
      return (
        this.online() &&
        !!room &&
        room.phase === 'PLAYING' &&
        !!st &&
        st.stage === 'playing' &&
        st.turn === room.seat &&
        this.pendingMoveCount() === null
      );
    }
    const s = this.state();
    if (s.winner !== null || this.isAiThinking()) return false;
    return this.mode() === 'pvp' || s.currentTurn === 'X';
  });

  readonly canUndo = computed(() => this.mode() !== 'online' && this.state().moves.length > 0 && !this.isAiThinking());

  readonly canRequestUndo = computed(() => {
    const room = this.onlineRoom();
    const st = this.onlineState();
    return (
      !!room &&
      !!st &&
      room.phase === 'PLAYING' &&
      st.stage === 'playing' &&
      st.moves.length > 0 &&
      st.lastMove?.seat === room.seat &&
      st.turn !== room.seat &&
      st.undoRequest === null &&
      this.online()
    );
  });

  readonly canOfferDraw = computed(() => {
    const room = this.onlineRoom();
    const st = this.onlineState();
    return (
      !!room &&
      !!st &&
      room.phase === 'PLAYING' &&
      st.stage === 'playing' &&
      st.drawOffer === null &&
      this.online()
    );
  });

  readonly incomingUndo = computed(() => {
    const room = this.onlineRoom();
    const st = this.onlineState();
    return !!room && !!st && st.stage === 'playing' && st.undoRequest === 1 - room.seat;
  });

  readonly incomingDraw = computed(() => {
    const room = this.onlineRoom();
    const st = this.onlineState();
    return !!room && !!st && st.stage === 'playing' && st.drawOffer === 1 - room.seat;
  });

  readonly winnerBanner = computed(() => {
    if (this.mode() === 'online') {
      const st = this.onlineState();
      if (!st || st.stage !== 'finished') return '';
      if (st.winner === -1) return 'Hai bạn đã đồng ý hòa! ♥';
      const label = st.winner === 0 ? this.p1Label() : this.p2Label();
      return st.reason === 'resign' ? `${label} thắng (đối phương đầu hàng).` : `${label} chiến thắng! ♥`;
    }
    const w = this.state().winner;
    if (!w) return '';
    if (w === 'X') return this.mode() === 'ai' ? 'Bạn chiến thắng! 🎉' : 'Người chơi 1 (X) chiến thắng!';
    return this.mode() === 'ai'
      ? `Máy (${DIFFICULTY_LABELS[this.difficulty()]}) chiến thắng!`
      : 'Người chơi 2 (O) chiến thắng!';
  });

  readonly statusMessage = computed(() => {
    if (this.mode() === 'online') {
      const room = this.onlineRoom();
      const st = this.onlineState();
      if (!room || !st) return '';
      if (st.stage === 'finished') return this.winnerBanner();
      const ruleText = st.blockTwoEnds ? 'Chặn 2 đầu' : 'Tự do';
      if (st.turn === room.seat) {
        return `Đến lượt bạn (${room.seat === 0 ? 'X' : 'O'}) · ${ruleText}`;
      }
      const waitLabel = st.turn === 0 ? this.p1Label() : this.p2Label();
      return `Đang chờ ${waitLabel} đi quân…`;
    }
    const s = this.state();
    if (s.winner) return this.winnerBanner();
    if (this.isAiThinking()) return 'Máy đang tính nước đi...';
    if (s.moves.length === 0) {
      return `Ván mới (${s.ruleMode === 'blocked-ends' ? 'Chặn 2 đầu' : 'Tự do'}) · ${
        s.currentTurn === 'X' ? this.p1Label() : this.p2Label()
      } đi trước.`;
    }
    return `Tới lượt ${s.currentTurn === 'X' ? this.p1Label() : this.p2Label()}`;
  });

  constructor() {
    if (PARTY_ROOM_CODE.test(this.displayedCode)) {
      this.mode.set('online');
      void this.connection.open(this.displayedCode);
    }

    effect(() => {
      const room = this.onlineRoom();
      if (this.mode() === 'online' && room && room.room !== this.displayedCode) {
        this.updateUrl(room.room);
      }
    });

    effect(() => {
      this.connection.error();
      this.pendingMoveCount.set(null);
    });

    effect(() => {
      if (this.mode() !== 'online') {
        this.lastOnlineKey = '';
        this.lastOnlineMoveCount = 0;
        this.lastOnlineStage = null;
        return;
      }
      const room = this.onlineRoom();
      const st = this.onlineState();
      if (!room || !st) return;
      const key = `${room.room}:${room.round}`;
      if (key !== this.lastOnlineKey) {
        this.lastOnlineKey = key;
        this.lastOnlineMoveCount = st.moves.length;
        this.lastOnlineStage = st.stage;
        this.pendingMoveCount.set(null);
        this.confirmResign.set(false);
        return;
      }
      if (st.moves.length !== this.lastOnlineMoveCount) {
        if (st.moves.length > this.lastOnlineMoveCount && st.lastMove && st.lastMove.seat !== room.seat) {
          this.sound.playPlace(st.lastMove.seat === 0 ? 'X' : 'O');
        }
        this.lastOnlineMoveCount = st.moves.length;
        this.pendingMoveCount.set(null);
      }
      if (st.stage === 'finished' && this.lastOnlineStage === 'playing') {
        this.confirmResign.set(false);
        if (st.winner === 0) this.recordWin('X');
        else if (st.winner === 1) this.recordWin('O');
        this.sound.playWin();
      }
      this.lastOnlineStage = st.stage;
    });

    this.destroyRef.onDestroy(() => this.clearAiTimer());
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if ((event.key === 'z' || event.key === 'Z') && !event.altKey) {
      if (this.canUndo()) {
        event.preventDefault();
        this.undo();
      }
    }
  }

  setMode(nextMode: GameMode): void {
    if (this.mode() === nextMode) return;
    this.clearAiTimer();
    this.isAiThinking.set(false);
    this.confirmResign.set(false);
    this.pendingMoveCount.set(null);
    if (this.mode() === 'online' && nextMode !== 'online') {
      this.connection.leave();
      this.updateUrl('');
    }
    this.mode.set(nextMode);
    this.seriesScore.set({ X: 0, O: 0 });
    if (nextMode === 'online') {
      this.connection.connect();
    } else {
      this.newGame(false);
    }
  }

  createOnlineRoom(): void {
    this.connection.create('caro');
  }

  joinOnlineRoom(input: string): void {
    this.connection.join(input);
  }

  leaveOnlineRoom(): void {
    this.connection.leave();
    this.confirmResign.set(false);
    this.pendingMoveCount.set(null);
    this.updateUrl('');
  }

  setOnlineBlockTwoEnds(blockTwoEnds: boolean): void {
    if (!this.isOnlineCaro() || this.onlineRoom()?.seat !== 0) return;
    this.connection.command('configure', { blockTwoEnds });
  }

  sendOp(op: string): void {
    if (!this.isOnlineCaro() || !this.online()) return;
    if (op === 'resign') this.confirmResign.set(false);
    this.connection.command('play', { op });
  }

  setDifficulty(nextDifficulty: AiDifficulty): void {
    if (this.difficulty() === nextDifficulty) return;
    this.difficulty.set(nextDifficulty);
    if (this.mode() === 'ai' && this.state().moves.length > 0 && !this.state().winner) {
      this.newGame(false);
    }
  }

  setRuleMode(nextRule: RuleMode): void {
    if (this.mode() === 'online') {
      this.setOnlineBlockTwoEnds(nextRule === 'blocked-ends');
      return;
    }
    if (this.ruleMode() === nextRule) return;
    this.ruleMode.set(nextRule);
    this.newGame(false);
  }

  toggleConfirmPlacement(): void {
    this.confirmPlacement.update(v => !v);
  }

  toggleRules(): void {
    this.showRules.update(v => !v);
  }

  newGame(alternateStarter = true): void {
    this.clearAiTimer();
    this.isAiThinking.set(false);
    const nextStarter: Mark =
      alternateStarter && this.state().moves.length > 0
        ? otherMark(this.startingPlayer())
        : 'X';
    this.startingPlayer.set(nextStarter);
    this.state.set(createInitialState(this.ruleMode(), nextStarter));

    if (this.mode() === 'ai' && nextStarter === 'O') {
      this.scheduleAiMove();
    }
  }

  onPlaceMove(coord: Coord): void {
    if (!this.isHumanTurn()) return;
    const current = this.activeState();
    if (!canPlace(current, coord.x, coord.y)) {
      this.sound.playInvalid();
      return;
    }

    if (this.mode() === 'online') {
      const st = this.onlineState();
      if (!st) return;
      this.pendingMoveCount.set(st.moves.length);
      this.sound.playPlace(st.seat === 0 ? 'X' : 'O');
      this.connection.command('play', { op: 'place', x: coord.x, y: coord.y });
      return;
    }

    const placedMark = current.currentTurn;
    const next = applyMove(current, coord.x, coord.y);
    this.state.set(next);

    if (next.winner) {
      this.recordWin(next.winner);
      this.sound.playWin();
      return;
    }

    this.sound.playPlace(placedMark);

    if (this.mode() === 'ai' && next.currentTurn === 'O') {
      this.scheduleAiMove();
    }
  }

  undo(): void {
    if (!this.canUndo()) return;
    this.clearAiTimer();
    this.isAiThinking.set(false);

    const current = this.state();
    if (current.winner) {
      const winner = current.winner;
      this.seriesScore.update(s => ({
        ...s,
        [winner]: Math.max(0, s[winner] - 1),
      }));
    }

    let removeCount = 1;
    if (this.mode() === 'ai' && current.lastMove?.mark === 'O' && current.moves.length >= 2) {
      removeCount = 2;
    }
    this.state.set(undoMoves(current, removeCount));
    this.sound.playUndo();
  }

  private scheduleAiMove(): void {
    this.clearAiTimer();
    this.isAiThinking.set(true);
    this.aiTimer = setTimeout(() => {
      this.aiTimer = null;
      const s = this.state();
      if (s.winner || s.currentTurn !== 'O' || this.mode() !== 'ai') {
        this.isAiThinking.set(false);
        return;
      }

      const aiCoord = chooseBestAiMove(s, this.difficulty());
      this.isAiThinking.set(false);
      if (!aiCoord) return;

      const next = applyMove(s, aiCoord.x, aiCoord.y);
      this.state.set(next);
      if (next.winner) {
        this.recordWin(next.winner);
        this.sound.playWin();
      } else {
        this.sound.playPlace('O');
      }
    }, AI_THINK_DELAY_MS);
  }

  private recordWin(winner: Mark): void {
    this.seriesScore.update(s => ({
      ...s,
      [winner]: s[winner] + 1,
    }));
  }

  private clearAiTimer(): void {
    if (this.aiTimer !== null) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
  }

  private updateUrl(code: string): void {
    this.displayedCode = code;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: code ? { room: code } : {},
      replaceUrl: true,
    });
  }
}
