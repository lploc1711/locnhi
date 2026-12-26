import { integer, requireMove } from './game-utils.js';

export const COORD_LIMIT = 5000;

const AXES = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

function keyOf(x, y) {
  return `${x},${y}`;
}

export function checkWin(board, x, y, seat, blockTwoEnds) {
  for (const [dx, dy] of AXES) {
    const neg = [];
    for (let step = 1; ; step += 1) {
      const nx = x - dx * step;
      const ny = y - dy * step;
      if (board[keyOf(nx, ny)] !== seat) break;
      neg.push({ x: nx, y: ny });
    }
    neg.reverse();

    const pos = [];
    for (let step = 1; ; step += 1) {
      const nx = x + dx * step;
      const ny = y + dy * step;
      if (board[keyOf(nx, ny)] !== seat) break;
      pos.push({ x: nx, y: ny });
    }

    const cells = [...neg, { x, y }, ...pos];
    if (cells.length >= 5) {
      if (cells.length > 5 || !blockTwoEnds) return cells;
      const first = cells[0];
      const last = cells[cells.length - 1];
      const blockedBefore = board[keyOf(first.x - dx, first.y - dy)] === 1 - seat;
      const blockedAfter = board[keyOf(last.x + dx, last.y + dy)] === 1 - seat;
      if (!(blockedBefore && blockedAfter)) return cells;
    }
  }
  return null;
}

function recomputeBounds(moves) {
  if (moves.length === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  }
  let minX = moves[0].x;
  let maxX = moves[0].x;
  let minY = moves[0].y;
  let maxY = moves[0].y;
  for (let i = 1; i < moves.length; i += 1) {
    const m = moves[i];
    if (m.x < minX) minX = m.x;
    if (m.x > maxX) maxX = m.x;
    if (m.y < minY) minY = m.y;
    if (m.y > maxY) maxY = m.y;
  }
  return { minX, maxX, minY, maxY };
}

function settings(input) {
  if (input === undefined || input === null) return { blockTwoEnds: true };
  requireMove(
    typeof input === 'object' && !Array.isArray(input) && typeof input.blockTwoEnds === 'boolean',
    'Invalid rule settings.',
  );
  return { blockTwoEnds: input.blockTwoEnds };
}

function start(config, _now, _random, round = 1) {
  const firstSeat = (round - 1) % 2;
  return {
    stage: 'playing',
    blockTwoEnds: config.blockTwoEnds,
    firstSeat,
    turn: firstSeat,
    board: {},
    moves: [],
    lastMove: null,
    winner: null,
    winLine: [],
    reason: null,
    drawOffer: null,
    undoRequest: null,
    bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
  };
}

function play(state, seat, action) {
  requireMove(state.stage === 'playing', 'The game is already finished.');
  requireMove(action && typeof action === 'object' && !Array.isArray(action), 'Invalid move.');

  switch (action.op) {
    case 'place': {
      requireMove(state.turn === seat, 'Wait for your turn.');
      const x = integer(action.x, -COORD_LIMIT, COORD_LIMIT, 'Coordinates are out of bounds.');
      const y = integer(action.y, -COORD_LIMIT, COORD_LIMIT, 'Coordinates are out of bounds.');
      const cellKey = keyOf(x, y);
      requireMove(state.board[cellKey] === undefined, 'That cell is already occupied.');

      state.board[cellKey] = seat;
      const move = { x, y, seat };
      state.moves.push(move);
      state.lastMove = move;
      state.drawOffer = null;
      state.undoRequest = null;

      if (state.moves.length === 1) {
        state.bounds = { minX: x, maxX: x, minY: y, maxY: y };
      } else {
        if (x < state.bounds.minX) state.bounds.minX = x;
        if (x > state.bounds.maxX) state.bounds.maxX = x;
        if (y < state.bounds.minY) state.bounds.minY = y;
        if (y > state.bounds.maxY) state.bounds.maxY = y;
      }

      const winLine = checkWin(state.board, x, y, seat, state.blockTwoEnds);
      if (winLine) {
        state.stage = 'finished';
        state.winner = seat;
        state.winLine = winLine;
        state.reason = 'five-in-a-row';
        return {
          winner: seat,
          reason: 'five-in-a-row',
          moves: state.moves.length,
          winLine,
        };
      }
      state.turn = 1 - seat;
      return;
    }
    case 'resign': {
      state.stage = 'finished';
      state.winner = 1 - seat;
      state.reason = 'resign';
      state.drawOffer = null;
      state.undoRequest = null;
      return {
        winner: 1 - seat,
        reason: 'resign',
        moves: state.moves.length,
      };
    }
    case 'draw-offer': {
      requireMove(state.drawOffer !== seat, 'Draw offer already sent.');
      state.drawOffer = seat;
      return;
    }
    case 'draw-accept': {
      requireMove(state.drawOffer === 1 - seat, 'No draw offer is pending.');
      state.stage = 'finished';
      state.winner = -1;
      state.reason = 'draw-agreed';
      state.drawOffer = null;
      state.undoRequest = null;
      return {
        winner: -1,
        reason: 'draw-agreed',
        moves: state.moves.length,
      };
    }
    case 'draw-decline': {
      requireMove(state.drawOffer === 1 - seat, 'No draw offer is pending.');
      state.drawOffer = null;
      return;
    }
    case 'undo-request': {
      requireMove(
        state.moves.length > 0 &&
          state.moves[state.moves.length - 1].seat === seat &&
          state.turn !== seat &&
          state.undoRequest !== seat,
        'Cannot undo right now.',
      );
      state.undoRequest = seat;
      return;
    }
    case 'undo-accept': {
      requireMove(state.undoRequest === 1 - seat, 'No undo request is pending.');
      requireMove(state.moves.length > 0, 'Cannot undo right now.');
      const removed = state.moves.pop();
      delete state.board[keyOf(removed.x, removed.y)];
      state.lastMove = state.moves.length > 0 ? state.moves[state.moves.length - 1] : null;
      state.bounds = recomputeBounds(state.moves);
      state.turn = removed.seat;
      state.undoRequest = null;
      return;
    }
    case 'undo-decline': {
      requireMove(state.undoRequest === 1 - seat, 'No undo request is pending.');
      state.undoRequest = null;
      return;
    }
    default:
      requireMove(false, 'Invalid move.');
  }
}

function view(state, seat) {
  return {
    stage: state.stage,
    blockTwoEnds: state.blockTwoEnds,
    firstSeat: state.firstSeat,
    turn: state.turn,
    seat,
    moves: state.moves,
    lastMove: state.lastMove,
    winner: state.winner,
    winLine: state.winLine,
    reason: state.reason,
    drawOffer: state.drawOffer,
    undoRequest: state.undoRequest,
    bounds: state.bounds,
  };
}

export const caro = { settings, start, play, view };
