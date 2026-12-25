export type GameMode = 'classic' | 'zen' | 'arcade';
export type GameScreen = 'menu' | 'playing' | 'paused' | 'gameover';
export type FruitKind = 'watermelon' | 'orange' | 'apple' | 'banana' | 'kiwi' | 'dragonfruit';
export type SpecialKind = 'freeze' | 'frenzy' | 'double';
export type EntityKind = 'fruit' | 'bomb' | 'special';

export const BLADE_MAX_POINTS = 14;
export const BLADE_LIFE_MS = 150;
export const COMBO_WINDOW_MS = 200;
export const SPLATTER_MAX_AGE_SEC = 4;
export const MAX_SPLATTERS = 28;
export const ZEN_DURATION_SEC = 90;
export const ARCADE_DURATION_SEC = 60;
export const CLASSIC_LIVES = 3;
export const ARCADE_BOMB_PENALTY = 10;
export const FREEZE_DURATION_SEC = 5;
export const FRENZY_DURATION_SEC = 2.5;
export const DOUBLE_DURATION_SEC = 6;
export const GRAVITY_PX = 980;

export const FRUIT_KINDS: readonly FruitKind[] = [
  'watermelon',
  'orange',
  'apple',
  'banana',
  'kiwi',
  'dragonfruit',
];

export const SPECIAL_KINDS: readonly SpecialKind[] = ['freeze', 'frenzy', 'double'];

export interface FruitPalette {
  readonly juice: string;
  readonly splatter: string;
  readonly radius: number;
}

export const FRUIT_PALETTES: Record<FruitKind, FruitPalette> = {
  watermelon: { juice: '#ff3b57', splatter: 'rgba(229, 45, 72, 0.42)', radius: 42 },
  orange: { juice: '#ff961f', splatter: 'rgba(255, 138, 0, 0.42)', radius: 33 },
  apple: { juice: '#e83e47', splatter: 'rgba(235, 210, 162, 0.45)', radius: 31 },
  banana: { juice: '#ffe26a', splatter: 'rgba(247, 217, 94, 0.40)', radius: 35 },
  kiwi: { juice: '#6ed138', splatter: 'rgba(104, 199, 52, 0.42)', radius: 29 },
  dragonfruit: { juice: '#ec3a8c', splatter: 'rgba(230, 56, 138, 0.36)', radius: 36 },
};

export const SPECIAL_COLORS: Record<SpecialKind, string> = {
  freeze: '#5cd6ff',
  frenzy: '#ff512f',
  double: '#ffd43b',
};

export interface BladePoint {
  x: number;
  y: number;
  t: number;
}

export interface FruitEntity {
  id: number;
  kind: EntityKind;
  fruitType: FruitKind;
  specialType?: SpecialKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  vr: number;
  sliced: boolean;
  enteredView: boolean;
  sparkTimer: number;
}

export interface FruitHalf {
  id: number;
  fruitType: FruitKind;
  specialType?: SpecialKind;
  side: -1 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  vr: number;
  alpha: number;
}

export interface JuiceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'juice' | 'spark' | 'explosion' | 'smoke';
}

export interface SplatterBlob {
  dx: number;
  dy: number;
  r: number;
}

export interface SplatterDecal {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
  age: number;
  maxAge: number;
  seed: number;
  blobs: SplatterBlob[];
}

export interface FloatingPopup {
  id: number;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  scale: number;
  age: number;
  maxAge: number;
}

export interface MissMarker {
  x: number;
  age: number;
  maxAge: number;
}

export interface SliceFlash {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  age: number;
  maxAge: number;
}

export interface QueuedSpawn {
  delay: number;
  side: 'left' | 'right' | 'bottom';
  fruitType?: FruitKind;
}

export type FruitSliceEvent =
  | { type: 'slice'; count: number; x: number; y: number }
  | { type: 'combo'; count: number; bonus: number; x: number; y: number }
  | { type: 'explosion'; fatal: boolean; x: number; y: number }
  | { type: 'powerup'; kind: SpecialKind; x: number; y: number }
  | { type: 'miss'; x: number; livesLeft: number }
  | { type: 'gameover'; score: number; maxCombo: number };

export interface FruitSliceState {
  mode: GameMode;
  screen: GameScreen;
  width: number;
  height: number;
  score: number;
  maxCombo: number;
  fruitsSliced: number;
  lives: number;
  maxLives: number;
  timeLeft: number;
  freezeTimer: number;
  frenzyTimer: number;
  doubleTimer: number;
  spawnTimer: number;
  flashAlpha: number;
  shakeIntensity: number;
  comboCount: number;
  comboDeadlineMs: number;
  comboX: number;
  comboY: number;
  nextId: number;
  entities: FruitEntity[];
  halves: FruitHalf[];
  particles: JuiceParticle[];
  splatters: SplatterDecal[];
  popups: FloatingPopup[];
  missMarkers: MissMarker[];
  flashes: SliceFlash[];
  bladePoints: BladePoint[];
  queuedSpawns: QueuedSpawn[];
}

export function createGameState(
  mode: GameMode,
  width: number,
  height: number,
  screen: GameScreen = 'playing',
): FruitSliceState {
  return {
    mode,
    screen,
    width: Math.max(320, width),
    height: Math.max(320, height),
    score: 0,
    maxCombo: 0,
    fruitsSliced: 0,
    lives: mode === 'classic' ? CLASSIC_LIVES : 0,
    maxLives: mode === 'classic' ? CLASSIC_LIVES : 0,
    timeLeft: mode === 'zen' ? ZEN_DURATION_SEC : mode === 'arcade' ? ARCADE_DURATION_SEC : 0,
    freezeTimer: 0,
    frenzyTimer: 0,
    doubleTimer: 0,
    spawnTimer: 0.45,
    flashAlpha: 0,
    shakeIntensity: 0,
    comboCount: 0,
    comboDeadlineMs: 0,
    comboX: width / 2,
    comboY: height / 2,
    nextId: 1,
    entities: [],
    halves: [],
    particles: [],
    splatters: [],
    popups: [],
    missMarkers: [],
    flashes: [],
    bladePoints: [],
    queuedSpawns: [],
  };
}

export function computeSliceAngle(x1: number, y1: number, x2: number, y2: number): number {
  return Math.atan2(y2 - y1, x2 - x1);
}

/**
 * Exact line-segment-to-circle intersection check so fast swipes never tunnel through targets.
 */
export function segmentCircleIntersects(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  radius: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const px = cx - x1;
    const py = cy - y1;
    return px * px + py * py <= radius * radius;
  }
  const t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq));
  const nearX = x1 + t * dx;
  const nearY = y1 + t * dy;
  const distX = cx - nearX;
  const distY = cy - nearY;
  return distX * distX + distY * distY <= radius * radius;
}

export function pushBladePoint(state: FruitSliceState, x: number, y: number, nowMs: number): void {
  pruneBladePoints(state, nowMs);
  state.bladePoints.push({ x, y, t: nowMs });
  if (state.bladePoints.length > BLADE_MAX_POINTS) {
    state.bladePoints.splice(0, state.bladePoints.length - BLADE_MAX_POINTS);
  }
}

export function pruneBladePoints(state: FruitSliceState, nowMs: number): void {
  const cutoff = nowMs - BLADE_LIFE_MS;
  while (state.bladePoints.length > 0 && state.bladePoints[0].t < cutoff) {
    state.bladePoints.shift();
  }
}

export function endBladeSwipe(state: FruitSliceState): FruitSliceEvent | null {
  state.bladePoints = [];
  return flushCombo(state);
}

function nextId(state: FruitSliceState): number {
  return state.nextId++;
}

function pickFruit(random: () => number): FruitKind {
  return FRUIT_KINDS[Math.min(FRUIT_KINDS.length - 1, Math.floor(random() * FRUIT_KINDS.length))];
}

function spawnBottomObject(
  state: FruitSliceState,
  kind: EntityKind,
  random: () => number,
  specialType?: SpecialKind,
): FruitEntity {
  const w = state.width;
  const h = state.height;
  const fruitType: FruitKind = kind === 'special' ? 'banana' : pickFruit(random);
  const radius = kind === 'bomb' ? 30 : kind === 'special' ? 36 : FRUIT_PALETTES[fruitType].radius;
  const margin = Math.min(90, w * 0.14);
  const x = margin + random() * Math.max(80, w - margin * 2);
  const y = h + radius + 12 + random() * 26;

  // Target peak between 54% and 88% of viewport height
  const targetPeak = h * (0.54 + random() * 0.34);
  const vy = -Math.sqrt(2 * GRAVITY_PX * targetPeak);

  // Aim gently inward so projectiles stay inside the viewport
  const centerBias = (w * 0.5 - x) / (w * 0.5);
  const vx = centerBias * (70 + random() * 140) + (random() - 0.5) * 90;

  const entity: FruitEntity = {
    id: nextId(state),
    kind,
    fruitType,
    specialType,
    x,
    y,
    vx,
    vy,
    radius,
    rotation: random() * Math.PI * 2,
    vr: (random() - 0.5) * 5.2,
    sliced: false,
    enteredView: false,
    sparkTimer: 0,
  };
  state.entities.push(entity);
  return entity;
}

function spawnSideFruit(
  state: FruitSliceState,
  side: 'left' | 'right',
  random: () => number,
  fruitType?: FruitKind,
): FruitEntity {
  const w = state.width;
  const h = state.height;
  const kind = fruitType ?? pickFruit(random);
  const radius = FRUIT_PALETTES[kind].radius;
  const fromLeft = side === 'left';
  const x = fromLeft ? -radius - 10 : w + radius + 10;
  const y = h * (0.28 + random() * 0.44);
  const speed = w * (0.48 + random() * 0.24);
  const vx = fromLeft ? speed : -speed;
  const vy = -(220 + random() * 210);

  const entity: FruitEntity = {
    id: nextId(state),
    kind: 'fruit',
    fruitType: kind,
    x,
    y,
    vx,
    vy,
    radius,
    rotation: random() * Math.PI * 2,
    vr: (random() - 0.5) * 6.5,
    sliced: false,
    enteredView: true,
    sparkTimer: 0,
  };
  state.entities.push(entity);
  return entity;
}

export function spawnWave(state: FruitSliceState, random: () => number = Math.random): void {
  const tier = Math.min(5, Math.floor(state.score / 18));
  const minCount = tier >= 3 ? 2 : 1;
  const maxCount = Math.min(5, 2 + Math.floor((tier + 1) * 0.65));
  const waveSize = minCount + Math.floor(random() * (maxCount - minCount + 1));

  // Bomb probability: never in Zen; escalates moderately in Classic/Arcade
  const bombChance =
    state.mode === 'zen' ? 0 : Math.min(0.32, (state.mode === 'arcade' ? 0.14 : 0.18) + tier * 0.025);

  let spawnedFruit = false;
  for (let i = 0; i < waveSize; i++) {
    const canBomb = bombChance > 0 && (spawnedFruit || i < waveSize - 1);
    if (canBomb && random() < bombChance) {
      spawnBottomObject(state, 'bomb', random);
      continue;
    }

    // In Arcade, occasionally introduce a Special Power-Up Banana
    const noActiveSpecial =
      state.freezeTimer <= 0 && state.frenzyTimer <= 0 && state.doubleTimer <= 0;
    const specialChance = noActiveSpecial ? 0.11 : 0.04;
    if (state.mode === 'arcade' && random() < specialChance) {
      const sp = SPECIAL_KINDS[Math.floor(random() * SPECIAL_KINDS.length)];
      spawnBottomObject(state, 'special', random, sp);
      spawnedFruit = true;
      continue;
    }

    spawnBottomObject(state, 'fruit', random);
    spawnedFruit = true;
  }

  // Schedule next wave — faster as score climbs
  const baseInterval = state.mode === 'zen' ? 1.75 : state.mode === 'arcade' ? 1.55 : 1.9;
  const minInterval = state.mode === 'zen' ? 0.95 : 0.78;
  state.spawnTimer = Math.max(minInterval, baseInterval - tier * 0.15) + random() * 0.45;
}

export function spawnFrenzyBurst(
  state: FruitSliceState,
  random: () => number = Math.random,
): number {
  const count = 8 + Math.floor(random() * 3); // 8–10 fruits
  for (let i = 0; i < count; i++) {
    state.queuedSpawns.push({
      delay: i * 0.13,
      side: i % 2 === 0 ? 'left' : 'right',
    });
  }
  return count;
}

function addSplatter(
  state: FruitSliceState,
  x: number,
  y: number,
  color: string,
  radius: number,
  random: () => number,
): void {
  const blobCount = 5 + Math.floor(random() * 5);
  const blobs: SplatterBlob[] = [];
  for (let i = 0; i < blobCount; i++) {
    const a = random() * Math.PI * 2;
    const dist = radius * (0.4 + random() * 0.95);
    blobs.push({
      dx: Math.cos(a) * dist,
      dy: Math.sin(a) * dist,
      r: radius * (0.14 + random() * 0.28),
    });
  }
  state.splatters.push({
    x,
    y,
    radius: radius * (0.85 + random() * 0.35),
    color,
    alpha: 1,
    age: 0,
    maxAge: SPLATTER_MAX_AGE_SEC,
    seed: random(),
    blobs,
  });
  if (state.splatters.length > MAX_SPLATTERS) {
    state.splatters.splice(0, state.splatters.length - MAX_SPLATTERS);
  }
}

function spawnJuiceBurst(
  state: FruitSliceState,
  x: number,
  y: number,
  color: string,
  random: () => number,
): void {
  const count = 15 + Math.floor(random() * 11); // 15–25 droplets
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const speed = 110 + random() * 290;
    const maxLife = 0.45 + random() * 0.45;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      radius: 3 + random() * 5.5,
      color,
      alpha: 1,
      life: 0,
      maxLife,
      kind: 'juice',
    });
  }
}

function spawnExplosion(state: FruitSliceState, x: number, y: number, random: () => number): void {
  for (let i = 0; i < 36; i++) {
    const angle = random() * Math.PI * 2;
    const speed = 120 + random() * 440;
    const isSmoke = i % 3 === 0;
    const maxLife = isSmoke ? 0.8 + random() * 0.5 : 0.35 + random() * 0.35;
    const fireColors = ['#fff5cc', '#ffae34', '#ff5722', '#ff2e2e'];
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: isSmoke ? 12 + random() * 14 : 4 + random() * 8,
      color: isSmoke ? 'rgba(60, 52, 48, 0.85)' : fireColors[i % fireColors.length],
      alpha: 1,
      life: 0,
      maxLife,
      kind: isSmoke ? 'smoke' : 'explosion',
    });
  }
}

function addPopup(
  state: FruitSliceState,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
  subtext?: string,
  maxAge = 1.0,
): void {
  state.popups.push({
    id: nextId(state),
    text,
    subtext,
    x: Math.max(70, Math.min(state.width - 70, x)),
    y: Math.max(60, Math.min(state.height - 60, y)),
    vy: -68,
    color,
    scale,
    age: 0,
    maxAge,
  });
}

function splitIntoHalves(
  state: FruitSliceState,
  entity: FruitEntity,
  sliceAngle: number,
  random: () => number,
): void {
  const perpX = -Math.sin(sliceAngle);
  const perpY = Math.cos(sliceAngle);
  const sepSpeed = 125 + random() * 55;

  for (const side of [-1, 1] as const) {
    state.halves.push({
      id: nextId(state),
      fruitType: entity.fruitType,
      specialType: entity.specialType,
      side,
      x: entity.x + perpX * side * 5,
      y: entity.y + perpY * side * 5,
      vx: entity.vx * 0.55 + perpX * side * sepSpeed,
      vy: entity.vy * 0.35 + perpY * side * sepSpeed - 70,
      radius: entity.radius,
      rotation: sliceAngle,
      vr: side * (3.8 + random() * 3.2),
      alpha: 1,
    });
  }
}

export function flushCombo(state: FruitSliceState): FruitSliceEvent | null {
  const count = state.comboCount;
  const x = state.comboX;
  const y = state.comboY;
  state.comboCount = 0;
  state.comboDeadlineMs = 0;

  if (count < 3) return null;

  const mult = state.doubleTimer > 0 ? 2 : 1;
  const bonus = count * mult;
  state.score += bonus;
  if (count > state.maxCombo) state.maxCombo = count;

  addPopup(
    state,
    `${count} Fruit Combo!`,
    x,
    y - 24,
    '#ffe066',
    Math.min(1.45, 1.0 + (count - 3) * 0.1),
    `+${bonus}`,
    1.15,
  );
  return { type: 'combo', count, bonus, x, y };
}

export function sliceSegment(
  state: FruitSliceState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  nowMs: number,
  random: () => number = Math.random,
): FruitSliceEvent[] {
  if (state.screen !== 'playing') return [];
  const events: FruitSliceEvent[] = [];
  const angle = computeSliceAngle(x1, y1, x2, y2);
  let sliceHits = 0;
  let lastHitX = x2;
  let lastHitY = y2;

  for (let i = 0; i < state.entities.length; i++) {
    const e = state.entities[i];
    if (e.sliced) continue;
    if (!segmentCircleIntersects(x1, y1, x2, y2, e.x, e.y, e.radius * 1.08)) continue;

    e.sliced = true;
    lastHitX = e.x;
    lastHitY = e.y;

    if (e.kind === 'bomb') {
      spawnExplosion(state, e.x, e.y, random);
      state.flashAlpha = 0.95;
      state.shakeIntensity = 18;
      if (state.mode === 'classic') {
        state.screen = 'gameover';
        events.push({ type: 'explosion', fatal: true, x: e.x, y: e.y });
        events.push({ type: 'gameover', score: state.score, maxCombo: state.maxCombo });
        return events;
      }
      state.score = Math.max(0, state.score - ARCADE_BOMB_PENALTY);
      addPopup(state, `-${ARCADE_BOMB_PENALTY}`, e.x, e.y, '#ff5d5d', 1.35, 'BOOM!', 1.0);
      events.push({ type: 'explosion', fatal: false, x: e.x, y: e.y });
      continue;
    }

    // Fruit or Special Banana
    sliceHits++;
    const mult = state.doubleTimer > 0 ? 2 : 1;
    state.score += mult;
    state.fruitsSliced++;

    splitIntoHalves(state, e, angle, random);

    const flashColor =
      e.kind === 'special' && e.specialType
        ? SPECIAL_COLORS[e.specialType]
        : FRUIT_PALETTES[e.fruitType].juice;
    const splatterColor =
      e.kind === 'special' && e.specialType
        ? `${SPECIAL_COLORS[e.specialType]}66`
        : FRUIT_PALETTES[e.fruitType].splatter;

    spawnJuiceBurst(state, e.x, e.y, flashColor, random);
    addSplatter(state, e.x, e.y, splatterColor, e.radius, random);

    const ext = e.radius * 1.35;
    state.flashes.push({
      x1: e.x - Math.cos(angle) * ext,
      y1: e.y - Math.sin(angle) * ext,
      x2: e.x + Math.cos(angle) * ext,
      y2: e.y + Math.sin(angle) * ext,
      color: flashColor,
      age: 0,
      maxAge: 0.16,
    });

    if (e.kind === 'special' && e.specialType) {
      if (e.specialType === 'freeze') {
        state.freezeTimer = FREEZE_DURATION_SEC;
        addPopup(state, 'FREEZE!', e.x, e.y, '#7ee8ff', 1.35, '50% Slow · 5s', 1.3);
      } else if (e.specialType === 'frenzy') {
        state.frenzyTimer = FRENZY_DURATION_SEC;
        spawnFrenzyBurst(state, random);
        addPopup(state, 'FRENZY!', e.x, e.y, '#ff7347', 1.35, 'Fruit Storm!', 1.3);
      } else {
        state.doubleTimer = DOUBLE_DURATION_SEC;
        addPopup(state, '2× SCORE!', e.x, e.y, '#ffe066', 1.35, 'Double · 6s', 1.3);
      }
      events.push({ type: 'powerup', kind: e.specialType, x: e.x, y: e.y });
    }

    // Track continuous combo window
    if (state.comboCount === 0 || nowMs <= state.comboDeadlineMs) {
      state.comboCount++;
    } else {
      const expired = flushCombo(state);
      if (expired) events.push(expired);
      state.comboCount = 1;
    }
    state.comboDeadlineMs = nowMs + COMBO_WINDOW_MS;
    state.comboX = e.x;
    state.comboY = e.y;
    if (state.comboCount > state.maxCombo) state.maxCombo = state.comboCount;
  }

  if (sliceHits > 0) {
    events.push({ type: 'slice', count: sliceHits, x: lastHitX, y: lastHitY });
  }
  return events;
}

export function stepSimulation(
  state: FruitSliceState,
  dtSec: number,
  nowMs: number,
  random: () => number = Math.random,
): FruitSliceEvent[] {
  const events: FruitSliceEvent[] = [];
  const rawDt = Math.max(0, Math.min(0.05, dtSec));

  pruneBladePoints(state, nowMs);

  // Decay screen effects even right after gameover
  state.flashAlpha = Math.max(0, state.flashAlpha - rawDt * 2.4);
  state.shakeIntensity = Math.max(0, state.shakeIntensity - rawDt * 42);

  if (state.screen !== 'playing') return events;

  // Power-up timers tick in real time
  if (state.freezeTimer > 0) state.freezeTimer = Math.max(0, state.freezeTimer - rawDt);
  if (state.frenzyTimer > 0) state.frenzyTimer = Math.max(0, state.frenzyTimer - rawDt);
  if (state.doubleTimer > 0) state.doubleTimer = Math.max(0, state.doubleTimer - rawDt);

  const simDt = rawDt * (state.freezeTimer > 0 ? 0.5 : 1);

  // Expire combo window
  if (state.comboCount > 0 && nowMs > state.comboDeadlineMs) {
    const comboEv = flushCombo(state);
    if (comboEv) events.push(comboEv);
  }

  // Countdown for Zen & Arcade
  if (state.mode === 'zen' || state.mode === 'arcade') {
    state.timeLeft = Math.max(0, state.timeLeft - simDt);
    if (state.timeLeft <= 0) {
      const comboEv = flushCombo(state);
      if (comboEv) events.push(comboEv);
      state.screen = 'gameover';
      events.push({ type: 'gameover', score: state.score, maxCombo: state.maxCombo });
      return events;
    }
  }

  // Drain queued Frenzy spawns
  for (let i = state.queuedSpawns.length - 1; i >= 0; i--) {
    const q = state.queuedSpawns[i];
    q.delay -= rawDt;
    if (q.delay <= 0) {
      state.queuedSpawns.splice(i, 1);
      if (q.side === 'left' || q.side === 'right') {
        spawnSideFruit(state, q.side, random, q.fruitType);
      } else {
        spawnBottomObject(state, 'fruit', random);
      }
    }
  }

  // Wave spawner
  state.spawnTimer -= simDt;
  if (state.spawnTimer <= 0 && state.queuedSpawns.length === 0) {
    spawnWave(state, random);
  }

  // Update active entities
  for (let i = state.entities.length - 1; i >= 0; i--) {
    const e = state.entities[i];
    if (e.sliced) {
      state.entities.splice(i, 1);
      continue;
    }
    e.vy += GRAVITY_PX * simDt;
    e.x += e.vx * simDt;
    e.y += e.vy * simDt;
    e.rotation += e.vr * simDt;

    if (e.y < state.height - e.radius) {
      e.enteredView = true;
    }

    // Bomb fuse spark emitter
    if (e.kind === 'bomb') {
      e.sparkTimer -= rawDt;
      if (e.sparkTimer <= 0) {
        e.sparkTimer = 0.04;
        const tipX = e.x + Math.cos(e.rotation - Math.PI * 0.35) * (e.radius * 1.48);
        const tipY = e.y + Math.sin(e.rotation - Math.PI * 0.35) * (e.radius * 1.48);
        state.particles.push({
          x: tipX,
          y: tipY,
          vx: (random() - 0.5) * 140,
          vy: -40 - random() * 120,
          radius: 2.2 + random() * 2.5,
          color: random() > 0.4 ? '#ffe066' : '#ff6b2b',
          alpha: 1,
          life: 0,
          maxLife: 0.25 + random() * 0.2,
          kind: 'spark',
        });
      }
    }

    if (e.enteredView && e.y > state.height + e.radius + 45) {
      state.entities.splice(i, 1);
      if (state.mode === 'classic' && e.kind === 'fruit') {
        state.lives = Math.max(0, state.lives - 1);
        state.missMarkers.push({
          x: Math.max(36, Math.min(state.width - 36, e.x)),
          age: 0,
          maxAge: 1.35,
        });
        events.push({ type: 'miss', x: e.x, livesLeft: state.lives });
        if (state.lives <= 0) {
          state.screen = 'gameover';
          events.push({ type: 'gameover', score: state.score, maxCombo: state.maxCombo });
          return events;
        }
      }
    }
  }

  // Update split halves
  for (let i = state.halves.length - 1; i >= 0; i--) {
    const h = state.halves[i];
    h.vy += GRAVITY_PX * simDt;
    h.x += h.vx * simDt;
    h.y += h.vy * simDt;
    h.rotation += h.vr * simDt;
    if (h.y > state.height + h.radius + 80) {
      state.halves.splice(i, 1);
    }
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += p.kind === 'spark' ? rawDt : simDt;
    if (p.life >= p.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    if (p.kind === 'juice' || p.kind === 'explosion') {
      p.vy += GRAVITY_PX * (p.kind === 'juice' ? 0.65 : 0.2) * simDt;
    } else if (p.kind === 'smoke') {
      p.vy -= 45 * simDt;
      p.vx *= 0.96;
    }
    p.x += p.vx * (p.kind === 'spark' ? rawDt : simDt);
    p.y += p.vy * (p.kind === 'spark' ? rawDt : simDt);
    p.alpha = 1 - p.life / p.maxLife;
  }

  // Update splatters (fade smoothly over 4 seconds)
  for (let i = state.splatters.length - 1; i >= 0; i--) {
    const s = state.splatters[i];
    s.age += rawDt;
    if (s.age >= s.maxAge) {
      state.splatters.splice(i, 1);
      continue;
    }
    s.alpha = 1 - s.age / s.maxAge;
  }

  // Update floating popups
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.age += rawDt;
    if (pop.age >= pop.maxAge) {
      state.popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * rawDt;
    pop.vy *= 0.94;
  }

  // Update slice flashes
  for (let i = state.flashes.length - 1; i >= 0; i--) {
    const f = state.flashes[i];
    f.age += rawDt;
    if (f.age >= f.maxAge) {
      state.flashes.splice(i, 1);
    }
  }

  // Update miss markers
  for (let i = state.missMarkers.length - 1; i >= 0; i--) {
    const m = state.missMarkers[i];
    m.age += rawDt;
    if (m.age >= m.maxAge) {
      state.missMarkers.splice(i, 1);
    }
  }

  return events;
}
