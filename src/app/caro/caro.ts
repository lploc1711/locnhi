import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MemberLayout } from '../shared/member-layout/member-layout';
import { CaroBoard } from './caro-board';
import {
  AiDifficulty,
  CaroState,
  Coord,
  GameMode,
  Mark,
  RuleMode,
  applyMove,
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

@Component({
  selector: 'app-caro',
  imports: [MemberLayout, RouterLink, CaroBoard, CaroRules],
  templateUrl: './caro.html',
  styleUrl: './caro.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Caro {
  private readonly destroyRef = inject(DestroyRef);
  readonly sound = inject(CaroSound);

  readonly mode = signal<GameMode>('ai');
  readonly difficulty = signal<AiDifficulty>('medium');
  readonly ruleMode = signal<RuleMode>('blocked-ends');
  readonly confirmPlacement = signal(false);
  readonly showRules = signal(false);
  readonly isAiThinking = signal(false);
  readonly seriesScore = signal<{ X: number; O: number }>({ X: 0, O: 0 });
  readonly startingPlayer = signal<Mark>('X');
  readonly state = signal<CaroState>(createInitialState('blocked-ends', 'X'));

  private aiTimer: ReturnType<typeof setTimeout> | null = null;

  readonly p1Label = computed(() => (this.mode() === 'ai' ? 'Bạn (X)' : 'Người chơi 1 (X)'));
  readonly p2Label = computed(() =>
    this.mode() === 'ai' ? `Máy · ${DIFFICULTY_LABELS[this.difficulty()]}` : 'Người chơi 2 (O)',
  );

  readonly xCount = computed(() => this.state().moves.filter(m => m.mark === 'X').length);
  readonly oCount = computed(() => this.state().moves.filter(m => m.mark === 'O').length);

  readonly isHumanTurn = computed(() => {
    const s = this.state();
    if (s.winner !== null || this.isAiThinking()) return false;
    return this.mode() === 'pvp' || s.currentTurn === 'X';
  });

  readonly canUndo = computed(() => this.state().moves.length > 0 && !this.isAiThinking());

  readonly winnerBanner = computed(() => {
    const w = this.state().winner;
    if (!w) return '';
    if (w === 'X') return this.mode() === 'ai' ? 'Bạn chiến thắng! 🎉' : 'Người chơi 1 (X) chiến thắng!';
    return this.mode() === 'ai'
      ? `Máy (${DIFFICULTY_LABELS[this.difficulty()]}) chiến thắng!`
      : 'Người chơi 2 (O) chiến thắng!';
  });

  readonly statusMessage = computed(() => {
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
    this.mode.set(nextMode);
    this.seriesScore.set({ X: 0, O: 0 });
    this.newGame(false);
  }

  setDifficulty(nextDifficulty: AiDifficulty): void {
    if (this.difficulty() === nextDifficulty) return;
    this.difficulty.set(nextDifficulty);
    if (this.mode() === 'ai' && this.state().moves.length > 0 && !this.state().winner) {
      this.newGame(false);
    }
  }

  setRuleMode(nextRule: RuleMode): void {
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
    const current = this.state();
    if (!canPlace(current, coord.x, coord.y)) {
      this.sound.playInvalid();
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
    // If reverting a winning move, decrement the series score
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
}
