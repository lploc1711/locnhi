import { describe, expect, it } from 'vitest';
import {
  LEFT_QUAN_INDEX,
  P1_PITS,
  P2_PITS,
  RIGHT_QUAN_INDEX,
  chooseBestAiMove,
  createInitialState,
  netScore,
  simulateMove,
} from './o-an-quan-engine';

describe('o-an-quan-engine', () => {
  it('initializes 12 pits with 70 total points', () => {
    const state = createInitialState();
    expect(state.pits).toHaveLength(12);
    for (const idx of [...P1_PITS, ...P2_PITS]) {
      expect(state.pits[idx].small).toBe(5);
      expect(state.pits[idx].quan).toBe(0);
    }
    expect(state.pits[RIGHT_QUAN_INDEX].quan).toBe(1);
    expect(state.pits[LEFT_QUAN_INDEX].quan).toBe(1);
    expect(state.currentPlayer).toBe(1);
    expect(state.gameOver).toBe(false);
  });

  it('stops when the next pit is a non-empty Mandarin (Ô quan) pit', () => {
    const state = createInitialState();
    // Clear all small pits except pit 4 = 1 stone; pit 5 (Right Quan) has 1 quan
    state.pits.forEach(p => {
      if (!p.isQuan) p.small = 0;
    });
    state.pits[4].small = 1;
    state.pits[6].small = 2; // P2 still has stones so no resupply needed

    const res = simulateMove(state, 4, 'left');
    // Pit 4 -> drops into pit 3, next is pit 2 (empty), after is pit 1 (empty) -> double empty stop
    expect(res.steps.some(s => s.type === 'double-empty-stop')).toBe(true);

    // Now test pit 3 with 1 stone moving right -> drops in pit 4, next is pit 5 (Right Quan with 1 quan) -> mandarin-stop!
    const state2 = createInitialState();
    state2.pits.forEach(p => {
      if (!p.isQuan) p.small = 0;
    });
    state2.pits[3].small = 1;
    state2.pits[6].small = 2;

    const res2 = simulateMove(state2, 3, 'right');
    expect(res2.steps.some(s => s.type === 'mandarin-stop' && s.pitIndex === RIGHT_QUAN_INDEX)).toBe(true);
    expect(res2.capturedPoints).toBe(0);
  });

  it('performs relay sowing (bốc tiếp) and chain capture (ăn liên tiếp)', () => {
    const state = createInitialState();
    state.pits.forEach(p => {
      p.small = 0;
      p.quan = 0;
    });
    // Pit 0 (1 stone) -> drops at 1 -> next is pit 2 (1 stone) -> relay picks up 1 from pit 2 -> drops at 3.
    // Pit 4 is empty (0), Pit 5 (Quan) has 1 quan (10 pts), Pit 6 is empty (0), Pit 7 has 3 small stones (3 pts), Pit 8 is non-empty (1).
    state.pits[0].small = 1;
    state.pits[2].small = 1;
    state.pits[5].quan = 1;
    state.pits[7].small = 3;
    state.pits[8].small = 1;
    state.pits[11].quan = 1; // keep Left Quan non-empty so endgame sweep doesn't trigger

    const res = simulateMove(state, 0, 'right');
    expect(res.steps.some(s => s.type === 'pickup' && s.isRelay && s.pitIndex === 2)).toBe(true);
    expect(res.capturedPoints).toBe(13);
    expect(res.nextState.scores[1].quan).toBe(1);
    expect(res.nextState.scores[1].small).toBe(3);
  });

  it('resupplies an empty row from own score or borrows from opponent with debt', () => {
    const state = createInitialState();
    state.pits.forEach(p => {
      if (!p.isQuan) p.small = 0;
    });
    // P1 moves pit 0 -> 1 stone left -> drops in pit 1, stops on double empty (2, 3).
    // P2 has 0 stones in all P2_PITS and 2 stones in score -> must borrow 3 from P1!
    state.pits[0].small = 1;
    state.scores[1].small = 6;
    state.scores[2].small = 2;

    const res = simulateMove(state, 0, 'right');
    expect(res.steps.some(s => s.type === 'resupply' && s.player === 2 && s.borrowed === 3)).toBe(true);
    expect(res.nextState.scores[2].debt).toBe(3);
    expect(res.nextState.scores[1].small).toBe(3);
    for (const idx of P2_PITS) {
      expect(res.nextState.pits[idx].small).toBe(1);
    }
    // Net scores conserve total points (5 resupplied stones are now on the board)
    expect(netScore(res.nextState, 1)).toBe(6);
    expect(netScore(res.nextState, 2)).toBe(-3);
  });

  it('ends the game and sweeps remaining stones when both Ô quan pits are empty', () => {
    const state = createInitialState();
    state.pits.forEach(p => {
      p.small = 0;
      p.quan = 0;
    });
    // Left Quan is already empty; Right Quan has 1 small stone.
    // P1 pit 3 has 1 stone moving right -> drops in 4, pit 5 (Right Quan) is... wait, to capture pit 5, pit 4 must be empty!
    // So P1 pit 2 has 1 stone moving right -> drops in 3; pit 4 is empty; pit 5 has 2 small stones!
    state.pits[2].small = 1;
    state.pits[5].small = 2;
    state.pits[0].small = 3; // 3 + 1 dropped at pit 3 = 4 remaining P1 stones to sweep
    state.pits[8].small = 6; // remaining P2 stones to sweep

    const res = simulateMove(state, 2, 'right');
    expect(res.nextState.gameOver).toBe(true);
    expect(res.nextState.scores[1].small).toBe(6); // 2 captured + 4 swept
    expect(res.nextState.scores[2].small).toBe(6); // 6 swept
    expect(res.nextState.winner).toBe('tie');
  });

  it('AI chooses a capturing move when available', () => {
    const state = createInitialState();
    state.currentPlayer = 2;
    state.pits.forEach(p => {
      p.small = 0;
      p.quan = 0;
    });
    state.pits[11].quan = 1;
    state.pits[5].quan = 1;
    // P2 pit 8 has 1 stone: moving right (delta -1) drops in 7, pit 6 is empty, pit 5 has 1 quan (10 pts)!
    state.pits[8].small = 1;
    state.pits[10].small = 2;

    const move = chooseBestAiMove(state);
    expect(move).toEqual({ pitIndex: 8, direction: 'right' });
  });
});
