import type { Coordinate } from '../../types/simulation';

/**
 * Ocellus, phase 3: the room and the attack timings. Coordinates are region-local tiles of map square 64_88 on
 * plane 1. Each timing is a tick offset from the tick its attack starts. Sources: W is the Wiki, C the cache, and R
 * the public outside.wiki recordings as measured by OpenScim (docs/encounters/ocellus-facts-spec.md, Sources).
 */
export { OCELLUS_KIND } from '../catalog';

export const OCELLUS_MAP_SQUARE = { x: 64, y: 88 } as const;
export const OCELLUS_MAP_LEVEL = 1;

export type OcellusQuadrant = 'northEast' | 'northWest' | 'southWest' | 'southEast';

interface TileRect {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/** R: the four islands left when the arms between them fall. The baked floor cuts their outer corners off. */
export const OCELLUS_ISLANDS: Readonly<Record<OcellusQuadrant, TileRect>> = {
  northEast: { minX: 33, maxX: 43, minY: 43, maxY: 52 },
  northWest: { minX: 19, maxX: 29, minY: 43, maxY: 52 },
  southWest: { minX: 19, maxX: 29, minY: 29, maxY: 39 },
  southEast: { minX: 33, maxX: 43, minY: 29, maxY: 39 },
};

/** R: his south-west tile as he appears in each quadrant. */
export const OCELLUS_POSITIONS: Readonly<Record<OcellusQuadrant, Coordinate>> = {
  northEast: [36, 46],
  northWest: [24, 46],
  southWest: [24, 34],
  southEast: [36, 34],
};

/** Policy 2: the order quadrants are taken in. The last is phase 4's, so three can be practiced. */
export const OCELLUS_QUADRANT_ORDER = ['northEast', 'northWest', 'southWest', 'southEast'] as const;
export const OCELLUS_PRACTICE_QUADRANTS = 3;

export const OCELLUS_COLLISION_SEED: Coordinate = [36, 45];

/** Policy 3: ticks before his first attack, to get set. */
export const OCELLUS_LEAD_IN_TICKS = 8;
/** W: attack speed 3. R: the next action comes 3 ticks after a standard attack and 4 after a sweep. */
export const OCELLUS_STANDARD_TICKS = 3;
export const OCELLUS_SWEEP_TICKS = 4;

/** W: max hit 30 (Melee), about 5 through Protect from Melee. R: 0 to 7 through it in 80 hits, read as a quarter. */
export const OCELLUS_MELEE_MAX_HIT = 30;
export const OCELLUS_MELEE_PRAYER_PENETRATION = 0.25;

/** R: lands 2 ticks after the cast, 11 to 29. W: Protect from Magic blocks all of it. */
export const OCELLUS_VOID_SHOT = {
  hitTicks: 2,
  damage: [11, 29] as [number, number],
  castCycles: 30,
  startCycles: 45,
  endCycles: 60,
  startHeight: 435,
  endHeight: 124,
  slope: 100,
} as const;

/** R: a tick after his swing, 22 to 28, through Protect from Melee. */
/**
 * `holdTicks`: he neither walks nor turns until this many ticks after the swing, his animation's length (docs/encounters/
 * ocellus-policy.md, 8). A tank who stepped back is in time while back beside him before then.
 */
export const OCELLUS_SWEEP = { hitTicks: 1, holdTicks: 3, damage: [22, 28] as [number, number] } as const;

/** R: 6 to 7 a tick on debris or a crack (W: up to 10), from the tick after it appears. */
export const OCELLUS_GROUND_DAMAGE: [number, number] = [6, 7];

/**
 * Void Spin. R (18 spins): the spin hits on tick 1, then one explosion plus one for each quadrant destroyed. W: the
 * overhead must be off as he checks (the tick before an explosion), then Protect from Melee on for the explosion.
 */
export const OCELLUS_SPIN = {
  hitTick: 1,
  explosionTicks: [5, 8, 11],
  flashBefore: 2,
  checkBefore: 1,
  damage: [14, 27] as [number, number],
  rubbleLandTicks: 5,
  rubbleDamage: [14, 20] as [number, number],
  debrisTicks: 21,
} as const;

export const ocellusSpinExplosions = (destroyed: number): readonly number[] =>
  OCELLUS_SPIN.explosionTicks.slice(0, destroyed + 1);
export const ocellusSpinNextAction = (destroyed: number): number => 9 + 3 * destroyed;
export const ocellusRubbleTick = (destroyed: number): number => (destroyed === 0 ? 3 : 6);

/** Untether. R (9 of them), W: he floats, throws magic, the ground erupts off his footprint and a tick later he slams it. */
export const OCELLUS_UNTETHER = {
  floatFrom: 2,
  floatUntil: 29,
  castTicks: [6, 10, 14, 18],
  /** Each magic hit, 4 ticks after its cast shows on the player. */
  magicAfterCast: 4,
  magicDamage: [12, 28] as [number, number],
  poolCount: 12,
  poolCatchTicks: 3,
  poolDamage: [24, 25] as [number, number],
  markTick: 18,
  glowTick: 25,
  eruptionTick: 29,
  eruptionDamage: [34, 40] as [number, number],
  slamTick: 30,
  slamDamage: [35, 41] as [number, number],
  nextAction: 37,
} as const;

/** Insolence. R (40 swings), W: three swings, each at the player as it starts; the hit and the cracks 3 ticks later. */
export const OCELLUS_INSOLENCE = {
  swingTicks: [2, 7, 12],
  hitTicks: 3,
  damage: [35, 45] as [number, number],
  crackTicks: 16,
  nextAction: 20,
} as const;

/** R: the game's own line as he takes the prayer down. */
export const OCELLUS_SEVER_MESSAGE = 'Ocellus disrupts your concentration, severing your prayer!';

export const OCELLUS_DAMAGE_SOURCES = {
  melee: 'Ocellus',
  voidShot: 'Ocellus void shot',
  sweep: 'Ocellus sweep',
  spin: 'Ocellus Void Spin',
  spinSevered: 'Ocellus Void Spin (prayer left on)',
  rubble: 'Ocellus rubble',
  debris: 'Ocellus debris',
  pool: 'Ocellus void pool',
  untetherMagic: 'Ocellus Untether magic',
  eruption: 'Ocellus eruption',
  slam: 'Ocellus slam',
  insolence: 'Ocellus Insolence',
  crack: 'Ocellus crack',
} as const;
