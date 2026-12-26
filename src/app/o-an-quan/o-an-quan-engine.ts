export type PlayerId = 1 | 2;
export type Direction = 'left' | 'right';
export type GameMode = 'ai' | 'pvp' | 'online';

export interface PitState {
  readonly index: number;
  readonly isQuan: boolean;
  small: number;
  quan: number;
}

export interface PlayerScore {
  small: number;
  quan: number;
  /** Stones borrowed from the opponent during empty-row resupply. */
  debt: number;
}

export interface GameState {
  pits: PitState[];
  currentPlayer: PlayerId;
  scores: Record<PlayerId, PlayerScore>;
  gameOver: boolean;
  winner: PlayerId | 'tie' | null;
}

export type MoveStep =
  | { type: 'pickup'; pitIndex: number; count: number; isRelay: boolean }
  | { type: 'drop'; pitIndex: number; smallAfter: number }
  | { type: 'mandarin-stop'; pitIndex: number }
  | { type: 'capture'; emptyPitIndex: number; targetPitIndex: number; smallCaptured: number; quanCaptured: number; points: number; isChain: boolean }
  | { type: 'double-empty-stop'; firstEmptyIndex: number; secondEmptyIndex: number }
  | { type: 'resupply'; player: PlayerId; borrowed: number; pitIndices: number[] }
  | { type: 'endgame-sweep'; p1Swept: number; p2Swept: number };

export interface MoveResult {
  nextState: GameState;
  steps: MoveStep[];
  capturedPoints: number;
}

export const P1_PITS = [0, 1, 2, 3, 4] as const;
export const P2_PITS = [6, 7, 8, 9, 10] as const;
/** Top row rendered left-to-right so perimeter indices 0..11 form a continuous loop. */
export const P2_DISPLAY_ORDER = [10, 9, 8, 7, 6] as const;
export const RIGHT_QUAN_INDEX = 5;
export const LEFT_QUAN_INDEX = 11;
export const QUAN_POINTS = 10;

export function isQuanPit(index: number): boolean {
  return index === RIGHT_QUAN_INDEX || index === LEFT_QUAN_INDEX;
}

export function getPlayerPits(player: PlayerId): readonly number[] {
  return player === 1 ? P1_PITS : P2_PITS;
}

export function otherPlayer(player: PlayerId): PlayerId {
  return player === 1 ? 2 : 1;
}

export function pitTotalStones(pit: Pick<PitState, 'small' | 'quan'>): number {
  return pit.small + pit.quan;
}

export function pitPoints(pit: Pick<PitState, 'small' | 'quan'>): number {
  return pit.small + pit.quan * QUAN_POINTS;
}

export function stepPit(index: number, delta: 1 | -1): number {
  return (index + delta + 12) % 12;
}

/**
 * Maps visual Left / Right choice on the active player's row to board index delta.
 * P1 (bottom row 0..4 left-to-right): right is +1 (counter-clockwise), left is -1.
 * P2 (top row 10..6 left-to-right): right is -1 (clockwise), left is +1.
 */
export function directionDelta(player: PlayerId, direction: Direction): 1 | -1 {
  if (player === 1) {
    return direction === 'right' ? 1 : -1;
  }
  return direction === 'right' ? -1 : 1;
}

export function createInitialState(): GameState {
  const pits: PitState[] = Array.from({ length: 12 }, (_, index) => {
    const quan = isQuanPit(index);
    return {
      index,
      isQuan: quan,
      small: quan ? 0 : 5,
      quan: quan ? 1 : 0,
    };
  });

  return {
    pits,
    currentPlayer: 1,
    scores: {
      1: { small: 0, quan: 0, debt: 0 },
      2: { small: 0, quan: 0, debt: 0 },
    },
    gameOver: false,
    winner: null,
  };
}

export function cloneGameState(state: GameState): GameState {
  return {
    pits: state.pits.map(p => ({ ...p })),
    currentPlayer: state.currentPlayer,
    scores: {
      1: { ...state.scores[1] },
      2: { ...state.scores[2] },
    },
    gameOver: state.gameOver,
    winner: state.winner,
  };
}

export function rawScore(score: PlayerScore): number {
  return score.small + score.quan * QUAN_POINTS;
}

export function netScore(state: GameState, player: PlayerId): number {
  const self = state.scores[player];
  const opp = state.scores[otherPlayer(player)];
  return rawScore(self) - self.debt + opp.debt;
}

export function isValidMove(state: GameState, pitIndex: number): boolean {
  if (state.gameOver) return false;
  const validPits = getPlayerPits(state.currentPlayer);
  if (!validPits.includes(pitIndex)) return false;
  return state.pits[pitIndex].small > 0;
}

export function getLegalMoves(state: GameState): Array<{ pitIndex: number; direction: Direction }> {
  if (state.gameOver) return [];
  const moves: Array<{ pitIndex: number; direction: Direction }> = [];
  for (const pitIndex of getPlayerPits(state.currentPlayer)) {
    if (state.pits[pitIndex].small > 0) {
      moves.push({ pitIndex, direction: 'left' });
      moves.push({ pitIndex, direction: 'right' });
    }
  }
  return moves;
}

function finalizeIfGameOver(state: GameState, steps: MoveStep[]): boolean {
  const rightQuanEmpty = pitTotalStones(state.pits[RIGHT_QUAN_INDEX]) === 0;
  const leftQuanEmpty = pitTotalStones(state.pits[LEFT_QUAN_INDEX]) === 0;
  if (!rightQuanEmpty || !leftQuanEmpty) return false;

  let p1Swept = 0;
  for (const idx of P1_PITS) {
    p1Swept += state.pits[idx].small;
    state.pits[idx].small = 0;
  }
  state.scores[1].small += p1Swept;

  let p2Swept = 0;
  for (const idx of P2_PITS) {
    p2Swept += state.pits[idx].small;
    state.pits[idx].small = 0;
  }
  state.scores[2].small += p2Swept;

  steps.push({ type: 'endgame-sweep', p1Swept, p2Swept });

  const p1Net = netScore(state, 1);
  const p2Net = netScore(state, 2);
  state.gameOver = true;
  state.winner = p1Net > p2Net ? 1 : p2Net > p1Net ? 2 : 'tie';
  return true;
}

function resupplyIfRowEmpty(state: GameState, player: PlayerId, steps: MoveStep[]): void {
  const pits = getPlayerPits(player);
  const hasStones = pits.some(idx => state.pits[idx].small > 0);
  if (hasStones) return;

  const selfScore = state.scores[player];
  const oppScore = state.scores[otherPlayer(player)];
  const fromSelf = Math.min(5, selfScore.small);
  selfScore.small -= fromSelf;
  const borrowed = 5 - fromSelf;
  if (borrowed > 0) {
    oppScore.small = Math.max(0, oppScore.small - borrowed);
    selfScore.debt += borrowed;
  }

  for (const idx of pits) {
    state.pits[idx].small += 1;
  }

  steps.push({
    type: 'resupply',
    player,
    borrowed,
    pitIndices: [...pits],
  });
}

export function simulateMove(state: GameState, pitIndex: number, direction: Direction): MoveResult {
  if (!isValidMove(state, pitIndex)) {
    throw new Error(`Invalid move: pit ${pitIndex} for player ${state.currentPlayer}`);
  }

  const next = cloneGameState(state);
  const player = next.currentPlayer;
  const delta = directionDelta(player, direction);
  const steps: MoveStep[] = [];
  let capturedPoints = 0;

  let currentIndex = pitIndex;
  let hand = next.pits[currentIndex].small;
  next.pits[currentIndex].small = 0;
  steps.push({ type: 'pickup', pitIndex: currentIndex, count: hand, isRelay: false });

  while (true) {
    while (hand > 0) {
      currentIndex = stepPit(currentIndex, delta);
      next.pits[currentIndex].small += 1;
      hand -= 1;
      steps.push({ type: 'drop', pitIndex: currentIndex, smallAfter: next.pits[currentIndex].small });
    }

    const nextIdx = stepPit(currentIndex, delta);
    const nextPit = next.pits[nextIdx];
    const nextTotal = pitTotalStones(nextPit);

    if (nextPit.isQuan && nextTotal > 0) {
      steps.push({ type: 'mandarin-stop', pitIndex: nextIdx });
      break;
    }

    if (!nextPit.isQuan && nextTotal > 0) {
      hand = nextPit.small;
      nextPit.small = 0;
      currentIndex = nextIdx;
      steps.push({ type: 'pickup', pitIndex: nextIdx, count: hand, isRelay: true });
      continue;
    }

    // Next pit is empty: check capture and chain capture
    let emptyIdx = nextIdx;
    let isChain = false;
    while (true) {
      const targetIdx = stepPit(emptyIdx, delta);
      const targetPit = next.pits[targetIdx];
      const targetTotal = pitTotalStones(targetPit);

      if (targetTotal === 0) {
        steps.push({
          type: 'double-empty-stop',
          firstEmptyIndex: emptyIdx,
          secondEmptyIndex: targetIdx,
        });
        break;
      }

      const smallCaptured = targetPit.small;
      const quanCaptured = targetPit.quan;
      const points = smallCaptured + quanCaptured * QUAN_POINTS;
      targetPit.small = 0;
      targetPit.quan = 0;
      next.scores[player].small += smallCaptured;
      next.scores[player].quan += quanCaptured;
      capturedPoints += points;

      steps.push({
        type: 'capture',
        emptyPitIndex: emptyIdx,
        targetPitIndex: targetIdx,
        smallCaptured,
        quanCaptured,
        points,
        isChain,
      });

      const afterCaptureIdx = stepPit(targetIdx, delta);
      if (pitTotalStones(next.pits[afterCaptureIdx]) > 0) {
        break;
      }
      emptyIdx = afterCaptureIdx;
      isChain = true;
    }
    break;
  }

  if (!finalizeIfGameOver(next, steps)) {
    const nextPlayer = otherPlayer(player);
    next.currentPlayer = nextPlayer;
    resupplyIfRowEmpty(next, nextPlayer, steps);
  }

  return { nextState: next, steps, capturedPoints };
}

export function chooseBestAiMove(state: GameState): { pitIndex: number; direction: Direction } | null {
  const moves = getLegalMoves(state);
  if (moves.length === 0) return null;

  const aiPlayer = state.currentPlayer;
  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    const sim = simulateMove(state, move.pitIndex, move.direction);
    let score = sim.capturedPoints * 1.4;

    if (sim.nextState.gameOver) {
      if (sim.nextState.winner === aiPlayer) score += 1000;
      else if (sim.nextState.winner === 'tie') score += 50;
      else score -= 1000;
    } else {
      const oppMoves = getLegalMoves(sim.nextState);
      let maxOppCapture = 0;
      for (const oppMove of oppMoves) {
        const oppSim = simulateMove(sim.nextState, oppMove.pitIndex, oppMove.direction);
        if (oppSim.capturedPoints > maxOppCapture) {
          maxOppCapture = oppSim.capturedPoints;
        }
      }
      score -= maxOppCapture * 1.15;

      const aiRowStones = getPlayerPits(aiPlayer).reduce(
        (sum, idx) => sum + sim.nextState.pits[idx].small,
        0,
      );
      score += aiRowStones * 0.1;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}
