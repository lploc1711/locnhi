import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { replay, roomView } from '../src/app/couple-party/engine/replay.js';
import { puzzles, seededRandom } from '../src/app/couple-party/engine/puzzles.js';
import { questions } from '../src/app/couple-party/engine/questions.js';
import bank from '../src/app/couple-party/engine/questions.json' with { type: 'json' };

const code = '1234567890abcdef1234567890abcdef';
const host = { uid: 'host', name: 'Host' };
const guest = { uid: 'guest', name: 'Guest' };
const meta = { host, guest, game: 'couple-questions' };
const config = { mode: 'guess', count: 1, categories: ['habits'] };
const event = (uid, type, revision, action = {}, at = 100, round = 2) => ({
  uid, type, revision, round, at, kind: action.kind ?? '', prompt: action.kind === 'submit' || action.kind === 'skip' ? '2_0' : '',
  payload: JSON.stringify(action),
});
const setup = value => ({
  1: event('guest', 'join', 0),
  2: event('host', 'configure', 2, value, 100, 1),
  3: event('host', 'ready', 3),
  4: event('guest', 'ready', 3),
});
const missing = async () => undefined;

test('revealed answers determine scores and do not appear in the public log', async () => {
  const events = setup(config);
  events[5] = event('host', 'play', 5, { kind: 'submit', index: 0 });
  let rendered = await replay(code, meta, events, missing);
  assert.deepEqual(roomView(rendered.room, 1).state.submitted, [true, false]);
  assert.equal(roomView(rendered.room, 1).state.responses, undefined);
  events[6] = event('guest', 'play', 5, { kind: 'submit', index: 0 });
  rendered = await replay(code, meta, events, missing);
  assert.equal(rendered.blocked, true);
  assert.equal(roomView(rendered.room, 0).state.responses, undefined);
  const answers = [{ choice: 0, guess: 2 }, { choice: 2, guess: 1 }];
  rendered = await replay(code, meta, events, async () => answers);
  assert.deepEqual(roomView(rendered.room, 1).state.scores, [1, 0]);
  assert.deepEqual(roomView(rendered.room, 0).state.responses, answers);
  events[7] = event('host', 'play', 7, { kind: 'next', index: 0 });
  events[8] = event('guest', 'play', 7, { kind: 'next', index: 0 });
  events[9] = event('host', 'rematch', 9);
  events[10] = event('guest', 'rematch', 9);
  rendered = await replay(code, meta, events, async () => answers);
  assert.equal(rendered.room.round, 3);
  assert.equal(rendered.room.phase, 'PLAYING');
  assert.equal(roomView(rendered.room, 1).state.responses, undefined);
});

test('skipping keeps an unanswered response private', async () => {
  const events = setup({ ...config, mode: 'deep' });
  events[5] = event('host', 'play', 5, { kind: 'submit', index: 0 });
  events[6] = event('guest', 'play', 5, { kind: 'skip', index: 0 });
  const { room } = await replay(code, meta, events, () => { throw new Error('Attempt to read skipped answer'); });
  assert.equal(roomView(room, 1).state.stage, 'skipped');
  assert.equal(roomView(room, 1).state.responses, undefined);
});

test('puzzle replay produces equal initial boards and independent moves', async () => {
  const events = setup({ type: 'memory', difficulty: 0 });
  const puzzleMeta = { ...meta, game: 'puzzle-battle' };
  let rendered = await replay(code, puzzleMeta, events, missing);
  assert.equal(roomView(rendered.room, 0).state.board, undefined);
  events[5] = event('guest', 'tick', 5, {}, 4100);
  rendered = await replay(code, puzzleMeta, events, missing);
  assert.deepEqual(roomView(rendered.room, 0).state.board, roomView(rendered.room, 1).state.board);
  events[6] = event('host', 'play', 6, { heat: 1, sequence: 0, move: { index: 0 } }, 4200);
  rendered = await replay(code, puzzleMeta, events, missing);
  assert.notEqual(roomView(rendered.room, 0).state.board.cells[0], null);
  assert.equal(roomView(rendered.room, 1).state.board.cells[0], null);
  const restored = await replay(code, puzzleMeta, events, missing);
  assert.deepEqual(rendered.room, restored.room);
});

test('all six puzzle types can generate unfinished boards', () => {
  assert.equal(Object.keys(puzzles).length, 6);
  for (const puzzle of Object.values(puzzles)) {
    for (const level of [0, 1, 2]) {
      const board = puzzle.generate(level, seededRandom(71));
      assert.deepEqual(board, puzzle.generate(level, seededRandom(71)));
      assert.ok(puzzle.progress(board) < puzzle.target(board));
    }
  }
});

test('question bank has 100 valid bilingual questions across 10 categories', () => {
  const expectedCategories = [
    'habits', 'love', 'memories', 'emotions', 'funny',
    'future', 'communication', 'romance', 'dates', 'whatif',
  ];
  assert.equal(bank.length, 100);

  const ids = new Set();
  const counts = new Map();
  const isLocalizedPair = pair =>
    Array.isArray(pair) && pair.length === 2 &&
    pair.every(value => typeof value === 'string' && value.trim().length > 0);

  for (const entry of bank) {
    assert.equal(typeof entry.id, 'string');
    assert.ok(entry.id.trim().length > 0);
    assert.ok(!ids.has(entry.id), `Duplicate question id: ${entry.id}`);
    ids.add(entry.id);

    assert.ok(expectedCategories.includes(entry.category), `Unexpected category: ${entry.category}`);
    counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);

    assert.ok(isLocalizedPair(entry.prompt), `Invalid prompt on ${entry.id}`);
    assert.ok(Array.isArray(entry.choices) && entry.choices.length === 4, `Expected 4 choices on ${entry.id}`);
    const enChoices = new Set();
    const viChoices = new Set();
    for (const choice of entry.choices) {
      assert.ok(isLocalizedPair(choice), `Invalid choice on ${entry.id}`);
      enChoices.add(choice[0].trim());
      viChoices.add(choice[1].trim());
    }
    assert.equal(enChoices.size, 4, `Duplicate English choices on ${entry.id}`);
    assert.equal(viChoices.size, 4, `Duplicate Vietnamese choices on ${entry.id}`);
  }

  for (const category of expectedCategories) {
    assert.equal(counts.get(category), 10, `Expected 10 questions in ${category}`);
  }

  const componentSource = readFileSync(
    new URL('../src/app/couple-party/games/couple-questions.ts', import.meta.url),
    'utf8',
  );
  const blockMatch = componentSource.match(/const CATEGORIES: Record<string, Localized> = \{([\s\S]*?)\};/);
  assert.ok(blockMatch, 'Could not find CATEGORIES map in couple-questions.ts');
  const uiCategories = new Set([...blockMatch[1].matchAll(/^\s*([a-z]+):/gm)].map(match => match[1]));
  assert.deepEqual([...uiCategories].sort(), [...expectedCategories].sort());
});

test('couple questions settings accept up to 20 questions including new categories', () => {
  const selected = ['dates', 'whatif'];
  const valid = questions.settings({ mode: 'same', count: 20, categories: selected });
  assert.equal(valid.count, 20);
  assert.deepEqual(valid.categories, selected);

  assert.throws(() => questions.settings({ mode: 'same', count: 0, categories: selected }), /1 and 20/);
  assert.throws(() => questions.settings({ mode: 'same', count: 21, categories: selected }), /1 and 20/);

  const state = questions.start(valid, 100, seededRandom(17));
  assert.equal(state.queue.length, 20);
  assert.equal(new Set(state.queue).size, 20);
  const byId = new Map(bank.map(question => [question.id, question]));
  assert.ok(state.queue.every(id => selected.includes(byId.get(id)?.category)));
});

test('caro replay handles infinite coords, blockTwoEnds, undo, draw, resign, and rematch rotation', async () => {
  const caroMeta = { host, guest, game: 'caro' };
  const playEvt = (uid, rev, round, op, extra = {}) => ({
    uid, type: 'play', kind: '', prompt: '', round, revision: rev, at: 100,
    payload: JSON.stringify({ op, ...extra }),
  });
  const base = {
    1: { uid: 'guest', type: 'join', kind: '', prompt: '', round: 1, revision: 0, payload: '{}', at: 100 },
    2: { uid: 'host', type: 'ready', kind: '', prompt: '', round: 1, revision: 2, payload: '{}', at: 100 },
    3: { uid: 'guest', type: 'ready', kind: '', prompt: '', round: 1, revision: 3, payload: '{}', at: 100 },
  };

  // Blocked 5-in-a-row should NOT win under default blockTwoEnds: true
  const blocked = { ...base };
  blocked[4] = playEvt('host', 4, 1, 'place', { x: -10, y: -5 }); // X
  blocked[5] = playEvt('guest', 5, 1, 'place', { x: -11, y: -5 }); // O blocks left
  blocked[6] = playEvt('host', 6, 1, 'place', { x: -9, y: -5 }); // X
  blocked[7] = playEvt('guest', 7, 1, 'place', { x: -5, y: -5 }); // O blocks right
  blocked[8] = playEvt('host', 8, 1, 'place', { x: -8, y: -5 }); // X
  blocked[9] = playEvt('guest', 9, 1, 'place', { x: 0, y: 1 }); // O
  blocked[10] = playEvt('host', 10, 1, 'place', { x: -7, y: -5 }); // X
  blocked[11] = playEvt('guest', 11, 1, 'place', { x: 0, y: 2 }); // O
  blocked[12] = playEvt('host', 12, 1, 'place', { x: -6, y: -5 }); // X completes blocked 5
  let rendered = await replay(code, caroMeta, blocked, missing);
  assert.equal(rendered.room.phase, 'PLAYING');
  assert.equal(roomView(rendered.room, 0).state.winner, null);

  // Undo request / decline / accept
  const undoEvents = { ...base };
  undoEvents[4] = playEvt('host', 4, 1, 'place', { x: 2, y: -3 });
  undoEvents[5] = playEvt('host', 5, 1, 'undo-request');
  undoEvents[6] = playEvt('guest', 6, 1, 'undo-decline');
  undoEvents[7] = playEvt('host', 7, 1, 'undo-request');
  undoEvents[8] = playEvt('guest', 8, 1, 'undo-accept');
  rendered = await replay(code, caroMeta, undoEvents, missing);
  assert.equal(roomView(rendered.room, 0).state.moves.length, 0);
  assert.equal(roomView(rendered.room, 0).state.turn, 0);

  // Draw offer / decline / accept
  undoEvents[9] = playEvt('host', 9, 1, 'draw-offer');
  undoEvents[10] = playEvt('guest', 10, 1, 'draw-decline');
  undoEvents[11] = playEvt('host', 11, 1, 'draw-offer');
  undoEvents[12] = playEvt('guest', 12, 1, 'draw-accept');
  rendered = await replay(code, caroMeta, undoEvents, missing);
  assert.equal(rendered.room.phase, 'RESULTS');
  assert.equal(rendered.room.result.winner, -1);
  assert.equal(rendered.room.result.reason, 'draw-agreed');

  // Rematch alternates first player to seat 1 (guest)
  undoEvents[13] = { uid: 'host', type: 'rematch', kind: '', prompt: '', round: 1, revision: 13, payload: '{}', at: 100 };
  undoEvents[14] = { uid: 'guest', type: 'rematch', kind: '', prompt: '', round: 1, revision: 14, payload: '{}', at: 100 };
  rendered = await replay(code, caroMeta, undoEvents, missing);
  assert.equal(rendered.room.round, 2);
  assert.equal(roomView(rendered.room, 1).state.turn, 1);

  // Guest wins on diagonal in round 2
  undoEvents[15] = playEvt('guest', 15, 2, 'place', { x: 100, y: -100 });
  undoEvents[16] = playEvt('host', 16, 2, 'place', { x: 0, y: 0 });
  undoEvents[17] = playEvt('guest', 17, 2, 'place', { x: 101, y: -101 });
  undoEvents[18] = playEvt('host', 18, 2, 'place', { x: 0, y: 1 });
  undoEvents[19] = playEvt('guest', 19, 2, 'place', { x: 102, y: -102 });
  undoEvents[20] = playEvt('host', 20, 2, 'place', { x: 0, y: 2 });
  undoEvents[21] = playEvt('guest', 21, 2, 'place', { x: 103, y: -103 });
  undoEvents[22] = playEvt('host', 22, 2, 'place', { x: 0, y: 3 });
  undoEvents[23] = playEvt('guest', 23, 2, 'place', { x: 104, y: -104 });
  rendered = await replay(code, caroMeta, undoEvents, missing);
  assert.equal(rendered.room.phase, 'RESULTS');
  assert.equal(rendered.room.result.winner, 1);
  assert.equal(rendered.room.result.winLine.length, 5);

  // Configure freestyle (blockTwoEnds: false) allows blocked 5 to win
  const free = { ...base };
  free[2] = { uid: 'host', type: 'configure', kind: '', prompt: '', round: 1, revision: 2, payload: JSON.stringify({ blockTwoEnds: false }), at: 100 };
  free[3] = { uid: 'host', type: 'ready', kind: '', prompt: '', round: 2, revision: 3, payload: '{}', at: 100 };
  free[4] = { uid: 'guest', type: 'ready', kind: '', prompt: '', round: 2, revision: 4, payload: '{}', at: 100 };
  free[5] = playEvt('guest', 5, 2, 'place', { x: 0, y: 0 });
  free[6] = playEvt('host', 6, 2, 'place', { x: -1, y: 0 });
  free[7] = playEvt('guest', 7, 2, 'place', { x: 1, y: 0 });
  free[8] = playEvt('host', 8, 2, 'place', { x: 5, y: 0 });
  free[9] = playEvt('guest', 9, 2, 'place', { x: 2, y: 0 });
  free[10] = playEvt('host', 10, 2, 'place', { x: 10, y: 10 });
  free[11] = playEvt('guest', 11, 2, 'place', { x: 3, y: 0 });
  free[12] = playEvt('host', 12, 2, 'place', { x: 10, y: 11 });
  free[13] = playEvt('guest', 13, 2, 'place', { x: 4, y: 0 });
  rendered = await replay(code, caroMeta, free, missing);
  assert.equal(rendered.room.phase, 'RESULTS');
  assert.equal(rendered.room.result.winner, 1);

  // Resign
  const resignEvents = { ...base, 4: playEvt('host', 4, 1, 'resign') };
  rendered = await replay(code, caroMeta, resignEvents, missing);
  assert.equal(rendered.room.phase, 'RESULTS');
  assert.equal(rendered.room.result.winner, 1);
  assert.equal(rendered.room.result.reason, 'resign');
});

test('o-an-quan replay enforces turns, seq, sowing, resign, and rematch rotation', async () => {
  const oaqMeta = { host, guest, game: 'o-an-quan' };
  const playEvt = (uid, rev, round, op, extra = {}) => ({
    uid, type: 'play', kind: '', prompt: '', round, revision: rev, at: 100,
    payload: JSON.stringify({ op, ...extra }),
  });
  const events = {
    1: { uid: 'guest', type: 'join', kind: '', prompt: '', round: 1, revision: 0, payload: '{}', at: 100 },
    2: { uid: 'host', type: 'ready', kind: '', prompt: '', round: 1, revision: 2, payload: '{}', at: 100 },
    3: { uid: 'guest', type: 'ready', kind: '', prompt: '', round: 1, revision: 3, payload: '{}', at: 100 },
    // Guest cannot move first in round 1 (rejected, revision stays 4)
    4: playEvt('guest', 4, 1, 'sow', { pit: 6, direction: 'right', seq: 0 }),
    // Host moves pit 2 right (accepted, revision 4 -> 5)
    5: playEvt('host', 4, 1, 'sow', { pit: 2, direction: 'right', seq: 0 }),
    // Duplicate seq 0 is rejected (revision stays 5)
    6: playEvt('guest', 5, 1, 'sow', { pit: 6, direction: 'left', seq: 0 }),
  };

  let rendered = await replay(code, oaqMeta, events, missing);
  const view = roomView(rendered.room, 0);
  assert.equal(view.state.moveSeq, 1);
  assert.equal(view.state.game.currentPlayer, 2);
  assert.equal(view.state.game.pits[5].quan, 1);
  assert.equal(view.state.game.scores[1].debt, 0);
  assert.ok(view.state.lastMove);
  assert.equal(view.state.lastMove.pit, 2);
  assert.equal(view.state.lastMove.direction, 'right');
  assert.equal(view.state.lastMove.beforeState.pits[2].small, 5);

  // Guest plays legal move seq 1 (revision 5 -> 6), then host resigns (6 -> 7)
  events[7] = playEvt('guest', 5, 1, 'sow', { pit: 6, direction: 'left', seq: 1 });
  events[8] = playEvt('host', 6, 1, 'resign');
  rendered = await replay(code, oaqMeta, events, missing);
  assert.equal(rendered.room.phase, 'RESULTS');
  assert.equal(rendered.room.result.winner, 1);
  assert.equal(rendered.room.result.reason, 'resign');

  // Rematch alternates first player to P2 (seat 1 / guest)
  events[9] = { uid: 'host', type: 'rematch', kind: '', prompt: '', round: 1, revision: 7, payload: '{}', at: 100 };
  events[10] = { uid: 'guest', type: 'rematch', kind: '', prompt: '', round: 1, revision: 8, payload: '{}', at: 100 };
  rendered = await replay(code, oaqMeta, events, missing);
  assert.equal(rendered.room.round, 2);
  assert.equal(roomView(rendered.room, 1).state.game.currentPlayer, 2);
});
