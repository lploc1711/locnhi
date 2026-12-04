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
