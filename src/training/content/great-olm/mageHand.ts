import { isInOlmFov, lateralOffset, type OlmHeadDirection, type OlmSide } from '../../../encounters/greatOlm/constants';
import type {
  Comparability,
  Goal,
  Guidance,
  OffsetInput,
  Opportunity,
  Outcome,
  Sample,
  TickInput,
  Tile,
  Tip,
} from '../../model';
import { beforeOffset, beforeTick, decision, walkTo } from '../../tech';
import {
  ATTACK_MAGE_HAND,
  attackedHand,
  attackingHand,
  handAlive,
  handSpecial,
  headAction,
  MAGE_HAND,
  OLM_ACTION_TICKS,
  olmState,
  standsOn,
} from './binding';
import { floorProblem, tileAim } from './meleeHand';

/**
 * The 3:0 mage hand lap with a four-tick staff on Accurate, twelve ticks counted from the hit on Pinky:
 * Olm acts on 0, 4 and 8, reading the tile the player stood on as the tick began, and the hits fall on the
 * same ticks. On 0 the player is out of his middle view on Pinky and the hit pulls them two tiles in; on 4
 * they are out of his melee-side view on Mage Mid, and he snaps to the mage hand because the hit on 0
 * landed; on 8 they are out of his mage-side view on Mage Back. He turns three times and never attacks.
 *
 * When the hit on 0 splashes he turns to the middle on 4 instead, which sees Mage Back. The player runs
 * on to Mage Far, he turns to the mage hand on 8, and the hit from Mage Back comes on 12: a lap of
 * sixteen ticks, one hit slower, still without an attack.
 *
 * `src/encounters/greatOlm/__tests__/soloMethods.test.ts` proves both laps and their one-tick mistakes;
 * `__tests__/threeZeroProof.test.ts` proves them on the lessons' own fights.
 */

export type MageSpot = 'pinky' | 'mageMid' | 'mageBack' | 'mageFar' | 'runUp' | 'side';

/** The spots' names, from the simulator's "Solo Standard" tile packs ("Mage Mid / Turn" shortened). */
const SPOT_NAMES: Readonly<Record<MageSpot, string>> = {
  pinky: 'Pinky',
  mageMid: 'Mage Mid',
  mageBack: 'Mage Back',
  mageFar: 'Mage Far',
  runUp: 'Run-up',
  side: 'Side',
};

const EAST: Readonly<Record<MageSpot, Tile>> = {
  pinky: [37, 38],
  mageMid: [37, 45],
  mageBack: [37, 43],
  mageFar: [37, 50],
  // Not in the packs: the run from here to the hand takes the four ticks to Olm's next action.
  // East only: its mirror, West [35, 53], is off the floor.
  runUp: [30, 35],
  // Not in the packs: Pinky is three ticks' run away, so a click on arrival hits on Olm's next action.
  side: [32, 38],
};

/** The room is point-symmetric between the walls. */
export function mageTile(spot: MageSpot, side: OlmSide = 'east'): Tile {
  const [x, y] = EAST[spot];
  return side === 'east' ? [x, y] : [65 - x, 88 - y];
}

export const magePlaces = (spots: readonly MageSpot[], side: OlmSide = 'east'): Tile[] =>
  spots.map((spot) => mageTile(spot, side));
export const mageLabels = (spots: readonly MageSpot[]): string[] => spots.map((spot) => SPOT_NAMES[spot]);
export const LAP_SPOTS: readonly MageSpot[] = ['pinky', 'mageMid', 'mageBack'];
export const ALL_SPOTS: readonly MageSpot[] = [...LAP_SPOTS, 'mageFar'];

const ATTACK_PROMPT = 'Click the mage hand.';
/** The first hit of a lap is timed by Olm, not by reaching the tile: a fight can open with the player waiting on it. */
export const FROM_PINKY_PROMPT = 'Click the mage hand from Pinky.';
const promptFor = (spot: MageSpot) => `Click ${SPOT_NAMES[spot]}.`;

interface Walk {
  readonly kind: 'walk';
  /** The tick of the lap the click lands on. */
  readonly t: number;
  readonly to: MageSpot;
  /** The tick the player must be on the tile by. */
  readonly by: number;
  /** Where Olm looks when the click has a purpose; null when it has one wherever he looks. */
  readonly facing: OlmHeadDirection | null;
  readonly prompt: string;
  /** The check the click answers, where it is not the tile's own. */
  readonly check?: string;
}
interface Attack {
  readonly kind: 'attack';
  readonly t: number;
  readonly prompt: string;
}
export type MageStep = Walk | Attack;

export const attackAt = (t: number, prompt = ATTACK_PROMPT): Attack => ({ kind: 'attack', t, prompt });
/** A lap's first hit, on its tick 0 or the next lap's 12. */
export const hitFromPinky = (t: number): MageStep => attackAt(t, FROM_PINKY_PROMPT);
export const walk = (
  t: number,
  to: MageSpot,
  by: number,
  facing: OlmHeadDirection | null,
  prompt = `Click ${SPOT_NAMES[to]}.`,
  check?: string,
): Walk => ({ kind: 'walk', t, to, by, facing, prompt, check });

/** A lap whose first hit lands, each click the tick after the hit or the arrival before it. */
export const LAP: readonly MageStep[] = [
  hitFromPinky(0),
  walk(1, 'mageMid', 3, 'RIGHT'),
  attackAt(4),
  walk(5, 'mageBack', 7, 'LEFT'),
  attackAt(7),
  walk(9, 'pinky', 11, 'MIDDLE'),
];
/** A lap whose first hit splashes. */
export const SPLASH_LAP: readonly MageStep[] = [
  hitFromPinky(0),
  walk(1, 'mageMid', 3, 'RIGHT'),
  attackAt(4),
  walk(5, 'mageFar', 7, 'MIDDLE'),
  walk(8, 'mageBack', 11, 'MIDDLE', 'Click Mage Back from Mage Far.'),
  attackAt(12),
  walk(13, 'pinky', 15, 'MIDDLE'),
];
const LAP_TICKS = 12;

/** The tick of the head's first action in a fight with both hands up: the first lap's 0. */
export const FIRST_TURN_TICK = 8;
/** The absolute tick of lap tick `t` of the first lap. */
export const lapTick = (t: number): number => FIRST_TURN_TICK + t;
/** Sections open on the tick before the hit on Pinky, when its click is due. */
export const LAP_OPENS = -1;

export const mageSteps = (from: number, to: number): MageStep[] => LAP.filter((step) => step.t >= from && step.t <= to);

export const inputOf = (step: MageStep, side: OlmSide) =>
  step.kind === 'attack' ? ATTACK_MAGE_HAND : walkTo(mageTile(step.to, side));

/** The lap's clicks through lap tick `t` of the first lap, for a quiet start. */
export const lapThrough = (t: number, side: OlmSide = 'east'): TickInput[] =>
  mageSteps(0, t).map((step) => beforeTick(lapTick(step.t), inputOf(step, side)));

/** Laps from the fight's first, played `count` times. */
export const lapsFrom = (count: number, side: OlmSide = 'east'): TickInput[] =>
  Array.from({ length: count }, (_, lap) =>
    LAP.map((step) => beforeTick(lapTick(step.t) + LAP_TICKS * lap, inputOf(step, side))),
  ).flat();

export function mageExample(route: readonly MageStep[], startsOn: number, side: OlmSide = 'east'): OffsetInput[] {
  return route.map((step) => decision(step.prompt, beforeOffset(step.t - startsOn, inputOf(step, side))));
}

export const mageHandUp = (sample: Sample) => handAlive(sample, MAGE_HAND);
export const hitMageHand = (sample: Sample) => attackedHand(sample, MAGE_HAND) !== null;
export const facing = (sample: Sample) => olmState(sample)?.headDirection ?? null;
export const offsetOf = (sample: Sample, side: OlmSide) => lateralOffset(side, sample.state.playerPosition[1]);

/** Olm acts on the next tick. */
const actsNext = (sample: Sample) =>
  sample.tick >= FIRST_TURN_TICK - 1 && (sample.tick + 1 - FIRST_TURN_TICK) % OLM_ACTION_TICKS === 0;

/**
 * The tick before a lap's first hit: Olm looks to the middle, acts next, and the player is on the way to Pinky.
 * Someone still on Mage Back is not: he looks to the middle there too after an ignored splash.
 */
export function lapOpens(side: OlmSide = 'east'): Opportunity {
  return {
    name: 'the next lap',
    within: 2 * LAP_TICKS + 1,
    matches: (sample) =>
      mageHandUp(sample) && actsNext(sample) && facing(sample) === 'MIDDLE' && offsetOf(sample, side) > 2,
  };
}

/** The tick before the hit from Mage Mid: Olm still looks at the melee hand, and the player is out of that view. */
export const onMageMid: Opportunity = {
  name: 'the hit from Mage Mid',
  within: LAP_TICKS + 1,
  matches: (sample) =>
    mageHandUp(sample) && actsNext(sample) && facing(sample) === 'RIGHT' && offsetOf(sample, 'east') < 0,
};

export const MAGE_CHECKS = {
  pinkyHit: 'hit from Pinky',
  midHit: 'hit from Mage Mid',
  backHit: 'hit from Mage Back',
} as const;

const turned = (sample: Sample) => headAction(sample) === 'turn' && !handSpecial(sample);
const seen = (sample: Sample) => ({
  passed: false as const,
  reason: `You were still in Olm's view, so he ${
    handSpecial(sample) ? 'used a special' : headAction(sample) === 'attack' ? 'attacked' : 'did not turn'
  }.`,
});

function judgeHit(sample: Sample) {
  if (hitMageHand(sample)) return { passed: true as const };
  if (sample.state.playerNextAttackTick > sample.tick + 1) {
    return {
      passed: false as const,
      reason: 'You hit the hand off the beat, so your staff was not ready.',
      untipped: true as const,
    };
  }
  return { passed: false as const, reason: 'You did not hit the mage hand on the tick Olm acted.' };
}

/** The hit on lap tick `t`, the tick Olm acts. */
export function mageHit(t: number, startsOn: number, name: string, practicedIn?: string): Outcome {
  return {
    name,
    ...(practicedIn === undefined ? {} : { practicedIn }),
    observe: (sample, { offset }) => (offset === t - startsOn ? judgeHit(sample) : null),
  };
}

/** Olm turning his head on lap tick `t`, for a player on `spot` in time. */
export function turnFrom(spot: MageSpot, t: number, startsOn: number, practicedIn?: string): Outcome {
  return {
    name: SPOT_NAMES[spot],
    ...(practicedIn === undefined ? {} : { practicedIn }),
    observe: (sample, { offset }) => {
      if (offset !== t - startsOn) return null;
      return turned(sample) ? { passed: true } : seen(sample);
    },
  };
}

/** On 8 Olm has turned to the mage hand only in a lap whose first hit splashed: its last hit is on 12. */
const splashLap = (sample: Sample) => turned(sample) && facing(sample) === 'LEFT';

/** A whole lap, whichever way its first hit goes, on a section that opens on lap tick `opens`. */
export function lapGoal(
  side: OlmSide = 'east',
  practice: { mid?: string; back?: string; far?: string } = {},
  opens = LAP_OPENS,
  firstHit: string = MAGE_CHECKS.pinkyHit,
): Goal {
  const lapAt = (offset: number) => offset + opens;
  const practicedIn = (id: string | undefined) => (id === undefined ? {} : { practicedIn: id });
  const far: Outcome = {
    name: SPOT_NAMES.mageFar,
    ...practicedIn(practice.far),
    observe: (sample, { offset }) => {
      if (lapAt(offset) !== 8) return null;
      return !turned(sample) && facing(sample) === 'MIDDLE'
        ? {
            passed: false,
            reason: 'Your first hit splashed, so Olm looked to the middle. You had to be on Mage Far.',
          }
        : { passed: true };
    },
  };
  const back: Outcome = {
    name: SPOT_NAMES.mageBack,
    ...practicedIn(practice.back),
    observe: (sample, { offset }) => {
      const t = lapAt(offset);
      if (t === 8) {
        if (splashLap(sample) || (!turned(sample) && facing(sample) === 'MIDDLE')) return null;
        return turned(sample) ? { passed: true } : seen(sample);
      }
      return t !== 12 ? null : turned(sample) ? { passed: true } : seen(sample);
    },
  };
  const backHit: Outcome = {
    name: MAGE_CHECKS.backHit,
    ...practicedIn(practice.back),
    observe: (sample, { offset }) => {
      const t = lapAt(offset);
      return (t === 8 && !splashLap(sample)) || t === 12 ? judgeHit(sample) : null;
    },
  };
  const pinky: Outcome = {
    name: SPOT_NAMES.pinky,
    observe: (sample, { offset }) => {
      const t = lapAt(offset);
      if (!((t === 11 && facing(sample) !== 'LEFT') || t === 15)) return null;
      const [x, y] = sample.state.playerPosition;
      return offsetOf(sample, side) > 0 && !isInOlmFov('MIDDLE', side, [x, y])
        ? { passed: true }
        : { passed: false, reason: 'You were not back on Pinky for the next lap.' };
    },
  };
  return {
    expect: [
      mageHit(0, opens, firstHit),
      turnFrom('mageMid', 4, opens, practice.mid),
      mageHit(4, opens, MAGE_CHECKS.midHit, practice.mid),
      far,
      back,
      backHit,
      pinky,
    ],
    avoid: [],
    checkpoints: [],
    within: 15 - opens,
    timeout: 'The lap did not finish.',
  };
}

function facingProblem(step: Walk, sample: Sample): string | null {
  if (step.facing === null || facing(sample) === step.facing) return null;
  if (step.facing === 'RIGHT') return 'Olm is not looking at the melee hand, so Mage Mid does nothing now.';
  if (step.facing === 'LEFT') {
    return facing(sample) === 'MIDDLE'
      ? 'Your hit splashed, so Olm looks to the middle and sees Mage Back.'
      : 'Olm is not looking at the mage hand, so Mage Back does nothing now.';
  }
  return `Olm is not looking to the middle, so ${SPOT_NAMES[step.to]} does nothing now.`;
}

/** Guided's say on `route`, on a section that opens on lap tick `startsOn`. */
export function mageGuidance(route: readonly MageStep[], startsOn: number, side: OlmSide = 'east'): Guidance {
  const walks = route.filter((step): step is Walk => step.kind === 'walk');
  return {
    applies: ({ input, resolved, sample }) => {
      if (!mageHandUp(sample)) return { kind: 'not-applicable', reason: 'The mage hand is down.' };
      if (input.decision === FROM_PINKY_PROMPT) {
        const [x, y] = sample.state.playerPosition;
        if (offsetOf(sample, side) <= 0 || isInOlmFov('MIDDLE', side, [x, y])) {
          return { kind: 'not-applicable', reason: "You are not on Pinky, so you are still in Olm's view." };
        }
      }
      if (resolved.kind === 'action' && resolved.action.type === 'attackTarget' && attackingHand(sample, MAGE_HAND)) {
        return { kind: 'satisfied', reason: 'You are already attacking the mage hand.' };
      }
      return undefined;
    },
    groundClickAim: ({ offset, sample }) => {
      const due = walks.filter((each) => each.t - startsOn === offset);
      // A lap that can splash has two steps on the same tick: the one Olm's head asks for.
      const step = due.find((each) => each.facing === facing(sample)) ?? due[0];
      if (step === undefined) return undefined;
      const problem = facingProblem(step, sample) ?? floorProblem(sample, false, mageTile(step.to, side));
      if (problem !== null) return { kind: 'not-applicable', reason: problem };
      return tileAim(sample, {
        tile: mageTile(step.to, side),
        name: SPOT_NAMES[step.to],
        by: sample.tick + 1 + (step.by - step.t),
        check: step.check ?? SPOT_NAMES[step.to],
        instruction: step.prompt,
        // The tips are about the hit just made.
        untipped: !hitMageHand(sample),
      });
    },
  };
}

/** Where Olm looks on lap tick `t` of a lap whose first hit lands, `before` its first tick. */
const lapFacing = (t: number, before: OlmHeadDirection): OlmHeadDirection =>
  t < 0 ? before : t < 4 ? 'RIGHT' : t < 8 ? 'LEFT' : 'MIDDLE';

/** The ghost goes on as a reference while Olm looks another way than in a clean lap. */
export function lapComparability(startsOn: number, before: OlmHeadDirection = 'MIDDLE'): Comparability {
  return {
    diverged: () => null,
    matchAt: ({ sample, position }) => {
      if (!mageHandUp(sample)) return { kind: 'hidden', reason: 'The mage hand is down.' };
      if (position === null || facing(sample) === lapFacing(position.offset + startsOn, before))
        return { kind: 'aligned' };
      return { kind: 'reference', reason: 'Olm is looking another way in your fight.' };
    },
  };
}

export function mageArrivalTip(side: OlmSide = 'east'): Tip {
  return {
    text: 'Reach the tile, then click the mage hand right away.',
    checks: [MAGE_CHECKS.midHit, MAGE_CHECKS.backHit],
    decisions: [ATTACK_PROMPT],
    follow: (sample) =>
      mageHandUp(sample) &&
      !attackingHand(sample, MAGE_HAND) &&
      (['mageMid', 'mageBack'] as const).some((spot) => standsOn(sample, mageTile(spot, side)))
        ? [ATTACK_MAGE_HAND]
        : [],
  };
}

function headTip(text: string, spot: MageSpot, side: OlmSide, when: (sample: Sample) => boolean): Tip {
  return {
    text,
    checks: [SPOT_NAMES[spot]],
    decisions: [promptFor(spot)],
    follow: (sample) => (hitMageHand(sample) && when(sample) ? [walkTo(mageTile(spot, side))] : []),
  };
}
export const mageMidTip = (side: OlmSide = 'east'): Tip =>
  headTip('Olm looks at the melee hand: click Mage Mid.', 'mageMid', side, (sample) => facing(sample) === 'RIGHT');
export const mageBackTip = (side: OlmSide = 'east'): Tip =>
  headTip('Olm looks at the mage hand: click Mage Back.', 'mageBack', side, (sample) => facing(sample) === 'LEFT');
export const pinkyTip = (side: OlmSide = 'east'): Tip =>
  headTip(
    'Olm looks to the middle: click Pinky.',
    'pinky',
    side,
    (sample) => facing(sample) === 'MIDDLE' && offsetOf(sample, side) > 0,
  );
export const mageFarTip = (side: OlmSide = 'east'): Tip =>
  headTip(
    'A splash turns Olm to the middle: click Mage Far.',
    'mageFar',
    side,
    (sample) => facing(sample) === 'MIDDLE' && offsetOf(sample, side) < 0,
  );

export const LAP_EVIDENCE = [
  'docs/encounters/great-olm-facts-spec.md#4-tick-cycle--head-turning',
  'src/encounters/greatOlm/__tests__/soloMethods.test.ts',
  'src/data/tilePackPresets.ts',
  'src/data/playerPresets.ts',
  'src/training/content/great-olm/__tests__/threeZeroProof.test.ts',
] as const;
