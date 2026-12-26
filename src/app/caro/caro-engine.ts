export type Mark = 'X' | 'O';
export type GameMode = 'ai' | 'pvp' | 'online';
export type AiDifficulty = 'easy' | 'medium' | 'hard';
export type RuleMode = 'blocked-ends' | 'freestyle';

export interface Coord {
  readonly x: number;
  readonly y: number;
}

export interface MoveRecord {
  readonly x: number;
  readonly y: number;
  readonly mark: Mark;
  readonly turn: number;
}

export interface ZoneBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly width: number;
  readonly height: number;
}

export interface CaroState {
  readonly board: ReadonlyMap<string, Mark>;
  readonly moves: readonly MoveRecord[];
  readonly currentTurn: Mark;
  readonly startingPlayer: Mark;
  readonly ruleMode: RuleMode;
  readonly winner: Mark | null;
  readonly winningLine: readonly Coord[];
  readonly lastMove: MoveRecord | null;
  readonly bounds: ZoneBounds | null;
}

const AXES: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

const ADJACENT_OFFSETS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
];

const WIN_SCORE = 1_000_000_000;
const HARD_MAX_CANDIDATES = 8;
const HARD_SEARCH_DEPTH = 3;
const HARD_NODE_CAP = 450;

export function normalizeCoord(x: number, y: number): Coord {
  const nx = Math.round(x);
  const ny = Math.round(y);
  return {
    x: nx === 0 ? 0 : nx,
    y: ny === 0 ? 0 : ny,
  };
}

export function coordKey(x: number, y: number): string {
  const nx = x === 0 ? 0 : x;
  const ny = y === 0 ? 0 : y;
  return `${nx},${ny}`;
}

export function parseCoordKey(key: string): Coord {
  const commaIdx = key.indexOf(',');
  const x = Number(key.slice(0, commaIdx));
  const y = Number(key.slice(commaIdx + 1));
  return normalizeCoord(x, y);
}

export function otherMark(mark: Mark): Mark {
  return mark === 'X' ? 'O' : 'X';
}

export function createInitialState(
  ruleMode: RuleMode = 'blocked-ends',
  startingPlayer: Mark = 'X',
): CaroState {
  return {
    board: new Map<string, Mark>(),
    moves: [],
    currentTurn: startingPlayer,
    startingPlayer,
    ruleMode,
    winner: null,
    winningLine: [],
    lastMove: null,
    bounds: null,
  };
}

export function computeBounds(moves: readonly MoveRecord[]): ZoneBounds | null {
  if (moves.length === 0) return null;
  let minX = moves[0].x;
  let maxX = moves[0].x;
  let minY = moves[0].y;
  let maxY = moves[0].y;
  for (let i = 1; i < moves.length; i++) {
    const m = moves[i];
    if (m.x < minX) minX = m.x;
    if (m.x > maxX) maxX = m.x;
    if (m.y < minY) minY = m.y;
    if (m.y > maxY) maxY = m.y;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

export function canPlace(state: CaroState, x: number, y: number): boolean {
  if (state.winner !== null) return false;
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  return !state.board.has(coordKey(x, y));
}

export function checkWinAt(
  board: ReadonlyMap<string, Mark>,
  x: number,
  y: number,
  mark: Mark,
  ruleMode: RuleMode,
): readonly Coord[] | null {
  const origin = normalizeCoord(x, y);
  const opponent = otherMark(mark);

  for (const [dx, dy] of AXES) {
    const run: Coord[] = [origin];

    // Extend backward
    let step = 1;
    while (board.get(coordKey(origin.x - dx * step, origin.y - dy * step)) === mark) {
      run.unshift(normalizeCoord(origin.x - dx * step, origin.y - dy * step));
      step++;
    }
    const beforeEnd = board.get(coordKey(origin.x - dx * step, origin.y - dy * step));

    // Extend forward
    step = 1;
    while (board.get(coordKey(origin.x + dx * step, origin.y + dy * step)) === mark) {
      run.push(normalizeCoord(origin.x + dx * step, origin.y + dy * step));
      step++;
    }
    const afterEnd = board.get(coordKey(origin.x + dx * step, origin.y + dy * step));

    if (run.length < 5) continue;
    if (ruleMode === 'freestyle') return run;

    // Blocked-ends (Vietnamese Caro): exact 5 blocked by opponent on BOTH ends is NOT a win.
    if (run.length === 5 && beforeEnd === opponent && afterEnd === opponent) {
      continue;
    }
    return run;
  }

  return null;
}

export function applyMove(state: CaroState, x: number, y: number): CaroState {
  if (!canPlace(state, x, y)) return state;

  const coord = normalizeCoord(x, y);
  const key = coordKey(coord.x, coord.y);
  const nextBoard = new Map(state.board);
  nextBoard.set(key, state.currentTurn);

  const record: MoveRecord = {
    x: coord.x,
    y: coord.y,
    mark: state.currentTurn,
    turn: state.moves.length + 1,
  };
  const nextMoves = [...state.moves, record];
  const nextBounds = state.bounds
    ? {
        minX: Math.min(state.bounds.minX, coord.x),
        maxX: Math.max(state.bounds.maxX, coord.x),
        minY: Math.min(state.bounds.minY, coord.y),
        maxY: Math.max(state.bounds.maxY, coord.y),
        width:
          Math.max(state.bounds.maxX, coord.x) - Math.min(state.bounds.minX, coord.x) + 1,
        height:
          Math.max(state.bounds.maxY, coord.y) - Math.min(state.bounds.minY, coord.y) + 1,
      }
    : {
        minX: coord.x,
        maxX: coord.x,
        minY: coord.y,
        maxY: coord.y,
        width: 1,
        height: 1,
      };

  const winningLine = checkWinAt(nextBoard, coord.x, coord.y, state.currentTurn, state.ruleMode);

  return {
    board: nextBoard,
    moves: nextMoves,
    currentTurn: winningLine ? state.currentTurn : otherMark(state.currentTurn),
    startingPlayer: state.startingPlayer,
    ruleMode: state.ruleMode,
    winner: winningLine ? state.currentTurn : null,
    winningLine: winningLine ?? [],
    lastMove: record,
    bounds: nextBounds,
  };
}

export function undoMoves(state: CaroState, count = 1): CaroState {
  if (count <= 0 || state.moves.length === 0) return state;
  const removeCount = Math.min(count, state.moves.length);
  const nextMoves = state.moves.slice(0, state.moves.length - removeCount);
  const nextBoard = new Map<string, Mark>();
  for (const m of nextMoves) {
    nextBoard.set(coordKey(m.x, m.y), m.mark);
  }
  const lastMove = nextMoves.length > 0 ? nextMoves[nextMoves.length - 1] : null;
  const currentTurn = lastMove ? otherMark(lastMove.mark) : state.startingPlayer;
  return {
    board: nextBoard,
    moves: nextMoves,
    currentTurn,
    startingPlayer: state.startingPlayer,
    ruleMode: state.ruleMode,
    winner: null,
    winningLine: [],
    lastMove,
    bounds: computeBounds(nextMoves),
  };
}

export function buildOnlineCaroState(
  moves: readonly { x: number; y: number; seat: 0 | 1 }[],
  ruleMode: RuleMode,
  startingPlayer: Mark,
  currentTurn: Mark,
  winner: Mark | null,
  winningLine: readonly Coord[],
): CaroState {
  const board = new Map<string, Mark>();
  const records: MoveRecord[] = moves.map((m, i) => {
    const coord = normalizeCoord(m.x, m.y);
    const mark: Mark = m.seat === 0 ? 'X' : 'O';
    board.set(coordKey(coord.x, coord.y), mark);
    return { x: coord.x, y: coord.y, mark, turn: i + 1 };
  });
  return {
    board,
    moves: records,
    currentTurn,
    startingPlayer,
    ruleMode,
    winner,
    winningLine,
    lastMove: records.length > 0 ? records[records.length - 1] : null,
    bounds: computeBounds(records),
  };
}

export function getCandidateCells(
  board: ReadonlyMap<string, Mark>,
  moves: readonly MoveRecord[],
  radius = 2,
): Coord[] {
  const seen = new Set<string>();
  const result: Coord[] = [];

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        if (dx === 0 && dy === 0) continue;
        const cx = m.x + dx;
        const cy = m.y + dy;
        const k = coordKey(cx, cy);
        if (seen.has(k) || board.has(k)) continue;
        seen.add(k);
        result.push(normalizeCoord(cx, cy));
      }
    }
  }

  return result;
}

interface AxisPattern {
  score: number;
  isWin: boolean;
  isOpenFour: boolean;
  isFour: boolean;
  isOpenThree: boolean;
}

/**
 * Evaluates a single axis through (x, y) assuming `mark` is placed at (x, y).
 * Examines a symmetric 9-cell window [-4..+4] around (x, y) encoded as:
 * 'M' (mark), 'O' (opponent), '_' (empty).
 */
function evaluateAxis(
  board: ReadonlyMap<string, Mark>,
  x: number,
  y: number,
  dx: number,
  dy: number,
  mark: Mark,
  ruleMode: RuleMode,
): AxisPattern {
  const opponent = otherMark(mark);

  // Measure contiguous run through (x, y)
  let neg = 0;
  while (board.get(coordKey(x - dx * (neg + 1), y - dy * (neg + 1))) === mark) {
    neg++;
  }
  const negEnd = board.get(coordKey(x - dx * (neg + 1), y - dy * (neg + 1)));

  let pos = 0;
  while (board.get(coordKey(x + dx * (pos + 1), y + dy * (pos + 1))) === mark) {
    pos++;
  }
  const posEnd = board.get(coordKey(x + dx * (pos + 1), y + dy * (pos + 1)));

  const count = neg + 1 + pos;
  const negOpen = negEnd === undefined;
  const posOpen = posEnd === undefined;
  const openEnds = (negOpen ? 1 : 0) + (posOpen ? 1 : 0);

  if (count >= 5) {
    if (ruleMode === 'freestyle' || count >= 6 || openEnds > 0) {
      return { score: WIN_SCORE, isWin: true, isOpenFour: false, isFour: false, isOpenThree: false };
    }
    // Exact 5 blocked on both ends under blocked-ends rule is dead
    return { score: 0, isWin: false, isOpenFour: false, isFour: false, isOpenThree: false };
  }

  // Exact contiguous patterns
  if (count === 4) {
    if (openEnds === 2) {
      return { score: 120_000, isWin: false, isOpenFour: true, isFour: true, isOpenThree: false };
    }
    if (openEnds === 1) {
      return { score: 12_000, isWin: false, isOpenFour: false, isFour: true, isOpenThree: false };
    }
  }

  // Check split-4 (e.g., XXX_X, XX_XX, X_XXX) by inspecting one step beyond each open end
  let hasSplitFour = false;
  if (negOpen) {
    let ext = 0;
    while (board.get(coordKey(x - dx * (neg + 2 + ext), y - dy * (neg + 2 + ext))) === mark) {
      ext++;
    }
    if (count + ext >= 4) {
      // Also check that in blocked-ends mode, creating 5 isn't double-blocked on both outer ends
      const farEnd = board.get(
        coordKey(x - dx * (neg + 2 + ext), y - dy * (neg + 2 + ext)),
      );
      if (ruleMode === 'freestyle' || count + ext >= 5 || !(farEnd === opponent && !posOpen)) {
        hasSplitFour = true;
      }
    }
  }
  if (!hasSplitFour && posOpen) {
    let ext = 0;
    while (board.get(coordKey(x + dx * (pos + 2 + ext), y + dy * (pos + 2 + ext))) === mark) {
      ext++;
    }
    if (count + ext >= 4) {
      const farEnd = board.get(
        coordKey(x + dx * (pos + 2 + ext), y + dy * (pos + 2 + ext)),
      );
      if (ruleMode === 'freestyle' || count + ext >= 5 || !(farEnd === opponent && !negOpen)) {
        hasSplitFour = true;
      }
    }
  }

  if (hasSplitFour) {
    return { score: 10_500, isWin: false, isOpenFour: false, isFour: true, isOpenThree: false };
  }

  if (count === 3) {
    if (openEnds === 2) {
      // Check if it has enough room to grow into an open 4 (not squeezed between opponents 1 cell out)
      const neg2 = board.get(coordKey(x - dx * (neg + 2), y - dy * (neg + 2)));
      const pos2 = board.get(coordKey(x + dx * (pos + 2), y + dy * (pos + 2)));
      if (neg2 === undefined || pos2 === undefined) {
        return { score: 8_500, isWin: false, isOpenFour: false, isFour: false, isOpenThree: true };
      }
      return { score: 1_200, isWin: false, isOpenFour: false, isFour: false, isOpenThree: false };
    }
    if (openEnds === 1) {
      const openDir = negOpen ? -1 : 1;
      const openStart = (negOpen ? neg : pos) + 2;
      const beyond = board.get(
        coordKey(x + dx * openDir * openStart, y + dy * openDir * openStart),
      );
      if (beyond === undefined) {
        return { score: 750, isWin: false, isOpenFour: false, isFour: false, isOpenThree: false };
      }
      return { score: 120, isWin: false, isOpenFour: false, isFour: false, isOpenThree: false };
    }
  }

  // Check broken open-3 (_XX_X_ or _X_XX_)
  if (count < 3 && openEnds === 2) {
    const neg2 = board.get(coordKey(x - dx * (neg + 2), y - dy * (neg + 2)));
    const neg3 = board.get(coordKey(x - dx * (neg + 3), y - dy * (neg + 3)));
    const pos2 = board.get(coordKey(x + dx * (pos + 2), y + dy * (pos + 2)));
    const pos3 = board.get(coordKey(x + dx * (pos + 3), y + dy * (pos + 3)));

    const leftBrokenThree = count === 2 && neg2 === mark && neg3 === undefined;
    const rightBrokenThree = count === 2 && pos2 === mark && pos3 === undefined;
    const midBrokenLeft =
      count === 1 &&
      neg2 === mark &&
      neg3 === mark &&
      board.get(coordKey(x - dx * (neg + 4), y - dy * (neg + 4))) === undefined;
    const midBrokenRight =
      count === 1 &&
      pos2 === mark &&
      pos3 === mark &&
      board.get(coordKey(x + dx * (pos + 4), y + dy * (pos + 4))) === undefined;

    if (leftBrokenThree || rightBrokenThree || midBrokenLeft || midBrokenRight) {
      return { score: 6_200, isWin: false, isOpenFour: false, isFour: false, isOpenThree: true };
    }
  }

  if (count === 2) {
    if (openEnds === 2) {
      return { score: 420, isWin: false, isOpenFour: false, isFour: false, isOpenThree: false };
    }
    if (openEnds === 1) {
      return { score: 85, isWin: false, isOpenFour: false, isFour: false, isOpenThree: false };
    }
  }

  if (count === 1) {
    if (openEnds === 2) {
      return { score: 24, isWin: false, isOpenFour: false, isFour: false, isOpenThree: false };
    }
    if (openEnds === 1) {
      return { score: 6, isWin: false, isOpenFour: false, isFour: false, isOpenThree: false };
    }
  }

  return { score: 0, isWin: false, isOpenFour: false, isFour: false, isOpenThree: false };
}

export function evaluateMovePotential(
  board: ReadonlyMap<string, Mark>,
  x: number,
  y: number,
  mark: Mark,
  ruleMode: RuleMode,
): number {
  let total = 0;
  let openFours = 0;
  let fours = 0;
  let openThrees = 0;

  for (const [dx, dy] of AXES) {
    const res = evaluateAxis(board, x, y, dx, dy, mark, ruleMode);
    if (res.isWin) return WIN_SCORE;
    total += res.score;
    if (res.isOpenFour) openFours++;
    if (res.isFour) fours++;
    if (res.isOpenThree) openThrees++;
  }

  // Fork synergies
  if (openFours >= 1 || fours >= 2) {
    total += 220_000;
  } else if (fours >= 1 && openThrees >= 1) {
    total += 160_000;
  } else if (openThrees >= 2) {
    total += 65_000;
  }

  return total;
}

interface ScoredCandidate {
  coord: Coord;
  score: number;
  attack: number;
  defense: number;
}

function rankCandidates(
  board: ReadonlyMap<string, Mark>,
  moves: readonly MoveRecord[],
  turn: Mark,
  ruleMode: RuleMode,
  radius = 2,
): ScoredCandidate[] {
  const opponent = otherMark(turn);
  const candidates = getCandidateCells(board, moves, radius);
  const lastMove = moves[moves.length - 1];
  const scored: ScoredCandidate[] = [];

  for (const c of candidates) {
    const attack = evaluateMovePotential(board, c.x, c.y, turn, ruleMode);
    const defense = evaluateMovePotential(board, c.x, c.y, opponent, ruleMode);
    // Small proximity bonus to last move breaks symmetric ties naturally
    const dist = lastMove
      ? Math.max(Math.abs(c.x - lastMove.x), Math.abs(c.y - lastMove.y))
      : 0;
    const proximityBonus = dist <= 1 ? 8 : dist === 2 ? 3 : 0;
    let score: number;
    if (attack >= WIN_SCORE) {
      score = WIN_SCORE * 4 + defense;
    } else if (defense >= WIN_SCORE) {
      score = WIN_SCORE * 2 + attack;
    } else {
      // Opponent open-3 / fork threats must be answered unless we create a forcing 4+ threat
      const defenseWeight = defense >= 6_200 && attack < 10_500 ? 1.35 : 1.0;
      score = attack * 1.12 + defense * defenseWeight + proximityBonus;
    }
    scored.push({
      coord: c,
      attack,
      defense,
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored;
}

function evaluateBoardHeuristic(
  board: Map<string, Mark>,
  moves: readonly MoveRecord[],
  maximizingMark: Mark,
  turn: Mark,
  ruleMode: RuleMode,
): number {
  const opponent = otherMark(maximizingMark);
  const candidates = getCandidateCells(board, moves, 1);
  let bestMax = 0;
  let bestMin = 0;
  let sumMax = 0;
  let sumMin = 0;

  for (const c of candidates) {
    const maxVal = evaluateMovePotential(board, c.x, c.y, maximizingMark, ruleMode);
    const minVal = evaluateMovePotential(board, c.x, c.y, opponent, ruleMode);
    if (maxVal > bestMax) bestMax = maxVal;
    if (minVal > bestMin) bestMin = minVal;
    sumMax += Math.min(maxVal, 20_000);
    sumMin += Math.min(minVal, 20_000);
  }

  const turnIsMax = turn === maximizingMark;
  const turnBest = turnIsMax ? bestMax : bestMin;
  if (turnBest >= WIN_SCORE) {
    return (turnIsMax ? 1 : -1) * (WIN_SCORE - 500);
  }

  return turnIsMax
    ? bestMax * 1.15 - bestMin + (sumMax - sumMin) * 0.08
    : bestMax - bestMin * 1.15 + (sumMax - sumMin) * 0.08;
}

interface SearchContext {
  nodesVisited: number;
  maximizingMark: Mark;
  ruleMode: RuleMode;
}

function alphabeta(
  board: Map<string, Mark>,
  moves: MoveRecord[],
  turn: Mark,
  depth: number,
  alpha: number,
  beta: number,
  ctx: SearchContext,
): number {
  ctx.nodesVisited++;
  if (depth === 0 || ctx.nodesVisited >= HARD_NODE_CAP) {
    return evaluateBoardHeuristic(board, moves, ctx.maximizingMark, turn, ctx.ruleMode);
  }

  const ranked = rankCandidates(board, moves, turn, ctx.ruleMode, depth >= 2 ? 2 : 1);
  if (ranked.length === 0) return 0;

  // Immediate winning shortcut inside search
  if (ranked.some(c => c.attack >= WIN_SCORE)) {
    const sign = turn === ctx.maximizingMark ? 1 : -1;
    return sign * (WIN_SCORE - (HARD_SEARCH_DEPTH - depth) * 100);
  }

  const limit = Math.min(ranked.length, depth >= 2 ? 6 : 5);
  const isMax = turn === ctx.maximizingMark;
  const nextTurn = otherMark(turn);

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < limit; i++) {
      const c = ranked[i].coord;
      const key = coordKey(c.x, c.y);
      board.set(key, turn);
      moves.push({ x: c.x, y: c.y, mark: turn, turn: moves.length + 1 });

      const val = alphabeta(board, moves, nextTurn, depth - 1, alpha, beta, ctx);

      moves.pop();
      board.delete(key);

      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta || ctx.nodesVisited >= HARD_NODE_CAP) break;
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < limit; i++) {
    const c = ranked[i].coord;
    const key = coordKey(c.x, c.y);
    board.set(key, turn);
    moves.push({ x: c.x, y: c.y, mark: turn, turn: moves.length + 1 });

    const val = alphabeta(board, moves, nextTurn, depth - 1, alpha, beta, ctx);

    moves.pop();
    board.delete(key);

    if (val < best) best = val;
    if (best < beta) beta = best;
    if (alpha >= beta || ctx.nodesVisited >= HARD_NODE_CAP) break;
  }
  return best;
}

export function chooseBestAiMove(
  state: CaroState,
  difficulty: AiDifficulty = 'medium',
): Coord | null {
  if (state.winner !== null) return null;

  if (state.moves.length === 0) {
    return { x: 0, y: 0 };
  }

  if (state.moves.length === 1) {
    const first = state.moves[0];
    const [dx, dy] = ADJACENT_OFFSETS[Math.floor(Math.random() * ADJACENT_OFFSETS.length)];
    return normalizeCoord(first.x + dx, first.y + dy);
  }

  const ranked = rankCandidates(state.board, state.moves, state.currentTurn, state.ruleMode);
  if (ranked.length === 0) return null;

  // Immediate tactical shortcuts for all difficulties:
  // 1) Win immediately if possible.
  const winMove = ranked.find(c => c.attack >= WIN_SCORE);
  if (winMove) return winMove.coord;

  // 2) Block opponent's immediate win if any.
  const blockMoves = ranked.filter(c => c.defense >= WIN_SCORE);
  if (blockMoves.length > 0) {
    blockMoves.sort((a, b) => b.attack + b.defense - (a.attack + a.defense));
    return blockMoves[0].coord;
  }

  if (difficulty === 'easy') {
    const pool = ranked.slice(0, Math.min(4, ranked.length));
    const weights = pool.map((_, idx) => Math.max(1, pool.length - idx));
    const totalWeight = weights.reduce((acc, w) => acc + w, 0);
    let pick = Math.random() * totalWeight;
    for (let i = 0; i < pool.length; i++) {
      pick -= weights[i];
      if (pick <= 0) return pool[i].coord;
    }
    return pool[0].coord;
  }

  // Urgent fork / open-4 forcing moves
  const forceAttack = ranked.find(c => c.attack >= 220_000);
  if (forceAttack) return forceAttack.coord;

  // Urgent open-4 / fork defense (e.g., blocking opponent's open-3 threat)
  const bestAttack = ranked.reduce((m, c) => Math.max(m, c.attack), 0);
  const urgentDefense = ranked.filter(c => c.defense >= 220_000);
  if (urgentDefense.length > 0 && bestAttack < 10_500) {
    urgentDefense.sort((a, b) => b.defense + b.attack - (a.defense + a.attack));
    return urgentDefense[0].coord;
  }

  if (difficulty === 'medium') {
    return ranked[0].coord;
  }

  // Hard: alpha-beta minimax over top ordered candidates with strict node cap
  const workBoard = new Map(state.board);
  const workMoves = [...state.moves];
  const ctx: SearchContext = {
    nodesVisited: 0,
    maximizingMark: state.currentTurn,
    ruleMode: state.ruleMode,
  };

  const limit = Math.min(ranked.length, HARD_MAX_CANDIDATES);
  let bestCoord = ranked[0].coord;
  let bestScore = -Infinity;
  const nextTurn = otherMark(state.currentTurn);

  for (let i = 0; i < limit; i++) {
    const candidate = ranked[i];
    const key = coordKey(candidate.coord.x, candidate.coord.y);
    workBoard.set(key, state.currentTurn);
    workMoves.push({
      x: candidate.coord.x,
      y: candidate.coord.y,
      mark: state.currentTurn,
      turn: workMoves.length + 1,
    });

    const val = alphabeta(
      workBoard,
      workMoves,
      nextTurn,
      HARD_SEARCH_DEPTH - 1,
      -Infinity,
      Infinity,
      ctx,
    );

    workMoves.pop();
    workBoard.delete(key);

    // Blend tiny heuristic tie-breaker so equal-value moves prefer higher immediate score
    const combined = val + candidate.score * 0.0001;
    if (combined > bestScore) {
      bestScore = combined;
      bestCoord = candidate.coord;
    }
    if (ctx.nodesVisited >= HARD_NODE_CAP) break;
  }

  return bestCoord;
}
