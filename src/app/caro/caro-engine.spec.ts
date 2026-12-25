import { describe, expect, it } from 'vitest';
import {
  applyMove,
  canPlace,
  checkWinAt,
  chooseBestAiMove,
  computeBounds,
  coordKey,
  createInitialState,
  getCandidateCells,
  normalizeCoord,
  parseCoordKey,
  undoMoves,
} from './caro-engine';

function playSequence(
  coords: Array<[number, number]>,
  ruleMode: 'blocked-ends' | 'freestyle' = 'blocked-ends',
) {
  let state = createInitialState(ruleMode, 'X');
  for (const [x, y] of coords) {
    state = applyMove(state, x, y);
  }
  return state;
}

describe('Caro Infinite Zone engine', () => {
  it('normalizes -0 coordinates and parses keys cleanly', () => {
    expect(coordKey(-0, -0)).toBe('0,0');
    expect(Object.is(normalizeCoord(-0, -0).x, 0)).toBe(true);
    expect(Object.is(normalizeCoord(-0, -0).y, 0)).toBe(true);
    expect(parseCoordKey('-42,137')).toEqual({ x: -42, y: 137 });
  });

  it('supports arbitrarily large positive and negative coordinates and tracks ZoneBounds', () => {
    let state = createInitialState();
    state = applyMove(state, -100, 50);
    state = applyMove(state, 200, -75);

    expect(state.bounds).toEqual({
      minX: -100,
      maxX: 200,
      minY: -75,
      maxY: 50,
      width: 301,
      height: 126,
    });
    expect(computeBounds([])).toBeNull();
    expect(canPlace(state, -100, 50)).toBe(false);
    expect(canPlace(state, 1.5, 0)).toBe(false);
    expect(canPlace(state, -101, 50)).toBe(true);
  });

  it('detects 5-in-a-row win across all 4 axes', () => {
    const axes: Array<[number, number]> = [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ];

    for (const [dx, dy] of axes) {
      const moves: Array<[number, number]> = [];
      for (let i = 0; i < 5; i++) {
        moves.push([-10 + i * dx, 20 + i * dy]);
        if (i < 4) moves.push([100 + i, 100]);
      }
      const state = playSequence(moves);
      expect(state.winner).toBe('X');
      expect(state.winningLine).toHaveLength(5);
      expect(canPlace(state, 500, 500)).toBe(false);
    }
  });

  it('enforces blocked-ends rule vs freestyle rule', () => {
    // O X X X X _ O -> placing X at (4,0) forms exact 5 blocked on both ends by O
    const board = new Map<string, 'X' | 'O'>([
      ['-1,0', 'O'],
      ['0,0', 'X'],
      ['1,0', 'X'],
      ['2,0', 'X'],
      ['3,0', 'X'],
      ['4,0', 'X'],
      ['5,0', 'O'],
    ]);

    expect(checkWinAt(board, 4, 0, 'X', 'blocked-ends')).toBeNull();
    expect(checkWinAt(board, 4, 0, 'X', 'freestyle')).toHaveLength(5);

    // Single blocked end still wins in blocked-ends mode
    board.delete('5,0');
    expect(checkWinAt(board, 4, 0, 'X', 'blocked-ends')).toHaveLength(5);

    // 6-in-a-row blocked on both ends still wins in blocked-ends mode
    board.set('5,0', 'X');
    board.set('6,0', 'O');
    expect(checkWinAt(board, 5, 0, 'X', 'blocked-ends')).toHaveLength(6);
  });

  it('undoes single, multiple, winning, and all moves cleanly', () => {
    let state = playSequence([
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
      [2, 0],
      [2, 1],
      [3, 0],
      [3, 1],
      [4, 0], // X wins
    ]);
    expect(state.winner).toBe('X');

    state = undoMoves(state, 1);
    expect(state.winner).toBeNull();
    expect(state.winningLine).toHaveLength(0);
    expect(state.currentTurn).toBe('X');
    expect(state.moves).toHaveLength(8);

    state = undoMoves(state, 2);
    expect(state.moves).toHaveLength(6);
    expect(state.currentTurn).toBe('X');

    state = undoMoves(state, 99);
    expect(state.moves).toHaveLength(0);
    expect(state.bounds).toBeNull();
    expect(state.lastMove).toBeNull();
    expect(state.currentTurn).toBe('X');
  });

  it('generates deduped candidate cells around moves on negative coords', () => {
    const state = playSequence([
      [-50, -50],
      [-49, -50],
    ]);
    const candidates = getCandidateCells(state.board, state.moves, 1);
    const keys = candidates.map(c => coordKey(c.x, c.y));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain('-50,-50');
    expect(keys).not.toContain('-49,-50');
    expect(keys).toContain('-51,-50');
  });

  it('AI takes immediate winning move including far negative coordinates', () => {
    let state = createInitialState('blocked-ends', 'O');
    // O has 4 in a row around (-20, -30)
    const seq: Array<[number, number]> = [
      [-20, -30], // O
      [0, 0], // X
      [-19, -30], // O
      [0, 1], // X
      [-18, -30], // O
      [0, 2], // X
      [-17, -30], // O
      [5, 5], // X
    ];
    for (const [x, y] of seq) {
      state = applyMove(state, x, y);
    }

    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const pick = chooseBestAiMove(state, diff);
      expect(pick).not.toBeNull();
      const after = applyMove(state, pick!.x, pick!.y);
      expect(after.winner).toBe('O');
    }
  });

  it('AI blocks opponent immediate 4-in-a-row threat', () => {
    let state = createInitialState('blocked-ends', 'X');
    // X threatens 5 horizontally at (4,0) and (-1,0)
    const seq: Array<[number, number]> = [
      [0, 0], // X
      [0, 2], // O
      [1, 0], // X
      [1, 2], // O
      [2, 0], // X
      [2, 2], // O
      [3, 0], // X
    ];
    for (const [x, y] of seq) {
      state = applyMove(state, x, y);
    }

    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const pick = chooseBestAiMove(state, diff);
      expect(pick).not.toBeNull();
      expect(pick!.y).toBe(0);
      expect(pick!.x === -1 || pick!.x === 4).toBe(true);
    }
  });

  it('AI respects blocked-ends rule and ignores dead double-blocked 5', () => {
    let state = createInitialState('blocked-ends', 'X');
    // X has 4 in a row with O already blocking (-1,0).
    // Placing O at (4,0) blocks the open end; once O is there, (4,0) isn't empty.
    // Build a line where X's ONLY 5 is already blocked by O on both ends at (-1,0) and (4,0)
    // wait: if X is at 0,1,2,3 and empty at 4 and O at -1,5 -> placing X at 4 creates dead 5!
    const board = new Map<string, 'X' | 'O'>([
      ['-1,0', 'O'],
      ['0,0', 'X'],
      ['1,0', 'X'],
      ['2,0', 'X'],
      ['3,0', 'X'],
      ['5,0', 'O'],
    ]);
    // X would NOT win by playing (4,0) under blocked-ends
    const testAfterX = new Map(board);
    testAfterX.set('4,0', 'X');
    expect(checkWinAt(testAfterX, 4, 0, 'X', 'blocked-ends')).toBeNull();

    // Give O a real winning move at (10,10) so AI must prefer winning over "blocking" dead 5
    board.set('6,10', 'O');
    board.set('7,10', 'O');
    board.set('8,10', 'O');
    board.set('9,10', 'O');
    const moves = Array.from(board.entries()).map(([k, mark], idx) => {
      const c = parseCoordKey(k);
      return { x: c.x, y: c.y, mark, turn: idx + 1 };
    });
    state = {
      board,
      moves,
      currentTurn: 'O',
      startingPlayer: 'X',
      ruleMode: 'blocked-ends',
      winner: null,
      winningLine: [],
      lastMove: moves[moves.length - 1],
      bounds: computeBounds(moves),
    };

    const pick = chooseBestAiMove(state, 'hard');
    expect(pick).not.toBeNull();
    expect(pick!.y).toBe(10);
    expect(pick!.x === 5 || pick!.x === 10).toBe(true);
    expect(applyMove(state, pick!.x, pick!.y).winner).toBe('O');
  });

  it('AI defends open-3 threat on medium and hard difficulties', () => {
    const state = playSequence([
      [0, 0], // X
      [0, 2], // O
      [1, 0], // X
      [1, 2], // O
      [2, 0], // X -> open 3 on y=0
    ]);

    for (const diff of ['medium', 'hard'] as const) {
      const pick = chooseBestAiMove(state, diff);
      expect(pick).not.toBeNull();
      expect(pick!.y).toBe(0);
      expect(pick!.x === -1 || pick!.x === 3).toBe(true);
    }
  });
});
