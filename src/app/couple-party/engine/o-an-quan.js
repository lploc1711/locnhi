import { requireMove } from './game-utils.js';

const P1_PITS = [0, 1, 2, 3, 4];
const P2_PITS = [6, 7, 8, 9, 10];
const RIGHT_QUAN_INDEX = 5;
const LEFT_QUAN_INDEX = 11;
const QUAN_POINTS = 10;

function isQuanPit(index) {
  return index === RIGHT_QUAN_INDEX || index === LEFT_QUAN_INDEX;
}

function getPlayerPits(player) {
  return player === 1 ? P1_PITS : P2_PITS;
}

function otherPlayer(player) {
  return player === 1 ? 2 : 1;
}

function pitTotalStones(pit) {
  return pit.small + pit.quan;
}

function stepPit(index, delta) {
  return (index + delta + 12) % 12;
}

function directionDelta(player, direction) {
  if (player === 1) {
    return direction === 'right' ? 1 : -1;
  }
  return direction === 'right' ? -1 : 1;
}

function createInitialGame(firstPlayer = 1) {
  const pits = Array.from({ length: 12 }, (_, index) => {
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
    currentPlayer: firstPlayer,
    scores: {
      1: { small: 0, quan: 0, debt: 0 },
      2: { small: 0, quan: 0, debt: 0 },
    },
    gameOver: false,
    winner: null,
  };
}

function cloneGameState(state) {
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

function rawScore(score) {
  return score.small + score.quan * QUAN_POINTS;
}

function netScore(state, player) {
  const self = state.scores[player];
  const opp = state.scores[otherPlayer(player)];
  return rawScore(self) - self.debt + opp.debt;
}

function isValidMove(state, pitIndex) {
  if (state.gameOver) return false;
  if (!Number.isSafeInteger(pitIndex)) return false;
  const validPits = getPlayerPits(state.currentPlayer);
  if (!validPits.includes(pitIndex)) return false;
  return state.pits[pitIndex].small > 0;
}

function finalizeIfGameOver(state) {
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

  const p1Net = netScore(state, 1);
  const p2Net = netScore(state, 2);
  state.gameOver = true;
  state.winner = p1Net > p2Net ? 1 : p2Net > p1Net ? 2 : 'tie';
  return true;
}

function resupplyIfRowEmpty(state, player) {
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
}

function simulateMove(state, pitIndex, direction) {
  const next = cloneGameState(state);
  const player = next.currentPlayer;
  const delta = directionDelta(player, direction);

  let currentIndex = pitIndex;
  let hand = next.pits[currentIndex].small;
  next.pits[currentIndex].small = 0;
  let safetySteps = 0;

  while (safetySteps < 500) {
    safetySteps += 1;
    while (hand > 0) {
      currentIndex = stepPit(currentIndex, delta);
      next.pits[currentIndex].small += 1;
      hand -= 1;
    }

    const nextIdx = stepPit(currentIndex, delta);
    const nextPit = next.pits[nextIdx];
    const nextTotal = pitTotalStones(nextPit);

    if (nextPit.isQuan && nextTotal > 0) {
      break;
    }

    if (!nextPit.isQuan && nextTotal > 0) {
      hand = nextPit.small;
      nextPit.small = 0;
      currentIndex = nextIdx;
      continue;
    }

    let emptyIdx = nextIdx;
    while (true) {
      const targetIdx = stepPit(emptyIdx, delta);
      const targetPit = next.pits[targetIdx];
      const targetTotal = pitTotalStones(targetPit);

      if (targetTotal === 0) {
        break;
      }

      next.scores[player].small += targetPit.small;
      next.scores[player].quan += targetPit.quan;
      targetPit.small = 0;
      targetPit.quan = 0;

      const afterCaptureIdx = stepPit(targetIdx, delta);
      if (pitTotalStones(next.pits[afterCaptureIdx]) > 0) {
        break;
      }
      emptyIdx = afterCaptureIdx;
    }
    break;
  }

  requireMove(safetySteps < 500, 'Move exceeded maximum safety step limit.');

  if (!finalizeIfGameOver(next)) {
    const nextPlayer = otherPlayer(player);
    next.currentPlayer = nextPlayer;
    resupplyIfRowEmpty(next, nextPlayer);
  }

  return next;
}

function settings(input) {
  if (input === undefined || input === null) return {};
  requireMove(typeof input === 'object' && !Array.isArray(input), 'Invalid game settings.');
  return {};
}

function start(_config, _now, _random, round = 1) {
  const firstPlayer = ((round - 1) % 2) + 1;
  return {
    stage: 'playing',
    game: createInitialGame(firstPlayer),
    moveSeq: 0,
    lastMove: null,
    winner: null,
    reason: null,
  };
}

function play(state, seat, action) {
  requireMove(state.stage === 'playing', 'The game is already finished.');
  requireMove(action && typeof action === 'object' && !Array.isArray(action), 'Invalid move.');

  switch (action.op) {
    case 'sow': {
      requireMove(action.seq === state.moveSeq, 'The board changed. Try again.');
      const player = seat === 0 ? 1 : 2;
      requireMove(state.game.currentPlayer === player, 'Wait for your turn.');
      requireMove(isValidMove(state.game, action.pit), 'Choose one of your non-empty pits.');
      requireMove(
        action.direction === 'left' || action.direction === 'right',
        'Choose a valid sowing direction.',
      );

      const beforeState = cloneGameState(state.game);
      const nextGame = simulateMove(state.game, action.pit, action.direction);

      state.moveSeq += 1;
      state.lastMove = {
        seq: state.moveSeq,
        seat,
        pit: action.pit,
        direction: action.direction,
        beforeState,
      };
      state.game = nextGame;

      if (nextGame.gameOver) {
        const winSeat = nextGame.winner === 1 ? 0 : nextGame.winner === 2 ? 1 : -1;
        state.stage = 'finished';
        state.winner = winSeat;
        state.reason = 'mandarins_empty';
        return {
          winner: winSeat,
          reason: 'mandarins_empty',
          scores: [netScore(nextGame, 1), netScore(nextGame, 2)],
        };
      }
      return;
    }
    case 'resign': {
      const winSeat = 1 - seat;
      state.stage = 'finished';
      state.winner = winSeat;
      state.reason = 'resign';
      state.game.gameOver = true;
      state.game.winner = winSeat === 0 ? 1 : 2;
      return {
        winner: winSeat,
        reason: 'resign',
        scores: [netScore(state.game, 1), netScore(state.game, 2)],
      };
    }
    default:
      requireMove(false, 'Invalid move.');
  }
}

function view(state, seat) {
  return {
    stage: state.stage,
    seat,
    game: state.game,
    moveSeq: state.moveSeq,
    lastMove: state.lastMove,
    winner: state.winner,
    reason: state.reason,
  };
}

export const oAnQuan = { settings, start, play, view };
