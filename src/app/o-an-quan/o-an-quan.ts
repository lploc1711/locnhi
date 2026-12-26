import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PartyConnection } from '../couple-party/party-connection';
import { PARTY_ROOM_CODE } from '../couple-party/party-room-code';
import { MemberLayout } from '../shared/member-layout/member-layout';
import { OnlineRoomPanel } from '../shared/online-room-panel/online-room-panel';
import {
  Direction,
  GameMode,
  GameState,
  LEFT_QUAN_INDEX,
  MoveStep,
  P1_PITS,
  P2_DISPLAY_ORDER,
  PitState,
  PlayerId,
  RIGHT_QUAN_INDEX,
  chooseBestAiMove,
  cloneGameState,
  createInitialState,
  isValidMove,
  netScore,
  otherPlayer,
  pitPoints,
  simulateMove,
} from './o-an-quan-engine';
import { OAnQuanRules } from './o-an-quan-rules';
import { OAnQuanSound } from './o-an-quan-sound';

const STEP_DELAY_MS = 250;
const AI_THINK_DELAY_MS = 450;

interface OnlineLastMove {
  seq: number;
  seat: 0 | 1;
  pit: number;
  direction: Direction;
  beforeState: GameState;
}

interface OnlineOaqState {
  stage: 'playing' | 'finished';
  seat: 0 | 1;
  game: GameState;
  moveSeq: number;
  lastMove: OnlineLastMove | null;
  winner: 0 | 1 | -1 | null;
  reason: 'mandarins_empty' | 'resign' | null;
}

@Component({
  selector: 'app-o-an-quan',
  imports: [MemberLayout, RouterLink, OAnQuanRules, OnlineRoomPanel],
  providers: [PartyConnection],
  templateUrl: './o-an-quan.html',
  styleUrl: './o-an-quan.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OAnQuan {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly connection = inject(PartyConnection);
  readonly sound = inject(OAnQuanSound);

  readonly mode = signal<GameMode>('ai');
  readonly state = signal<GameState>(createInitialState());
  readonly selectedPit = signal<number | null>(null);
  readonly isAnimating = signal(false);
  readonly activePitIndex = signal<number | null>(null);
  readonly capturedPitIndex = signal<number | null>(null);
  readonly handCount = signal(0);
  readonly statusMessage = signal('Chọn 1 ô dân của bạn để bắt đầu rải quân.');
  readonly showRules = signal(false);
  readonly confirmResign = signal(false);

  private readonly pendingOnlineSeq = signal<number | null>(null);
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private displayedCode = this.route.snapshot.queryParamMap.get('room') ?? '';
  private lastOnlineKey = '';
  private lastSyncedSeq = -1;
  private lastOnlineStage: 'playing' | 'finished' | null = null;

  readonly onlineRoom = computed(() => this.connection.room());
  readonly online = computed(() => this.connection.status() === 'online');
  readonly isOnlineGame = computed(() => {
    const room = this.onlineRoom();
    return this.mode() === 'online' && !!room && room.game === 'o-an-quan';
  });
  readonly onlineState = computed<OnlineOaqState | null>(() => {
    const room = this.onlineRoom();
    if (!this.isOnlineGame() || !room?.state) return null;
    return room.state as OnlineOaqState;
  });
  readonly onlinePlaying = computed(() => {
    const room = this.onlineRoom();
    return (
      this.isOnlineGame() &&
      !!room &&
      (room.phase === 'PLAYING' || room.phase === 'RESULTS') &&
      !!this.onlineState()
    );
  });
  readonly showBoard = computed(() =>
    this.mode() === 'online' ? this.onlinePlaying() : true,
  );
  readonly isOnlineFlipped = computed(
    () => this.onlinePlaying() && this.onlineRoom()?.seat === 1,
  );
  readonly topRowOrder = computed<readonly number[]>(() =>
    this.isOnlineFlipped() ? [4, 3, 2, 1, 0] : P2_DISPLAY_ORDER,
  );
  readonly bottomRowOrder = computed<readonly number[]>(() =>
    this.isOnlineFlipped() ? [6, 7, 8, 9, 10] : P1_PITS,
  );
  readonly leftQuanIdx = computed(() =>
    this.isOnlineFlipped() ? RIGHT_QUAN_INDEX : LEFT_QUAN_INDEX,
  );
  readonly rightQuanIdx = computed(() =>
    this.isOnlineFlipped() ? LEFT_QUAN_INDEX : RIGHT_QUAN_INDEX,
  );
  readonly topPlayerId = computed<PlayerId>(() => (this.isOnlineFlipped() ? 1 : 2));
  readonly bottomPlayerId = computed<PlayerId>(() => (this.isOnlineFlipped() ? 2 : 1));
  readonly selfOnlineVoted = computed(() => {
    const room = this.onlineRoom();
    return room ? room.players[room.seat]?.ready === true : false;
  });

  readonly p1Label = computed(() => {
    if (this.onlinePlaying()) {
      const room = this.onlineRoom()!;
      const base = room.players[0]?.name ?? 'Người chơi 1';
      return room.seat === 0 ? `${base} (bạn)` : base;
    }
    return 'Người chơi 1';
  });
  readonly p2Label = computed(() => {
    if (this.onlinePlaying()) {
      const room = this.onlineRoom()!;
      const base = room.players[1]?.name ?? 'Người chơi 2';
      return room.seat === 1 ? `${base} (bạn)` : base;
    }
    return this.mode() === 'ai' ? 'Máy (AI)' : 'Người chơi 2';
  });
  readonly topLabel = computed(() => (this.topPlayerId() === 1 ? this.p1Label() : this.p2Label()));
  readonly bottomLabel = computed(() =>
    this.bottomPlayerId() === 1 ? this.p1Label() : this.p2Label(),
  );
  readonly topScore = computed(() => this.state().scores[this.topPlayerId()]);
  readonly bottomScore = computed(() => this.state().scores[this.bottomPlayerId()]);
  readonly topNetScore = computed(() => netScore(this.state(), this.topPlayerId()));
  readonly bottomNetScore = computed(() => netScore(this.state(), this.bottomPlayerId()));
  readonly p1NetScore = computed(() => netScore(this.state(), 1));
  readonly p2NetScore = computed(() => netScore(this.state(), 2));

  readonly isHumanTurn = computed(() => {
    const s = this.state();
    if (s.gameOver || this.isAnimating()) return false;
    if (this.mode() === 'online') {
      const room = this.onlineRoom();
      const st = this.onlineState();
      if (!this.online() || !this.onlinePlaying() || !room || !st || st.stage !== 'playing') {
        return false;
      }
      if (this.pendingOnlineSeq() !== null) return false;
      const myPlayer: PlayerId = room.seat === 0 ? 1 : 2;
      return s.currentPlayer === myPlayer;
    }
    return this.mode() === 'pvp' || s.currentPlayer === 1;
  });

  readonly winnerBanner = computed(() => {
    const s = this.state();
    if (!s.gameOver) return '';
    if (this.onlinePlaying() && this.onlineState()?.reason === 'resign') {
      return `${s.winner === 1 ? this.p1Label() : this.p2Label()} chiến thắng (đối phương đầu hàng).`;
    }
    if (s.winner === 'tie') return 'Hòa nhau đầy kịch tính!';
    if (s.winner === 1) return `${this.p1Label()} chiến thắng!`;
    return `${this.p2Label()} chiến thắng!`;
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
      this.pendingOnlineSeq.set(null);
    });

    effect(() => {
      if (this.mode() !== 'online') return;
      const room = this.onlineRoom();
      const st = this.onlineState();
      if (!room || !st || (room.phase !== 'PLAYING' && room.phase !== 'RESULTS')) {
        this.lastOnlineKey = '';
        this.lastSyncedSeq = -1;
        this.lastOnlineStage = null;
        return;
      }

      const key = `${room.room}:${room.round}`;
      if (key !== this.lastOnlineKey) {
        this.lastOnlineKey = key;
        this.lastSyncedSeq = st.moveSeq;
        this.lastOnlineStage = st.stage;
        this.snapToOnlineState(st);
        return;
      }

      if (st.moveSeq === this.lastSyncedSeq) {
        if (st.stage === 'finished' && this.lastOnlineStage === 'playing') {
          this.lastOnlineStage = 'finished';
          this.snapToOnlineState(st);
          this.sound.playWin();
        }
        return;
      }

      const canAnimate = st.moveSeq === this.lastSyncedSeq + 1 && !!st.lastMove;
      this.lastSyncedSeq = st.moveSeq;
      this.lastOnlineStage = st.stage;
      this.pendingOnlineSeq.set(null);
      this.confirmResign.set(false);

      if (canAnimate && st.lastMove) {
        this.animateOnlineMove(st);
      } else {
        this.snapToOnlineState(st);
      }
    });

    this.destroyRef.onDestroy(() => this.clearAllTimers());
  }

  setMode(nextMode: GameMode): void {
    if (this.mode() === nextMode) return;
    this.confirmResign.set(false);
    this.pendingOnlineSeq.set(null);
    if (this.mode() === 'online' && nextMode !== 'online') {
      this.connection.leave();
      this.updateUrl('');
    }
    this.mode.set(nextMode);
    if (nextMode === 'online') {
      this.clearAllTimers();
      this.isAnimating.set(false);
      this.selectedPit.set(null);
      this.activePitIndex.set(null);
      this.capturedPitIndex.set(null);
      this.handCount.set(0);
      this.connection.connect();
    } else {
      this.newGame();
    }
  }

  createOnlineRoom(): void {
    this.connection.create('o-an-quan');
  }

  joinOnlineRoom(input: string): void {
    this.connection.join(input);
  }

  leaveOnlineRoom(): void {
    this.clearAllTimers();
    this.isAnimating.set(false);
    this.confirmResign.set(false);
    this.pendingOnlineSeq.set(null);
    this.connection.leave();
    this.updateUrl('');
  }

  resignOnline(): void {
    if (!this.isOnlineGame() || !this.online()) return;
    this.confirmResign.set(false);
    this.connection.command('play', { op: 'resign' });
  }

  requestOnlineRematch(): void {
    if (!this.isOnlineGame() || !this.online() || this.selfOnlineVoted()) return;
    this.connection.command('rematch');
  }

  newGame(): void {
    this.clearAllTimers();
    this.state.set(createInitialState());
    this.selectedPit.set(null);
    this.isAnimating.set(false);
    this.activePitIndex.set(null);
    this.capturedPitIndex.set(null);
    this.handCount.set(0);
    this.statusMessage.set('Ván mới! Người chơi 1 chọn 1 ô dân để bắt đầu.');
  }

  toggleRules(): void {
    this.showRules.update(v => !v);
  }

  pitAt(index: number): PitState {
    return this.state().pits[index];
  }

  pitTotalPoints(pit: PitState): number {
    return pitPoints(pit);
  }

  pebbleDots(count: number): number[] {
    const visible = Math.min(count, 15);
    return Array.from({ length: visible }, (_, i) => i);
  }

  canSelectPit(pitIndex: number): boolean {
    if (!this.isHumanTurn()) return false;
    return isValidMove(this.state(), pitIndex);
  }

  selectPit(pitIndex: number): void {
    if (!this.canSelectPit(pitIndex)) return;
    this.selectedPit.update(curr => (curr === pitIndex ? null : pitIndex));
  }

  playDirection(visualDir: Direction): void {
    const pitIndex = this.selectedPit();
    if (pitIndex === null || !this.canSelectPit(pitIndex)) return;
    this.selectedPit.set(null);

    if (this.mode() === 'online') {
      const st = this.onlineState();
      if (!st || !this.online() || st.stage !== 'playing') return;
      const engineDir: Direction = this.isOnlineFlipped()
        ? visualDir === 'left' ? 'right' : 'left'
        : visualDir;
      this.pendingOnlineSeq.set(st.moveSeq);
      this.statusMessage.set('Đang gửi nước đi…');
      this.connection.command('play', { op: 'sow', pit: pitIndex, direction: engineDir, seq: st.moveSeq });
      return;
    }

    this.executeMove(pitIndex, visualDir);
  }

  private snapToOnlineState(st: OnlineOaqState): void {
    this.clearAllTimers();
    this.isAnimating.set(false);
    this.selectedPit.set(null);
    this.activePitIndex.set(null);
    this.capturedPitIndex.set(null);
    this.handCount.set(0);
    this.pendingOnlineSeq.set(null);
    this.confirmResign.set(false);
    this.state.set(cloneGameState(st.game));

    if (st.stage === 'finished' || st.game.gameOver) {
      this.statusMessage.set(this.winnerBanner());
    } else {
      const isMine = this.isHumanTurn();
      this.statusMessage.set(
        isMine
          ? 'Đến lượt bạn — chọn 1 ô dân ở hàng dưới để rải quân!'
          : `Đang chờ ${this.playerName(st.game.currentPlayer)} đi quân…`,
      );
    }
  }

  private animateOnlineMove(st: OnlineOaqState): void {
    const move = st.lastMove;
    if (!move) {
      this.snapToOnlineState(st);
      return;
    }

    this.clearAllTimers();
    this.selectedPit.set(null);
    this.isAnimating.set(true);
    this.activePitIndex.set(null);
    this.capturedPitIndex.set(null);
    this.handCount.set(0);

    const display = cloneGameState(move.beforeState);
    const actor = move.beforeState.currentPlayer;
    const result = simulateMove(move.beforeState, move.pit, move.direction);
    const steps = result.steps;

    if (steps.length === 0) {
      this.finishOnlineMove(st.game);
      return;
    }

    let dropCounter = 0;
    steps.forEach((step, idx) => {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        if (step.type === 'drop') dropCounter += 1;
        this.applyStepToDisplay(display, actor, step, dropCounter);
        this.state.set(cloneGameState(display));

        if (idx === steps.length - 1) {
          const endTimer = setTimeout(() => {
            this.timers.delete(endTimer);
            this.finishOnlineMove(st.game);
          }, STEP_DELAY_MS);
          this.timers.add(endTimer);
        }
      }, idx * STEP_DELAY_MS);
      this.timers.add(timer);
    });
  }

  private finishOnlineMove(finalState: GameState): void {
    this.state.set(cloneGameState(finalState));
    this.isAnimating.set(false);
    this.activePitIndex.set(null);
    this.capturedPitIndex.set(null);
    this.handCount.set(0);

    if (finalState.gameOver) {
      this.statusMessage.set(this.winnerBanner());
      this.sound.playWin();
      return;
    }
    const isMine = this.isHumanTurn();
    this.statusMessage.set(
      isMine
        ? 'Đến lượt bạn — chọn 1 ô dân ở hàng dưới để rải quân!'
        : `Đang chờ ${this.playerName(finalState.currentPlayer)} đi quân…`,
    );
  }

  private executeMove(pitIndex: number, direction: Direction): void {
    const current = this.state();
    const actor = current.currentPlayer;
    const result = simulateMove(current, pitIndex, direction);

    this.isAnimating.set(true);
    this.activePitIndex.set(null);
    this.capturedPitIndex.set(null);
    this.handCount.set(0);

    const display = cloneGameState(current);
    const steps = result.steps;

    if (steps.length === 0) {
      this.finishMove(result.nextState);
      return;
    }

    let dropCounter = 0;
    steps.forEach((step, idx) => {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        if (step.type === 'drop') dropCounter += 1;
        this.applyStepToDisplay(display, actor, step, dropCounter);
        this.state.set(cloneGameState(display));

        if (idx === steps.length - 1) {
          const endTimer = setTimeout(() => {
            this.timers.delete(endTimer);
            this.finishMove(result.nextState);
          }, STEP_DELAY_MS);
          this.timers.add(endTimer);
        }
      }, idx * STEP_DELAY_MS);
      this.timers.add(timer);
    });
  }

  private applyStepToDisplay(
    display: GameState,
    actor: PlayerId,
    step: MoveStep,
    dropCounter: number,
  ): void {
    const actorName = this.playerName(actor);
    this.capturedPitIndex.set(null);

    switch (step.type) {
      case 'pickup':
        display.pits[step.pitIndex].small = 0;
        this.activePitIndex.set(step.pitIndex);
        this.handCount.set(step.count);
        this.sound.playPickup();
        this.statusMessage.set(
          step.isRelay
            ? `${actorName} bốc tiếp ${step.count} quân để rải truyền...`
            : `${actorName} bốc ${step.count} quân và bắt đầu rải...`,
        );
        break;

      case 'drop':
        display.pits[step.pitIndex].small = step.smallAfter;
        this.activePitIndex.set(step.pitIndex);
        this.handCount.update(c => Math.max(0, c - 1));
        this.sound.playDrop(dropCounter);
        this.statusMessage.set(`${actorName} đang rải quân...`);
        break;

      case 'mandarin-stop':
        this.activePitIndex.set(step.pitIndex);
        this.sound.playStop();
        this.statusMessage.set(`Gặp Ô quan còn quân — ${actorName} dừng lượt.`);
        break;

      case 'capture':
        display.pits[step.targetPitIndex].small = 0;
        display.pits[step.targetPitIndex].quan = 0;
        display.scores[actor].small += step.smallCaptured;
        display.scores[actor].quan += step.quanCaptured;
        this.activePitIndex.set(step.targetPitIndex);
        this.capturedPitIndex.set(step.targetPitIndex);
        this.sound.playCapture(step.isChain);
        this.statusMessage.set(
          step.isChain
            ? `Ăn liên tiếp! ${actorName} +${step.points} điểm!`
            : `Ăn quân! ${actorName} +${step.points} điểm!`,
        );
        break;

      case 'double-empty-stop':
        this.activePitIndex.set(step.secondEmptyIndex);
        this.sound.playStop();
        this.statusMessage.set('Gặp 2 ô trống liên tiếp — kết thúc lượt.');
        break;

      case 'resupply': {
        const resupplyName = this.playerName(step.player);
        for (const idx of step.pitIndices) {
          display.pits[idx].small += 1;
        }
        const fromSelf = 5 - step.borrowed;
        display.scores[step.player].small = Math.max(0, display.scores[step.player].small - fromSelf);
        if (step.borrowed > 0) {
          const opp = otherPlayer(step.player);
          display.scores[opp].small = Math.max(0, display.scores[opp].small - step.borrowed);
          display.scores[step.player].debt += step.borrowed;
        }
        this.activePitIndex.set(null);
        this.statusMessage.set(
          step.borrowed > 0
            ? `${resupplyName} hết dân: rải 5 quân (vay ${step.borrowed} quân).`
            : `${resupplyName} hết dân: rải lại 5 quân từ kho điểm.`,
        );
        break;
      }

      case 'endgame-sweep':
        this.activePitIndex.set(null);
        this.sound.playWin();
        this.statusMessage.set('Cả 2 Ô quan đã trống! Thu quân còn lại và tính điểm.');
        break;
    }
  }

  private finishMove(finalState: GameState): void {
    this.state.set(finalState);
    this.isAnimating.set(false);
    this.activePitIndex.set(null);
    this.capturedPitIndex.set(null);
    this.handCount.set(0);

    if (finalState.gameOver) {
      this.statusMessage.set(this.winnerBanner());
      return;
    }

    const nextName = this.playerName(finalState.currentPlayer);
    if (this.mode() === 'ai' && finalState.currentPlayer === 2) {
      this.statusMessage.set('Máy (AI) đang suy nghĩ nước đi...');
      const aiTimer = setTimeout(() => {
        this.timers.delete(aiTimer);
        const move = chooseBestAiMove(this.state());
        if (move) {
          this.executeMove(move.pitIndex, move.direction);
        }
      }, AI_THINK_DELAY_MS);
      this.timers.add(aiTimer);
    } else {
      this.statusMessage.set(`Tới lượt ${nextName}. Hãy chọn 1 ô dân.`);
    }
  }

  private playerName(player: PlayerId): string {
    return player === 1 ? this.p1Label() : this.p2Label();
  }

  private clearAllTimers(): void {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();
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
