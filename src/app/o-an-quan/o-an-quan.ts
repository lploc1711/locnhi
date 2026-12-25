import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MemberLayout } from '../shared/member-layout/member-layout';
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

@Component({
  selector: 'app-o-an-quan',
  imports: [MemberLayout, RouterLink, OAnQuanRules],
  templateUrl: './o-an-quan.html',
  styleUrl: './o-an-quan.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OAnQuan {
  private readonly destroyRef = inject(DestroyRef);
  readonly sound = inject(OAnQuanSound);

  readonly p1Pits = P1_PITS;
  readonly p2DisplayOrder = P2_DISPLAY_ORDER;
  readonly leftQuanIndex = LEFT_QUAN_INDEX;
  readonly rightQuanIndex = RIGHT_QUAN_INDEX;

  readonly mode = signal<GameMode>('ai');
  readonly state = signal<GameState>(createInitialState());
  readonly selectedPit = signal<number | null>(null);
  readonly isAnimating = signal(false);
  readonly activePitIndex = signal<number | null>(null);
  readonly capturedPitIndex = signal<number | null>(null);
  readonly handCount = signal(0);
  readonly statusMessage = signal('Chọn 1 ô dân của bạn để bắt đầu rải quân.');
  readonly showRules = signal(false);

  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  readonly p1NetScore = computed(() => netScore(this.state(), 1));
  readonly p2NetScore = computed(() => netScore(this.state(), 2));
  readonly p2Label = computed(() => (this.mode() === 'ai' ? 'Máy (AI)' : 'Người chơi 2'));
  readonly isHumanTurn = computed(() => {
    const s = this.state();
    return !s.gameOver && !this.isAnimating() && (this.mode() === 'pvp' || s.currentPlayer === 1);
  });

  readonly winnerBanner = computed(() => {
    const s = this.state();
    if (!s.gameOver) return '';
    if (s.winner === 'tie') return 'Hòa nhau đầy kịch tính!';
    if (s.winner === 1) return 'Người chơi 1 chiến thắng!';
    return this.mode() === 'ai' ? 'Máy (AI) chiến thắng!' : 'Người chơi 2 chiến thắng!';
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.clearAllTimers());
  }

  setMode(nextMode: GameMode): void {
    if (this.mode() === nextMode) return;
    this.mode.set(nextMode);
    this.newGame();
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

  playDirection(direction: Direction): void {
    const pitIndex = this.selectedPit();
    if (pitIndex === null || !this.canSelectPit(pitIndex)) return;
    this.selectedPit.set(null);
    this.executeMove(pitIndex, direction);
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
    if (player === 1) return 'Người chơi 1';
    return this.mode() === 'ai' ? 'Máy (AI)' : 'Người chơi 2';
  }

  private clearAllTimers(): void {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }
}
