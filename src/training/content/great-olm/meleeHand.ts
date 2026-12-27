import { isInOlmFov, type OlmHeadDirection, type OlmSide } from '../../../encounters/greatOlm/constants';
import { moveFactsOf, projectGroundClick } from '../../groundClick';
import type {
  BeatApplicability,
  Comparability,
  Goal,
  GroundClickAim,
  Guidance,
  OffsetInput,
  Opportunity,
  Outcome,
  ProjectedMove,
  Sample,
  TickInput,
  Tile,
  Tip,
} from '../../model';
import { beforeOffset, beforeTick, decision, walkTo } from '../../tech';
import {
  ATTACK,
  attackedHand,
  attackingHand,
  CYCLE_TICKS,
  cycleTick,
  dousedFire,
  FIRST_ACTION_TICK,
  flameWallRows,
  handAlive,
  handSpecial,
  headAction,
  olmState,
  standsOn,
} from './binding';

/**
 * The 4:1 melee hand route with a four-tick weapon, on Olm's own cycle (`cycleTick`): he acts on 4, 8,
 * 12 and 16, reading the tile the player stood on as the tick began. The hits fall one tick after he
 * acts, on 5 and 9 from Thumb, 13 after Mid Skip and 17 from Right Side. Standing out of his view on 12
 * and on 16 makes him turn his head instead of attacking and using the hand's special, so he gets one
 * attack a round, on 4.
 *
 * `src/encounters/greatOlm/__tests__/soloMethods.test.ts` proves the round and its one-tick mistakes;
 * `__tests__/fourOneProof.test.ts` proves it on the lessons' own fights, with the drills' routes.
 */

export type Spot = 'midSkip' | 'thumb' | 'rightSide' | 'flameSkip' | 'acidStep';

/** The spots' names as the RuneLite "CoX Olm 4:1 melee" tile pack has them; `Acid Step` is training's own. */
const SPOT_NAMES: Readonly<Record<Spot, string>> = {
  midSkip: 'Mid Skip',
  thumb: 'Thumb',
  rightSide: 'Right Side',
  flameSkip: 'Flame Skip',
  acidStep: 'Acid Step',
};

const EAST: Readonly<Record<Spot, Tile>> = {
  midSkip: [37, 45],
  thumb: [37, 41],
  rightSide: [37, 38],
  // The pack marks [36, 36]; a wall still fits there, so the lesson's is a row further
  // (facts spec, Flame Skip: no wall on rows 35 and below).
  flameSkip: [36, 35],
  // Two ticks out and two back meet no pool of an Acid Drip twice, and Olm still sees it (`acidProof.test.ts`).
  acidStep: [35, 44],
};

/** The room is point-symmetric between the walls. */
export function tileOf(spot: Spot, side: OlmSide = 'east'): Tile {
  const [x, y] = EAST[spot];
  return side === 'east' ? [x, y] : [65 - x, 88 - y];
}

export const placesOf = (spots: readonly Spot[], side: OlmSide = 'east'): Tile[] =>
  spots.map((spot) => tileOf(spot, side));
export const labelsOf = (spots: readonly Spot[]): string[] => spots.map((spot) => SPOT_NAMES[spot]);
export const ROUND_SPOTS: readonly Spot[] = ['midSkip', 'thumb', 'rightSide'];

export const ATTACK_PROMPT = 'Click the melee hand.';
const promptFor = (spot: Spot) => `Click ${SPOT_NAMES[spot]}.`;

/** The checks a floor click answers. */
export const SKIP_MID = 'Mid Skip';
export const SKIP_RIGHT = 'Right Side skip';
export const BACK_ON_THUMB = 'back on Thumb';
export const FLAME_SKIP = 'Flame Skip';
export const ACID_STEP = 'Acid Step';

interface Walk {
  readonly kind: 'walk';
  /** The tick of the cycle the click lands on; past 16 it runs into the next round. */
  readonly t: number;
  readonly to: Spot;
  /** The tick the player must be on the tile by. */
  readonly by: number;
  readonly check: string;
  /**
   * How Olm must stand for the click to do anything, as the step before left him: looking at the hand
   * (`hand`), at the middle (`middle`), or at the hand by his next action (`turning`).
   */
  readonly needs?: 'hand' | 'middle' | 'turning';
  /** The walk a Flame Wall is up for: it starts from the tile whose fire was just doused, or stays inside the open row. */
  readonly throughFire?: boolean;
  /** The decision's words, where they are not the spot's own. */
  readonly prompt?: string;
}
interface Attack {
  readonly kind: 'attack';
  readonly t: number;
  readonly prompt?: string;
}
export type Step = Walk | Attack;

export const attackAt = (t: number, prompt?: string): Attack => ({ kind: 'attack', t, prompt });
export const toMidSkip = (t: number, by: number, other: Partial<Walk> = {}): Walk => ({
  kind: 'walk',
  t,
  to: 'midSkip',
  by,
  check: SKIP_MID,
  needs: 'hand',
  ...other,
});
export const toRightSide = (t: number, by: number): Walk => ({
  kind: 'walk',
  t,
  to: 'rightSide',
  by,
  check: SKIP_RIGHT,
  needs: 'middle',
});
export const toThumb = (t: number, by: number, prompt?: string): Walk => ({
  kind: 'walk',
  t,
  to: 'thumb',
  by,
  check: BACK_ON_THUMB,
  prompt,
});

export const toFlameSkip = (t: number, by: number): Walk => ({
  kind: 'walk',
  t,
  to: 'flameSkip',
  by,
  check: FLAME_SKIP,
});

export const toAcidStep = (t: number, by: number): Walk => ({
  kind: 'walk',
  t,
  to: 'acidStep',
  by,
  check: ACID_STEP,
});

/** One round, from Olm's attack on 4 to the next: each click the tick after the hit or the arrival before it. */
export const ROUND: readonly Step[] = [
  attackAt(5),
  toMidSkip(10, 11),
  attackAt(12),
  toRightSide(14, 15),
  attackAt(16),
  toThumb(18, 19),
];

/** The absolute tick of cycle tick `t` of round `round` (0 for the first) in a fight started with the mage hand down. */
export const tickOf = (t: number, round = 0): number => FIRST_ACTION_TICK - 4 + t + CYCLE_TICKS * round;

/** The steps from cycle tick `from` to `to`. */
export const steps = (from: number, to: number, route: readonly Step[] = ROUND): Step[] =>
  route.filter((step) => step.t >= from && step.t <= to);

const promptOf = (step: Step) => step.prompt ?? (step.kind === 'attack' ? ATTACK_PROMPT : promptFor(step.to));

function inputOf(step: Step, side: OlmSide) {
  return step.kind === 'attack' ? ATTACK : walkTo(tileOf(step.to, side));
}

/**
 * The quiet start every lesson in the rhythm shares: the player starts on Right Side, so the first
 * action turns Olm's head to the hand whatever the hits roll, then plays the round through `throughTick`.
 */
export function intoRhythm(throughTick: number, side: OlmSide = 'east'): TickInput[] {
  const inputs: TickInput[] = [];
  for (let round = 0; tickOf(1, round) <= throughTick; round++) {
    const route: readonly Step[] = round === 0 ? [attackAt(5), toThumb(6, 7), attackAt(8), ...steps(10, 18)] : ROUND;
    for (const step of route) inputs.push(beforeTick(tickOf(step.t, round), inputOf(step, side)));
  }
  return inputs.filter((input) => input.beforeTick <= throughTick);
}

/** The example for `route`, with offsets from cycle tick `startsOn`. Every click is a decision. */
export function routeExample(route: readonly Step[], startsOn: number, side: OlmSide = 'east'): OffsetInput[] {
  return route.map((step) => decision(promptOf(step), beforeOffset(step.t - startsOn, inputOf(step, side))));
}

/** Cycle tick `t` coming round, as a section's start: each time his clock reaches it, whatever the learner did. */
export function onCycleTick(t: number, name: string, period = CYCLE_TICKS): Opportunity {
  return {
    name,
    within: period + 1,
    matches: (sample) => {
      const now = cycleTick(sample);
      return now !== null && handAlive(sample) && (now - t) % period === 0;
    },
  };
}

/** The hit on cycle tick `t`: the attack started on that very tick. */
export function hitOn(t: number, startsOn: number, name: string, practicedIn?: string): Outcome {
  return {
    name,
    ...(practicedIn === undefined ? {} : { practicedIn }),
    observe: (sample, cycle) => {
      if (cycle.offset !== t - startsOn) return null;
      if (attackedHand(sample) !== null) return { passed: true };
      if (sample.state.playerNextAttackTick > sample.tick + 1) {
        return {
          passed: false,
          reason: 'You hit the hand off the beat, so your weapon was not ready.',
          untipped: true,
        };
      }
      return { passed: false, reason: 'You did not hit the melee hand right after Olm acted.' };
    },
  };
}

/**
 * Mid Skip did what it can: Olm turned to the middle, or he looked there already. A hit from Thumb that misses has him
 * look away on 8 (no fresh hit on the hand, and the middle sees Thumb), and then nothing on the route stops his attack.
 */
export const midSkipped = (sample: Sample): boolean =>
  !handSpecial(sample) && olmState(sample)?.headDirection === 'MIDDLE' && headAction(sample) !== null;

/** Olm turning his head on cycle tick `t` instead of attacking: what standing out of his view does. */
function skipOn(
  t: number,
  startsOn: number,
  name: string,
  practicedIn?: string,
  skipped = (sample: Sample): boolean => headAction(sample) === 'turn' && !handSpecial(sample),
): Outcome {
  return {
    name,
    ...(practicedIn === undefined ? {} : { practicedIn }),
    observe: (sample, cycle) => {
      if (cycle.offset !== t - startsOn) return null;
      if (skipped(sample)) return { passed: true };
      return {
        passed: false,
        reason: `You were still in Olm's view, so he ${handSpecial(sample) ? 'used a special' : 'attacked'}.`,
      };
    },
  };
}

export const skipMid = (t: number, startsOn: number, practicedIn?: string): Outcome =>
  skipOn(t, startsOn, SKIP_MID, practicedIn, midSkipped);
export const skipRight = (t: number, startsOn: number, practicedIn?: string): Outcome =>
  skipOn(t, startsOn, SKIP_RIGHT, practicedIn);

/** Standing on `spot` on cycle tick `t`. */
export function backOnThumb(t: number, startsOn: number, side: OlmSide = 'east'): Outcome {
  return {
    name: BACK_ON_THUMB,
    observe: (sample, cycle) => {
      if (cycle.offset !== t - startsOn) return null;
      return standsOn(sample, tileOf('thumb', side))
        ? { passed: true }
        : { passed: false, reason: 'You were not back on Thumb for the next round.' };
    },
  };
}

const sameTile = (a: Tile, b: Tile) => a[0] === b[0] && a[1] === b[1];

/** Why a floor click has no purpose as Olm stands now, or null when it has. */
function purposeProblem(step: Walk, sample: Sample, side: OlmSide): string | null {
  const facing = olmState(sample)?.headDirection;
  if (step.needs === undefined || facing === undefined) return null;
  if (step.needs === 'middle') {
    return facing === 'MIDDLE' ? null : 'Olm is still looking at the melee hand, so Right Side does nothing now.';
  }
  const [x, y] = sample.state.playerPosition;
  const turning = step.needs === 'turning' && facing === 'MIDDLE' && !isInOlmFov('MIDDLE', side, [x, y]);
  return facing === 'RIGHT' || turning ? null : 'Olm is not looking at the melee hand, so Mid Skip does nothing now.';
}

/** What Olm has on the floor that can stop the walk (to `to`, where given) after the tell shows it, or null. */
export function floorProblem(sample: Sample, throughFire = false, to?: Tile): string | null {
  // A bolt binds whoever it meets, on a tick the tell cannot give. It keeps to its column, so only the walk's own count.
  const [x] = sample.state.playerPosition;
  const inTheWay = (bolt: { readonly x: number }) =>
    to === undefined || (bolt.x >= Math.min(x, to[0]) && bolt.x <= Math.max(x, to[0]));
  if (olmState(sample)?.lightningBolts.some(inTheWay)) return "Olm's lightning is on the floor: dodge that first.";
  // A wall blocks from two ticks after its cast, before its Fires show.
  if (!throughFire && flameWallRows(sample).length > 0) return 'A Flame Wall is in your way now.';
  return null;
}

/**
 * The floor click on `tile`, judged by having the learner on it on tick `by`: not applicable from where no
 * click does.
 */
export function tileAim(
  sample: Sample,
  aim: {
    readonly tile: Tile;
    readonly name: string;
    readonly by: number;
    readonly check: string;
    readonly instruction: string;
    readonly untipped: boolean;
    /** The way opens on the next tick, which a projection from this one cannot know: the click on the tile is enough. */
    readonly opening?: boolean;
  },
): GroundClickAim | Extract<BeatApplicability, { kind: 'not-applicable' }> {
  const { tile, name, by } = aim;
  const answeredBy = (move: ProjectedMove) =>
    sameTile(aim.opening === true ? move.to : move.at(by), tile)
      ? ({ accepted: true } as const)
      : ({ accepted: false, reason: `That click won't put you on ${name} in time.` } as const);
  const move = projectGroundClick(moveFactsOf(sample), { to: tile }, [], by);
  if ('unknown' in move || !answeredBy(move).accepted) {
    return { kind: 'not-applicable', reason: `You can't reach ${name} in time from here.` };
  }
  return {
    instruction: aim.instruction,
    readsThrough: by,
    checks: [aim.check],
    marks: [tile],
    ...(aim.untipped ? { untipped: true as const } : {}),
    answeredBy,
  };
}

/** `step`'s floor click, judged by where it has the learner on the tick Olm looks: the method's own tile. */
function aimFor(
  step: Walk,
  sample: Sample,
  side: OlmSide,
  untipped: boolean,
): GroundClickAim | Extract<BeatApplicability, { kind: 'not-applicable' }> {
  const problem = purposeProblem(step, sample, side) ?? floorProblem(sample, step.throughFire, tileOf(step.to, side));
  if (problem !== null) return { kind: 'not-applicable', reason: problem };
  // A doused Fire's tile opens on the next tick; from Thumb, running, the click on Mid Skip is then on time
  // (`__tests__/fourOneProof.test.ts`).
  const opening =
    step.throughFire === true &&
    dousedFire(sample) &&
    sample.state.isRunEnabled &&
    standsOn(sample, tileOf('thumb', side));
  return tileAim(sample, {
    tile: tileOf(step.to, side),
    name: SPOT_NAMES[step.to],
    by: sample.tick + 1 + (step.by - step.t),
    check: step.check,
    instruction: promptOf(step),
    untipped,
    opening,
  });
}

/**
 * Guided's say on the route: no click on the hand of a learner already attacking it, nor once it is
 * down, and each floor click judged by its aim. `startsOn` is the cycle tick the section starts on.
 */
export function routeGuidance(route: readonly Step[], startsOn: number, side: OlmSide = 'east'): Guidance {
  const walks = route.filter((step): step is Walk => step.kind === 'walk');
  return {
    applies: ({ resolved, sample }) => {
      if (!handAlive(sample)) return { kind: 'not-applicable', reason: 'The melee hand is down.' };
      if (resolved.kind === 'action' && resolved.action.type === 'attackTarget' && attackingHand(sample)) {
        return { kind: 'satisfied', reason: 'You are already attacking the melee hand.' };
      }
      return undefined;
    },
    groundClickAim: ({ offset, sample }) => {
      const step = walks.find((walk) => walk.t - startsOn === offset);
      if (step === undefined) return undefined;
      // A tip about "after the hit" is not true of a learner who did not just hit.
      return aimFor(step, sample, side, attackedHand(sample) === null);
    },
  };
}

/** Which way the clean round has Olm looking on cycle tick `t`: the middle from Mid Skip to Right Side, else at the hand. */
const facingOn = (t: number): OlmHeadDirection => (t >= 12 && t <= 15 ? 'MIDDLE' : 'RIGHT');

/** The ghost goes on as a reference while Olm looks another way than in the clean round. */
export const ROUND_COMPARABILITY: Comparability = {
  diverged: () => null,
  matchAt: ({ sample }) => {
    const t = cycleTick(sample);
    if (!handAlive(sample)) return { kind: 'hidden', reason: 'The melee hand is down.' };
    return t === null || olmState(sample)?.headDirection === facingOn(t)
      ? { kind: 'aligned' }
      : { kind: 'reference', reason: 'Olm is looking another way in your fight.' };
  },
};

export const HIT_CHECKS = {
  first: 'first hit from Thumb',
  second: 'second hit from Thumb',
  mid: 'hit after Mid Skip',
  right: 'hit from Right Side',
} as const;

/** On one of the round's tiles and not attacking yet: attack. */
export function clickOnArrivalTip(side: OlmSide = 'east', spots: readonly Spot[] = ROUND_SPOTS): Tip {
  return {
    text: 'Reach the tile, then click the melee hand right away.',
    checks: Object.values(HIT_CHECKS),
    decisions: [ATTACK_PROMPT],
    follow: (sample) =>
      handAlive(sample) && !attackingHand(sample) && spots.some((spot) => standsOn(sample, tileOf(spot, side)))
        ? [ATTACK]
        : [],
  };
}

/** The second hit from Thumb, counted on Olm's clock. */
export function midSkipTip(side: OlmSide = 'east'): Tip {
  return {
    text: 'Hit twice from Thumb, then click Mid Skip.',
    checks: [SKIP_MID],
    decisions: [promptFor('midSkip')],
    follow: (sample) =>
      cycleTick(sample) === 9 && attackedHand(sample) !== null ? [walkTo(tileOf('midSkip', side))] : [],
  };
}

export function rightSideTip(side: OlmSide = 'east'): Tip {
  return {
    text: 'Olm looks to the middle: hit once, then click Right Side.',
    checks: [SKIP_RIGHT],
    decisions: [promptFor('rightSide')],
    // After a miss from Thumb he looks there on 8 already: that hit, on 9, is still Mid Skip's.
    follow: (sample) =>
      olmState(sample)?.headDirection === 'MIDDLE' && attackedHand(sample) !== null && cycleTick(sample) !== 9
        ? [walkTo(tileOf('rightSide', side))]
        : [],
  };
}

/** The whole round's goal, on a section starting on Olm's attack (cycle tick 4). */
export function roundGoal(side: OlmSide = 'east', practice: { mid?: string; right?: string } = {}): Goal {
  return {
    expect: [
      hitOn(5, 4, HIT_CHECKS.first),
      hitOn(9, 4, HIT_CHECKS.second),
      skipMid(12, 4, practice.mid),
      hitOn(13, 4, HIT_CHECKS.mid, practice.mid),
      skipRight(16, 4, practice.right),
      hitOn(17, 4, HIT_CHECKS.right, practice.right),
      backOnThumb(19, 4, side),
    ],
    avoid: [],
    checkpoints: [],
    within: 15,
    timeout: 'The round did not finish.',
  };
}

export const ROUND_EVIDENCE = [
  'docs/encounters/great-olm-facts-spec.md#4-tick-cycle--head-turning',
  'src/encounters/greatOlm/__tests__/soloMethods.test.ts',
  'src/data/tilePackPresets.ts',
  'src/data/playerPresets.ts',
  'src/training/content/great-olm/__tests__/fourOneProof.test.ts',
] as const;
