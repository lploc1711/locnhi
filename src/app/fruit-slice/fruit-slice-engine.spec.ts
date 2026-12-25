import { describe, expect, it } from 'vitest';
import {
  ARCADE_BOMB_PENALTY,
  ARCADE_DURATION_SEC,
  CLASSIC_LIVES,
  SPLATTER_MAX_AGE_SEC,
  ZEN_DURATION_SEC,
  computeSliceAngle,
  createGameState,
  endBladeSwipe,
  segmentCircleIntersects,
  sliceSegment,
  spawnWave,
  stepSimulation,
} from './fruit-slice-engine';

describe('Fruit Slice Dojo engine', () => {
  it('detects line-segment vs circle collisions without tunneling', () => {
    // Fast horizontal swipe spanning 1000px right through circle at (500, 300)
    expect(segmentCircleIntersects(0, 300, 1000, 300, 500, 300, 30)).toBe(true);
    // Near miss outside radius
    expect(segmentCircleIntersects(0, 340, 1000, 340, 500, 300, 30)).toBe(false);
    // Zero-length segment inside/outside
    expect(segmentCircleIntersects(500, 300, 500, 300, 500, 300, 30)).toBe(true);
    expect(segmentCircleIntersects(600, 300, 600, 300, 500, 300, 30)).toBe(false);
  });

  it('computes exact swipe angle and splits fruits into two spinning halves with juice & splatter', () => {
    const state = createGameState('classic', 800, 600);
    state.entities.push({
      id: state.nextId++,
      kind: 'fruit',
      fruitType: 'watermelon',
      x: 400,
      y: 300,
      vx: 0,
      vy: 0,
      radius: 40,
      rotation: 0,
      vr: 0,
      sliced: false,
      enteredView: true,
      sparkTimer: 0,
    });

    const events = sliceSegment(state, 200, 200, 600, 400, 1000, () => 0.5);
    const expectedAngle = computeSliceAngle(200, 200, 600, 400);

    expect(events.some(e => e.type === 'slice')).toBe(true);
    expect(state.halves).toHaveLength(2);
    expect(state.halves[0].rotation).toBeCloseTo(expectedAngle);
    expect(state.halves[1].rotation).toBeCloseTo(expectedAngle);
    expect(state.halves[0].vr * state.halves[1].vr).toBeLessThan(0);

    // 15–25 juice droplets
    const droplets = state.particles.filter(p => p.kind === 'juice');
    expect(droplets.length).toBeGreaterThanOrEqual(15);
    expect(droplets.length).toBeLessThanOrEqual(25);

    // Translucent splatter fades over 4 seconds
    expect(state.splatters).toHaveLength(1);
    expect(state.splatters[0].maxAge).toBe(SPLATTER_MAX_AGE_SEC);
    for (let i = 0; i < 85; i++) {
      stepSimulation(state, 0.05, 1000 + i * 50, () => 0.5);
    }
    expect(state.splatters).toHaveLength(0);
  });

  it('awards combo bonus when slicing 3+ fruits within 200ms window', () => {
    const state = createGameState('zen', 800, 600);
    for (let i = 0; i < 3; i++) {
      state.entities.push({
        id: state.nextId++,
        kind: 'fruit',
        fruitType: 'orange',
        x: 200 + i * 120,
        y: 300,
        vx: 0,
        vy: 0,
        radius: 34,
        rotation: 0,
        vr: 0,
        sliced: false,
        enteredView: true,
        sparkTimer: 0,
      });
    }

    sliceSegment(state, 100, 300, 520, 300, 1000, () => 0.5);
    const comboEv = endBladeSwipe(state);
    expect(comboEv).toMatchObject({ type: 'combo', count: 3, bonus: 3 });
    expect(state.score).toBe(6); // 3 base + 3 combo bonus
    expect(state.maxCombo).toBe(3);
    expect(state.popups.some(p => p.text === '3 Fruit Combo!' && p.subtext === '+3')).toBe(true);
  });

  it('enforces Classic mode rules: 3 lives on missed fruits and instant Game Over on bomb', () => {
    const classic = createGameState('classic', 800, 600);
    expect(classic.lives).toBe(CLASSIC_LIVES);

    // Drop 3 fruits below the screen
    for (let i = 0; i < 3; i++) {
      classic.entities.push({
        id: classic.nextId++,
        kind: 'fruit',
        fruitType: 'apple',
        x: 300 + i * 80,
        y: 700,
        vx: 0,
        vy: 500,
        radius: 30,
        rotation: 0,
        vr: 0,
        sliced: false,
        enteredView: true,
        sparkTimer: 0,
      });
    }
    const missEvents = stepSimulation(classic, 0.05, 500, () => 0.5);
    expect(classic.lives).toBe(0);
    expect(classic.screen).toBe('gameover');
    expect(missEvents.some(e => e.type === 'gameover')).toBe(true);

    // Bomb slice triggers instant Game Over in Classic
    const bombRun = createGameState('classic', 800, 600);
    bombRun.entities.push({
      id: bombRun.nextId++,
      kind: 'bomb',
      fruitType: 'apple',
      x: 400,
      y: 300,
      vx: 0,
      vy: 0,
      radius: 30,
      rotation: 0,
      vr: 0,
      sliced: false,
      enteredView: true,
      sparkTimer: 0,
    });
    const ev = sliceSegment(bombRun, 200, 300, 600, 300, 1000, () => 0.5);
    expect(bombRun.screen).toBe('gameover');
    expect(bombRun.flashAlpha).toBeGreaterThan(0.5);
    expect(ev.some(e => e.type === 'explosion' && e.fatal)).toBe(true);
  });

  it('enforces Zen mode rules: 90s timer and zero bombs across 30 waves', () => {
    const zen = createGameState('zen', 800, 600);
    expect(zen.timeLeft).toBe(ZEN_DURATION_SEC);

    for (let i = 0; i < 30; i++) {
      zen.score = i * 5;
      spawnWave(zen, () => 0.01);
    }
    expect(zen.entities.some(e => e.kind === 'bomb')).toBe(false);

    // Dropped fruit does not end Zen run
    zen.entities = [
      {
        id: zen.nextId++,
        kind: 'fruit',
        fruitType: 'kiwi',
        x: 400,
        y: 720,
        vx: 0,
        vy: 500,
        radius: 30,
        rotation: 0,
        vr: 0,
        sliced: false,
        enteredView: true,
        sparkTimer: 0,
      },
    ];
    stepSimulation(zen, 0.05, 500, () => 0.5);
    expect(zen.screen).toBe('playing');
  });

  it('enforces Arcade mode rules: 60s timer, -10 bomb penalty, and Freeze/Frenzy/Double bananas', () => {
    const arcade = createGameState('arcade', 800, 600);
    expect(arcade.timeLeft).toBe(ARCADE_DURATION_SEC);
    arcade.score = 15;

    // Bomb deducts 10 points without ending game
    arcade.entities.push({
      id: arcade.nextId++,
      kind: 'bomb',
      fruitType: 'apple',
      x: 400,
      y: 300,
      vx: 0,
      vy: 0,
      radius: 30,
      rotation: 0,
      vr: 0,
      sliced: false,
      enteredView: true,
      sparkTimer: 0,
    });
    const bombEv = sliceSegment(arcade, 200, 300, 600, 300, 1000, () => 0.5);
    expect(arcade.score).toBe(15 - ARCADE_BOMB_PENALTY);
    expect(arcade.screen).toBe('playing');
    expect(bombEv.some(e => e.type === 'explosion' && !e.fatal)).toBe(true);

    // Freeze Banana slows time 50% for 5s
    arcade.entities.push({
      id: arcade.nextId++,
      kind: 'special',
      fruitType: 'banana',
      specialType: 'freeze',
      x: 300,
      y: 250,
      vx: 0,
      vy: 0,
      radius: 36,
      rotation: 0,
      vr: 0,
      sliced: false,
      enteredView: true,
      sparkTimer: 0,
    });
    sliceSegment(arcade, 200, 250, 420, 250, 1100, () => 0.5);
    expect(arcade.freezeTimer).toBe(5);
    const tBefore = arcade.timeLeft;
    stepSimulation(arcade, 0.04, 1140, () => 0.5);
    expect(tBefore - arcade.timeLeft).toBeCloseTo(0.02);

    // Frenzy Banana queues 8–10 side fruits
    arcade.queuedSpawns = [];
    arcade.entities.push({
      id: arcade.nextId++,
      kind: 'special',
      fruitType: 'banana',
      specialType: 'frenzy',
      x: 500,
      y: 250,
      vx: 0,
      vy: 0,
      radius: 36,
      rotation: 0,
      vr: 0,
      sliced: false,
      enteredView: true,
      sparkTimer: 0,
    });
    sliceSegment(arcade, 400, 250, 600, 250, 1500, () => 0.5);
    expect(arcade.queuedSpawns.length).toBeGreaterThanOrEqual(8);
    expect(arcade.queuedSpawns.length).toBeLessThanOrEqual(10);

    // Double Score Banana doubles points for 6s
    arcade.entities.push({
      id: arcade.nextId++,
      kind: 'special',
      fruitType: 'banana',
      specialType: 'double',
      x: 200,
      y: 200,
      vx: 0,
      vy: 0,
      radius: 36,
      rotation: 0,
      vr: 0,
      sliced: false,
      enteredView: true,
      sparkTimer: 0,
    });
    const scoreBeforeDouble = arcade.score;
    sliceSegment(arcade, 120, 200, 300, 200, 2000, () => 0.5);
    expect(arcade.doubleTimer).toBe(6);
    expect(arcade.score).toBe(scoreBeforeDouble + 1);

    // Subsequent fruit while Double Score is active awards +2 points
    arcade.entities.push({
      id: arcade.nextId++,
      kind: 'fruit',
      fruitType: 'kiwi',
      x: 200,
      y: 200,
      vx: 0,
      vy: 0,
      radius: 30,
      rotation: 0,
      vr: 0,
      sliced: false,
      enteredView: true,
      sparkTimer: 0,
    });
    sliceSegment(arcade, 120, 200, 300, 200, 2300, () => 0.5);
    expect(arcade.score).toBe(scoreBeforeDouble + 3);
  });
});
