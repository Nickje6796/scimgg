import type { OcellusSnapshot } from '../../../core/encounters/snapshot';
import { EQUIPMENT_PRESETS } from '../../../data/playerPresets';
import {
  OCELLUS_DAMAGE_SOURCES,
  OCELLUS_INSOLENCE,
  OCELLUS_KIND,
  OCELLUS_POSITIONS,
  OCELLUS_QUADRANT_ORDER,
  OCELLUS_SPIN,
  OCELLUS_STANDARD_TICKS,
  OCELLUS_SWEEP,
  OCELLUS_SWEEP_TICKS,
  OCELLUS_UNTETHER,
  ocellusSpinExplosions,
  ocellusSpinNextAction,
} from '../../../encounters/ocellus/constants';
import {
  buildOcellusControls,
  OCELLUS_ATTACKS_KEY,
  OCELLUS_CUES_KEY,
  OCELLUS_QUADRANT_KEY,
  type OcellusAttackSet,
} from '../../../encounters/ocellus/controls';
import {
  isUnderOcellus,
  ocellusIslandTiles,
  ocellusOrientation,
  ocellusSweepDirection,
  ocellusSweepRings,
} from '../../../encounters/ocellus/geometry';
import type { OcellusSpecial } from '../../../encounters/ocellus/snapshot';
import { OCELLUS_ACTOR_ID, OCELLUS_SIZE } from '../../../npcs/ocellus/constants';
import { cloneCombatSupplies, createEmptyCombatSupplies } from '../../../types/encounterLoadout';
import { createDefaultStats } from '../../../types/playerState';
import { PrayerType } from '../../../types/simulation';
import type {
  BeatApplicability,
  Goal,
  GroundClickAim,
  Guidance,
  Hazard,
  OffsetInput,
  Opportunity,
  Outcome,
  ProjectedMove,
  Sample,
  Section,
  Situation,
  TakeInput,
  Tile,
  Tip,
} from '../../model';
import { tileDistance } from '../../stepMarks';
import { beforeOffset, beforeTick, decision, protect, walkTo } from '../../tech';

/**
 * Ocellus's third phase as training sees it: pinned setups, the moments each attack is answered on, and goals judged
 * on what the fight resolved. Facts and their sources: `docs/encounters/ocellus-facts-spec.md`. The method is the
 * Wiki's (The Fractured Archive/Strategies, Ocellus phase 3): tank from the end of one of his sides, so he sweeps at a
 * corner and one step straight back dodges it, then in again before he turns, which keeps his back to the team; prayer off on the Void Spin's purple flash and back on as the sawblade forms; under
 * him for Untether's eruption and out on the last glow; under him through Insolence.
 */

const PLAYER = 'player';
const SOURCES = OCELLUS_DAMAGE_SOURCES;
const SEEDS = { encounterSeed: 123 } as const;
const COMBAT_SEED = 123;

/** The three tiles of his south side, west to east. The lessons tank from the first. */
export function southSide(destroyed: number): readonly [Tile, Tile, Tile] {
  const [x, y] = OCELLUS_POSITIONS[OCELLUS_QUADRANT_ORDER[destroyed]];
  return [
    [x, y - 1],
    [x + 1, y - 1],
    [x + 2, y - 1],
  ];
}
/**
 * Where the lessons tank from, each the end of a side: the west end of his south side, then round him by the west, so
 * each Void Spin's step leaves the last one's debris behind. The first two are one diagonal step apart.
 */
export function tankTiles(destroyed: number): readonly [Tile, Tile, Tile, Tile] {
  const [x, y] = OCELLUS_POSITIONS[OCELLUS_QUADRANT_ORDER[destroyed]];
  return [
    [x, y - 1],
    [x - 1, y],
    [x - 1, y + 2],
    [x, y + 3],
  ];
}
const middleOf = (destroyed: number): Tile => {
  const [x, y] = OCELLUS_POSITIONS[OCELLUS_QUADRANT_ORDER[destroyed]];
  return [x + 1, y + 1];
};

/** Under him on the first quadrant, a step from the first two tank tiles. */
const UNDER_CORNER: Tile = [OCELLUS_POSITIONS.northEast[0], OCELLUS_POSITIONS.northEast[1]];

const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1];
const holds = (tiles: readonly (readonly number[])[], tile: Tile) => tiles.some((each) => same(each, tile));

/* Reading the fight. */

function snapshotOf(sample: Sample): OcellusSnapshot | null {
  const snapshot = sample.state.encounter;
  return snapshot.kind === OCELLUS_KIND ? snapshot : null;
}

/** His south-west tile. */
function bossOf(sample: Sample): Tile | null {
  const npc = sample.state.npcs.find((each) => each.id === OCELLUS_ACTOR_ID);
  return npc === undefined ? null : [npc.position[0], npc.position[1]];
}

const standsOn = (sample: Sample): Tile => [sample.state.playerPosition[0], sample.state.playerPosition[1]];

/** Ticks into the special of `kind` under way, or null. */
function into(sample: Sample, kind: OcellusSpecial): number | null {
  const special = snapshotOf(sample)?.state.special;
  return special?.kind === kind ? sample.tick - special.startTick : null;
}

function hitsOn(sample: Sample, ...sources: readonly string[]) {
  return sample.state.damageHistory.filter(
    (entry) => entry.tick === sample.tick && entry.targetId === PLAYER && sources.includes(entry.source),
  );
}
const hitBy = (sample: Sample, ...sources: readonly string[]) => hitsOn(sample, ...sources).length > 0;

const explosionsOf = (sample: Sample): readonly number[] =>
  ocellusSpinExplosions(snapshotOf(sample)?.state.destroyed.length ?? 0);
/** The purple flash shows on this sample. */
const flashing = (sample: Sample): boolean => {
  const at = into(sample, 'spin');
  return at !== null && explosionsOf(sample).includes(at + OCELLUS_SPIN.flashBefore);
};
/** The sawblade forms under him on this sample. */
const sawing = (sample: Sample): boolean => {
  const at = into(sample, 'spin');
  return at !== null && explosionsOf(sample).includes(at + OCELLUS_SPIN.checkBefore);
};

/* His floor. */

function islandOf(sample: Sample): Tile[] {
  const quadrant = snapshotOf(sample)?.state.quadrant;
  return quadrant === undefined ? [] : ocellusIslandTiles(quadrant).map(([x, y]): Tile => [x, y]);
}
/** Beside him, where he hits with melee and the player reaches him: not off a corner, not under him. */
function besideHim(boss: Tile, [x, y]: Tile): boolean {
  const dx = x < boss[0] ? boss[0] - x : Math.max(0, x - boss[0] - OCELLUS_SIZE + 1);
  const dy = y < boss[1] ? boss[1] - y : Math.max(0, y - boss[1] - OCELLUS_SIZE + 1);
  return dx + dy === 1;
}
/** The end of one of his sides, from where he sweeps at a corner. */
function atCorner(boss: Tile, tile: Tile): boolean {
  const [dx, dy] = ocellusSweepDirection([boss[0], boss[1]], [tile[0], tile[1]]);
  return besideHim(boss, tile) && tile[0] !== boss[0] + 1 && tile[1] !== boss[1] + 1 && dx !== 0 && dy !== 0;
}
/** One step straight out from the side of him `tile` is beside. */
function stepBackFrom(boss: Tile, [x, y]: Tile): Tile {
  const out = (at: number, from: number) => (at < from ? -1 : at >= from + OCELLUS_SIZE ? 1 : 0);
  return [x + out(x, boss[0]), y + out(y, boss[1])];
}
/** Whether a player on `tile` leaves him facing the corner he sweeps at. Swept at a side, there is no corner to keep. */
function keepsHim(sample: Sample, boss: Tile, tile: Tile): boolean {
  const facing = sample.state.npcs.find((each) => each.id === OCELLUS_ACTOR_ID)?.lockedFacing;
  if (facing === undefined || facing % 512 === 0) return true;
  const [dx, dy] = ocellusSweepDirection([boss[0], boss[1]], [tile[0], tile[1]]);
  return ocellusOrientation(dx, dy) === facing;
}
/** Debris or a crack that still hurts a player standing on `tile` through `tick`. */
const hurtsAt = (sample: Sample, tile: Tile, tick: number): boolean =>
  (snapshotOf(sample)?.visuals.ground ?? []).some((piece) => same(piece.tile, tile) && tick < piece.untilTick);

/* Words. */

const PROMPTS = {
  sweepStep: 'Two hits: step one tile straight back.',
  sweepBack: 'Step in again on the same tile.',
  off: 'Purple flash: prayer off.',
  on: 'Sawblade: Protect from Melee.',
  rubble: 'Rubble overhead: step one tile.',
  magic: 'Untether: Protect from Magic.',
  pool: 'Void pool: step off it.',
  under: 'Stand under Ocellus.',
  out: 'Last glow: step out.',
  melee: 'Protect from Melee again.',
  insolenceUnder: 'Insolence: get under Ocellus.',
  insolenceOut: 'Last swing done: step out.',
} as const;

const SEVERED = 'prayer on at the check';
const EXPLOSION = 'explosion without Protect from Melee';
const FIRST_SPIN = 'first spin without Protect from Melee';
const RUBBLE = 'rubble';
const SWEEP = 'sweep';
const BACK = 'back in before he turns';
const MAGIC = 'magic without Protect from Magic';
const POOL = 'void pool';
const ERUPTION = 'eruption';
const SLAM = 'slam';
const INSOLENCE = 'Insolence';
const CRACK = 'cracked floor';
const PRAYER_BACK = 'Protect from Melee again';
const FINISHED = 'back in place';

/* Checks. */

const hazard = (name: string, observe: Hazard['observe'], practicedIn?: string): Hazard => ({
  name,
  observe,
  ...(practicedIn === undefined ? {} : { practicedIn }),
});

/** At `within`, whatever the hazards have already caught aside, this must hold. */
const atEnd = (name: string, within: number, holdsOn: (sample: Sample) => boolean, reason: string): Outcome => ({
  name,
  observe: (sample, cycle) =>
    cycle.offset < within ? null : holdsOn(sample) ? { passed: true } : { passed: false, reason },
});

const inPlace = (sample: Sample): boolean => {
  const boss = bossOf(sample);
  return boss !== null && besideHim(boss, standsOn(sample));
};
const praysMelee = (sample: Sample) => sample.state.activePrayer === PrayerType.ProtectMelee;

function spinGoal(destroyed: number, practicedIn?: string): Goal {
  const within = ocellusSpinNextAction(destroyed) - 1;
  const unprayed = (sample: Sample) => hitsOn(sample, SOURCES.spin).some((entry) => entry.prayedCorrectly !== true);
  return {
    expect: [
      atEnd(
        FINISHED,
        within,
        (sample) => praysMelee(sample) && inPlace(sample),
        'Stay beside him with Protect from Melee on.',
      ),
    ],
    avoid: [
      hazard(
        FIRST_SPIN,
        (sample) =>
          into(sample, 'spin') === OCELLUS_SPIN.hitTick && unprayed(sample)
            ? 'Have Protect from Melee on when he starts to spin.'
            : null,
        practicedIn,
      ),
      hazard(
        SEVERED,
        (sample) =>
          snapshotOf(sample)?.state.severedTick === sample.tick
            ? 'Your prayer was still on. Turn it off when you see the purple flash.'
            : null,
        practicedIn,
      ),
      hazard(
        EXPLOSION,
        (sample) =>
          into(sample, 'spin') !== OCELLUS_SPIN.hitTick && unprayed(sample)
            ? 'Turn Protect from Melee back on as the sawblade forms under him.'
            : null,
        practicedIn,
      ),
      hazard(
        RUBBLE,
        (sample) => (hitBy(sample, SOURCES.rubble, SOURCES.debris) ? 'Step off the tile the rubble falls on.' : null),
        practicedIn,
      ),
    ],
    checkpoints: [],
    within,
    timeout: 'The Void Spin did not finish.',
  };
}

/** From his second hit: the swing, its hit, and the hit after it. */
const SWEEP_SWING = OCELLUS_STANDARD_TICKS;
const SWEEP_WITHIN = SWEEP_SWING + OCELLUS_SWEEP_TICKS - 1;
/** The last tick he still stands as he swung: a tank beside him by then has not turned him. */
const SWEEP_BACK_BY = SWEEP_SWING + OCELLUS_SWEEP.holdTicks - 1;
const sweepGoal = (practicedIn?: string): Goal => ({
  expect: [
    atEnd(
      BACK,
      SWEEP_BACK_BY,
      (sample) => {
        const boss = bossOf(sample);
        return boss !== null && atCorner(boss, standsOn(sample)) && keepsHim(sample, boss, standsOn(sample));
      },
      'Step in again right after the sweep, on the same tile, so his back stays toward your team.',
    ),
  ],
  avoid: [
    hazard(
      SWEEP,
      (sample) =>
        hitBy(sample, SOURCES.sweep)
          ? 'Step one tile straight back just after his second hit lands, not sooner or later.'
          : null,
      practicedIn,
    ),
  ],
  checkpoints: [],
  within: SWEEP_WITHIN,
  timeout: 'He did not sweep.',
});

const UNTETHER_WITHIN = OCELLUS_UNTETHER.nextAction - 1;
const untetherGoal = (practicedIn?: string): Goal => ({
  expect: [
    atEnd(
      PRAYER_BACK,
      UNTETHER_WITHIN,
      (sample) => praysMelee(sample) && inPlace(sample),
      'Stand beside him with Protect from Melee on before his next hit.',
    ),
  ],
  avoid: [
    hazard(
      MAGIC,
      (sample) =>
        hitsOn(sample, SOURCES.untetherMagic).some((entry) => entry.prayedCorrectly !== true)
          ? 'Use Protect from Magic while he floats.'
          : null,
      practicedIn,
    ),
    hazard(
      POOL,
      (sample) => (hitBy(sample, SOURCES.pool) ? 'Step off a void pool as soon as it opens.' : null),
      practicedIn,
    ),
    hazard(
      ERUPTION,
      (sample) => (hitBy(sample, SOURCES.eruption) ? 'Be under him when the ground erupts.' : null),
      practicedIn,
    ),
    hazard(
      SLAM,
      (sample) => (hitBy(sample, SOURCES.slam) ? 'Step out from under him on the last glow.' : null),
      practicedIn,
    ),
  ],
  checkpoints: [],
  within: UNTETHER_WITHIN,
  timeout: 'Untether did not finish.',
});

const INSOLENCE_WITHIN = OCELLUS_INSOLENCE.nextAction - 1;
const insolenceGoal = (practicedIn?: string): Goal => ({
  expect: [atEnd(FINISHED, INSOLENCE_WITHIN, inPlace, 'Step out beside him before his next hit.')],
  avoid: [
    hazard(
      INSOLENCE,
      (sample) => (hitBy(sample, SOURCES.insolence) ? 'Get under him before he swings, and stay there.' : null),
      practicedIn,
    ),
    hazard(
      CRACK,
      (sample) => (hitBy(sample, SOURCES.crack) ? 'Step out onto floor without cracks.' : null),
      practicedIn,
    ),
  ],
  checkpoints: [],
  within: INSOLENCE_WITHIN,
  timeout: 'Insolence did not finish.',
});

/* Starts. */

const START_WAIT = 30;
const specialStarts = (kind: OcellusSpecial, name: string): Opportunity => ({
  name,
  within: START_WAIT,
  matches: (sample) => into(sample, kind) === 0,
});
/** His second hit in a row: the sweep is next. */
const beforeSweep: Opportunity = {
  name: "Ocellus's second hit",
  within: START_WAIT,
  matches: (sample) => {
    const state = snapshotOf(sample)?.state;
    return state?.next.kind === 'sweep' && state.lastAction?.tick === sample.tick;
  },
};

/* Ground clicks: what each must do, from wherever the learner stands. */

const REFUSED = {
  sweep: 'The sweep would still reach you there.',
  back: 'Click the tile you stepped back from, so he does not turn.',
  rubble: 'Pick a tile beside him with no rubble on it.',
  pool: 'There is a void pool there too.',
  under: 'Click a tile under him.',
  out: 'Click a tile beside him, off the cracks.',
} as const;

function aim(
  sample: Sample,
  options: {
    readonly instruction: string;
    readonly readsThrough: number;
    readonly checks: readonly string[];
    readonly good: (tile: Tile) => boolean;
    /** Of the good tiles, those the lesson marks first. */
    readonly best?: (tile: Tile) => boolean;
    readonly refused: string;
    /** Whether each tile on the way may be stood on at the end of `tick`; absent, only where the walk ends counts. */
    readonly along?: (tile: Tile, tick: number) => boolean;
  },
): GroundClickAim {
  const from = standsOn(sample);
  const answers = islandOf(sample).filter(options.good);
  const preferred = options.best === undefined ? [] : answers.filter(options.best);
  const marks = (preferred.length > 0 ? preferred : answers).sort(
    (a, b) => tileDistance(a, from) - tileDistance(b, from) || a[1] - b[1] || a[0] - b[0],
  );
  const nearest = marks.length === 0 ? 0 : tileDistance(marks[0], from);
  return {
    instruction: options.instruction,
    readsThrough: options.readsThrough,
    checks: options.checks,
    marks: marks.filter((tile) => tileDistance(tile, from) === nearest),
    answeredBy: (move: ProjectedMove) => {
      let answers = options.good(move.at(options.readsThrough));
      for (let tick = sample.tick + 1; answers && tick < options.readsThrough; tick++) {
        answers = options.along?.(move.at(tick), tick) ?? true;
      }
      return answers ? { accepted: true } : { accepted: false, reason: options.refused };
    },
  };
}

type Aim = GroundClickAim | Extract<BeatApplicability, { readonly kind: 'not-applicable' }>;
const nothing = (reason: string): Aim => ({ kind: 'not-applicable', reason });

function aimFor(prompt: string | undefined, sample: Sample): Aim | undefined {
  const boss = bossOf(sample);
  const snapshot = snapshotOf(sample);
  if (boss === null || snapshot === null) return nothing('Ocellus is gone.');
  const { next } = snapshot.state;
  switch (prompt) {
    case PROMPTS.sweepStep: {
      if (next.kind !== 'sweep') return nothing('No sweep is coming.');
      const stepBack = stepBackFrom(boss, standsOn(sample));
      // He faces the tile the player is on now; the hit reads the tile they stand on as he swings.
      const rings = ocellusSweepRings(
        [boss[0], boss[1]],
        ocellusSweepDirection([boss[0], boss[1]], [...standsOn(sample)]),
        snapshot.state.quadrant,
      ).flat();
      return aim(sample, {
        instruction: PROMPTS.sweepStep,
        readsThrough: next.tick,
        checks: [SWEEP],
        good: (tile) =>
          !holds(rings, tile) &&
          (besideHim(boss, tile) || same(tile, stepBack)) &&
          !hurtsAt(sample, tile, next.tick + 1),
        best: (tile) => same(tile, stepBack),
        refused: REFUSED.sweep,
      });
    }
    case PROMPTS.sweepBack: {
      const { lastAction } = snapshot.state;
      const heldThrough = (lastAction?.tick ?? 0) + OCELLUS_SWEEP.holdTicks - 1;
      // Once the swing is over he comes after a learner out of his reach: where he will stand is not known.
      if (lastAction?.kind !== 'sweep' || sample.tick >= heldThrough) {
        return nothing('He is walking to you. Stand at the end of a side.');
      }
      return aim(sample, {
        instruction: PROMPTS.sweepBack,
        readsThrough: heldThrough,
        checks: [BACK],
        good: (tile) => atCorner(boss, tile) && keepsHim(sample, boss, tile) && !hurtsAt(sample, tile, sample.tick + 2),
        along: (tile) => besideHim(boss, tile),
        refused: REFUSED.back,
      });
    }
    case PROMPTS.rubble: {
      const [rubble] = snapshot.visuals.rubble;
      if (rubble === undefined) return nothing('No rubble is falling on you.');
      return aim(sample, {
        instruction: PROMPTS.rubble,
        readsThrough: rubble.landTick - 1,
        checks: [RUBBLE],
        good: (tile) => !same(tile, rubble.tile) && besideHim(boss, tile) && !hurtsAt(sample, tile, sample.tick + 2),
        best: (tile) => atCorner(boss, tile),
        refused: REFUSED.rubble,
      });
    }
    case PROMPTS.pool: {
      const [pools] = snapshot.visuals.pools;
      if (pools === undefined) return nothing('No void pool is open.');
      return aim(sample, {
        instruction: PROMPTS.pool,
        readsThrough: pools.catchTick - 1,
        checks: [POOL],
        good: (tile) => !holds(pools.tiles, tile),
        refused: REFUSED.pool,
      });
    }
    case PROMPTS.under: {
      const at = into(sample, 'untether');
      if (at === null) return nothing('Ocellus is not floating.');
      return aim(sample, {
        instruction: PROMPTS.under,
        readsThrough: sample.tick - at + OCELLUS_UNTETHER.eruptionTick - 1,
        checks: [ERUPTION],
        good: (tile) => isUnderOcellus([boss[0], boss[1]], [tile[0], tile[1]]),
        refused: REFUSED.under,
      });
    }
    case PROMPTS.out: {
      const at = into(sample, 'untether');
      if (at === null) return nothing('Ocellus is not floating.');
      return aim(sample, {
        instruction: PROMPTS.out,
        readsThrough: sample.tick - at + OCELLUS_UNTETHER.slamTick - 1,
        checks: [SLAM],
        good: (tile) => besideHim(boss, tile),
        best: (tile) => atCorner(boss, tile),
        refused: REFUSED.out,
      });
    }
    case PROMPTS.insolenceUnder: {
      const at = into(sample, 'insolence');
      if (at === null) return nothing('Ocellus is not using Insolence.');
      return aim(sample, {
        instruction: PROMPTS.insolenceUnder,
        readsThrough: sample.tick - at + OCELLUS_INSOLENCE.swingTicks[0] + OCELLUS_INSOLENCE.hitTicks - 1,
        checks: [INSOLENCE],
        good: (tile) => isUnderOcellus([boss[0], boss[1]], [tile[0], tile[1]]),
        // From his middle the swings go south, so the ends of his sides stay clean.
        best: (tile) => same(tile, [boss[0] + 1, boss[1] + 1]),
        refused: REFUSED.under,
      });
    }
    case PROMPTS.insolenceOut: {
      const at = into(sample, 'insolence');
      if (at === null) return nothing('Ocellus is not using Insolence.');
      return aim(sample, {
        instruction: PROMPTS.insolenceOut,
        readsThrough: next.tick - 1,
        // On a crack already, the next tick hurts whatever is clicked.
        checks: hurtsAt(sample, standsOn(sample), sample.tick + 1) ? [FINISHED] : [FINISHED, CRACK],
        good: (tile) => besideHim(boss, tile) && !hurtsAt(sample, tile, sample.tick + 2),
        best: (tile) => atCorner(boss, tile),
        along: (tile, tick) => !hurtsAt(sample, tile, tick + 1),
        refused: REFUSED.out,
      });
    }
    default:
      return undefined;
  }
}

/** The tile a player following a step's tip clicks: the first of the aim's marks, unless they already stand well. */
function tipStep(prompt: string, sample: Sample): TakeInput[] {
  const found = aimFor(prompt, sample);
  if (found === undefined || 'kind' in found) return [];
  const [mark] = found.marks ?? [];
  return mark === undefined || same(mark, standsOn(sample)) ? [] : [walkTo(mark)];
}

const pray = (sample: Sample, wanted: PrayerType | null, input: TakeInput): TakeInput[] =>
  sample.state.activePrayer === wanted ? [] : [input];

/* The binding. */

/** The example's step off the rubble comes on the tick after an explosion, between two prayer clicks. */
const rubbleStepOffset = (destroyed: number): number => (destroyed === 0 ? 6 : 9);

function spinExample(destroyed: number, dodge: Tile): OffsetInput[] {
  const inputs = ocellusSpinExplosions(destroyed).flatMap((explosion) => [
    decision(PROMPTS.off, beforeOffset(explosion - 1, protect(null))),
    decision(PROMPTS.on, beforeOffset(explosion, protect('melee'))),
  ]);
  inputs.push(decision(PROMPTS.rubble, beforeOffset(rubbleStepOffset(destroyed), walkTo(dodge))));
  return inputs.sort((a, b) => a.beforeOffset - b.beforeOffset);
}

export const ocellus = {
  prompts: PROMPTS,

  /**
   * One quadrant with the lessons' own loadout. The player can neither die nor run out of prayer: the lessons teach
   * where to stand and when to pray, not supplies. Protect from Melee is on from the start, as a tank's is.
   */
  situation(options: {
    readonly attacks: OcellusAttackSet;
    readonly destroyed?: number;
    readonly cues?: boolean;
  }): Situation {
    const preset = EQUIPMENT_PRESETS.ocellus.scythe;
    const destroyed = options.destroyed ?? 0;
    return {
      encounter: OCELLUS_KIND,
      trainingMenu: {
        summary: 'Tank his third phase: dodge sweeps without turning him and time your prayer for Void Spin.',
        intro:
          'These lessons cover the tank in phase 3. Start with the sweep, then learn Void Spin one explosion at a time.',
        topics: {},
      },
      baseline: {
        mechanics: {
          ...buildOcellusControls().defaultMechanicsConfig,
          [OCELLUS_ATTACKS_KEY]: options.attacks,
          [OCELLUS_QUADRANT_KEY]: String(destroyed + 1),
          [OCELLUS_CUES_KEY]: options.cues === true,
          infiniteHealth: true,
          infinitePrayer: true,
        },
        seeds: SEEDS,
        combatSeed: COMBAT_SEED,
        start: southSide(destroyed)[0],
        stats: createDefaultStats(),
        inventory: preset.inventory.map((slot) => (slot === null ? null : { ...slot })),
        equipment: { ...preset.equipment },
        supplies: cloneCombatSupplies(preset.supplies ?? createEmptyCombatSupplies()),
        attackStylePerCategory: {},
        prepot: false,
        openingCommands: [],
      },
      prefix: [beforeTick(2, protect('melee'))],
      throughTick: 5,
    };
  },

  sections: {
    /** `count` sweeps in a row, each dodged with a step straight back from `from` (his south side's west end) and in again. */
    sweep(options: {
      readonly id?: string;
      readonly count: number;
      readonly from?: Tile;
      readonly practicedIn?: string;
    }): Section {
      const from = options.from ?? southSide(0)[0];
      const boss = OCELLUS_POSITIONS[OCELLUS_QUADRANT_ORDER[0]];
      return {
        id: options.id ?? 'sweep',
        name: 'Sweep',
        start: beforeSweep,
        count: options.count,
        example: [
          decision(PROMPTS.sweepStep, beforeOffset(SWEEP_SWING, walkTo(stepBackFrom([boss[0], boss[1]], from)))),
          decision(PROMPTS.sweepBack, beforeOffset(SWEEP_SWING + 1, walkTo(from))),
        ],
        summary: 'He hits twice, then sweeps the way he faces. Your team hits harder from behind him.',
        goal: sweepGoal(options.practicedIn),
      };
    },

    /** One Void Spin, its rubble stepped off onto `dodge`. */
    spin(options: {
      readonly id: string;
      readonly destroyed: number;
      readonly dodge: Tile;
      readonly practicedIn?: string;
    }): Section {
      return {
        id: options.id,
        name: 'Void Spin',
        start: specialStarts('spin', "Ocellus's Void Spin"),
        example: spinExample(options.destroyed, options.dodge),
        summary: 'Pray for the first spin. Then flash: off. Sawblade: on.',
        goal: spinGoal(options.destroyed, options.practicedIn),
      };
    },

    /** Three Void Spins, a step round him for each, so none lands on the last one's debris. */
    spins(destroyed: number): Section[] {
      const [, ...dodges] = tankTiles(destroyed);
      return dodges.map((dodge, index) => ocellus.sections.spin({ id: `spin-${index + 1}`, destroyed, dodge }));
    },

    untether(options: {
      readonly id?: string;
      readonly pools: readonly Tile[];
      readonly back: Tile;
      readonly practicedIn?: string;
    }): Section {
      return {
        id: options.id ?? 'untether',
        name: 'Untether',
        start: specialStarts('untether', "Ocellus's Untether"),
        example: [
          decision(PROMPTS.magic, beforeOffset(2, protect('magic'))),
          ...options.pools.map((tile, index) =>
            decision(PROMPTS.pool, beforeOffset(OCELLUS_UNTETHER.castTicks[index] + 1, walkTo(tile))),
          ),
          decision(PROMPTS.under, beforeOffset(OCELLUS_UNTETHER.castTicks[3] + 4, walkTo(UNDER_CORNER))),
          decision(PROMPTS.out, beforeOffset(OCELLUS_UNTETHER.eruptionTick, walkTo(options.back))),
          decision(PROMPTS.melee, beforeOffset(OCELLUS_UNTETHER.slamTick + 2, protect('melee'))),
        ],
        summary: 'He floats and throws magic, then the ground erupts everywhere but under him.',
        goal: untetherGoal(options.practicedIn),
      };
    },

    insolence(options: { readonly id?: string; readonly back: Tile; readonly practicedIn?: string }): Section {
      const last = OCELLUS_INSOLENCE.swingTicks[2] + OCELLUS_INSOLENCE.hitTicks;
      return {
        id: options.id ?? 'insolence',
        name: 'Insolence',
        start: specialStarts('insolence', "Ocellus's Insolence"),
        example: [
          decision(PROMPTS.insolenceUnder, beforeOffset(1, walkTo(middleOf(0)))),
          decision(PROMPTS.insolenceOut, beforeOffset(last + 1, walkTo(options.back))),
        ],
        summary: 'Three swings crack the floor in a line toward you.',
        goal: insolenceGoal(options.practicedIn),
      };
    },
  },

  /**
   * What Guided and a drill ask: a prayer already as it should be is not asked for, and a step takes any click that
   * answers the attack from where the learner stands.
   */
  guidance(): Guidance {
    return {
      applies: ({ resolved, sample }) => {
        if (resolved.kind !== 'action' || resolved.action.type !== 'protectionPrayer') return undefined;
        if (sample.state.activePrayer !== resolved.action.prayer) return undefined;
        return {
          kind: 'satisfied',
          reason: resolved.action.prayer === null ? 'Your prayer is already off.' : 'That prayer is already on.',
        };
      },
      groundClickAim: ({ input, sample }) => aimFor(input.decision, sample),
    };
  },

  /** Each rule of thumb, with the rule as something to do. */
  tips: {
    sweep: {
      text: 'Hit, hit, back, in. Tank from the end of his side.',
      checks: [SWEEP],
      decisions: [PROMPTS.sweepStep],
      follow: (sample) => {
        const next = snapshotOf(sample)?.state.next;
        return next?.kind === 'sweep' && next.tick === sample.tick + 1 ? tipStep(PROMPTS.sweepStep, sample) : [];
      },
    } satisfies Tip,
    off: {
      text: 'Purple flash or low tone: turn your prayer off right away.',
      checks: [SEVERED],
      decisions: [PROMPTS.off],
      follow: (sample) => (flashing(sample) ? pray(sample, null, protect(null)) : []),
    } satisfies Tip,
    /** The same rule where the practice tones are off, as in the game. */
    offNoTone: {
      text: 'Purple flash: turn your prayer off right away.',
      checks: [SEVERED],
      decisions: [PROMPTS.off],
      follow: (sample) => (flashing(sample) ? pray(sample, null, protect(null)) : []),
    } satisfies Tip,
    on: {
      text: 'Sawblade or high tone: Protect from Melee, one tick after off.',
      checks: [EXPLOSION],
      decisions: [PROMPTS.on],
      follow: (sample) => (sawing(sample) ? pray(sample, PrayerType.ProtectMelee, protect('melee')) : []),
    } satisfies Tip,
    onNoTone: {
      text: 'Off, then on again the very next tick as the sawblade forms.',
      checks: [EXPLOSION],
      decisions: [PROMPTS.on],
      follow: (sample) => (sawing(sample) ? pray(sample, PrayerType.ProtectMelee, protect('melee')) : []),
    } satisfies Tip,
    rubble: {
      text: 'Rubble falls where you stood. Step right after an explosion.',
      checks: [RUBBLE],
      decisions: [PROMPTS.rubble],
      follow: (sample) => {
        const at = into(sample, 'spin');
        const falling = snapshotOf(sample)?.visuals.rubble[0];
        return at !== null && explosionsOf(sample).includes(at) && falling && same(falling.tile, standsOn(sample))
          ? tipStep(PROMPTS.rubble, sample)
          : [];
      },
    } satisfies Tip,
    magic: {
      text: 'He throws magic while he floats, so keep Protect from Magic on.',
      checks: [MAGIC],
      decisions: [PROMPTS.magic],
      follow: (sample) =>
        into(sample, 'untether') === 1 ? pray(sample, PrayerType.ProtectMagic, protect('magic')) : [],
    } satisfies Tip,
    pool: {
      text: 'A pool always opens under you. Step to clear floor.',
      checks: [POOL],
      decisions: [PROMPTS.pool],
      follow: (sample) => {
        const [pools] = snapshotOf(sample)?.visuals.pools ?? [];
        return pools !== undefined && holds(pools.tiles, standsOn(sample)) ? tipStep(PROMPTS.pool, sample) : [];
      },
    } satisfies Tip,
    out: {
      text: 'Wait under his edge, so one step takes you out.',
      checks: [SLAM],
      decisions: [PROMPTS.out],
      follow: (sample) =>
        into(sample, 'untether') === OCELLUS_UNTETHER.eruptionTick - 1 ? tipStep(PROMPTS.out, sample) : [],
    } satisfies Tip,
    insolence: {
      text: 'His swings start past his own tiles. Under him is safe.',
      checks: [INSOLENCE],
      decisions: [PROMPTS.insolenceUnder],
      follow: (sample) => (into(sample, 'insolence') === 0 ? tipStep(PROMPTS.insolenceUnder, sample) : []),
    } satisfies Tip,
  },
};
