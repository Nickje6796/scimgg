import type { OlmSide } from '../../../encounters/greatOlm/constants';
import type { Comparability, Goal, Guidance, Hazard, Sample, Situation, TickInput, Tip } from '../../model';
import { beforeTick } from '../../tech';
import { OLM_ACTION_TICKS, olmSituation, turnedFromMageHand } from './binding';
import { AFTER_FIRST_HIT, FIRST_HIT, OLM_ACTS, TO_PINKY_PROMPT } from './mageEntry';
import {
  facing,
  hitFromPinky,
  hitMageHand,
  inputOf,
  LAP,
  lapTick,
  MAGE_CHECKS,
  type MageStep,
  mageGuidance,
  mageHandUp,
  mageTile,
  SPLASH_LAP,
  walk,
} from './mageHand';

/**
 * Back into the 3:0 from any moment of a lap that went wrong: leave the hand, run to Side, and go in from there on
 * Olm's next move as in `mageEntry.ts`. It needs no reading of what went wrong, and no counting.
 * `__tests__/recoverProof.test.ts` plays it from every tick of a lap, after each kind of slip, on both walls.
 */

const LAP_TICKS = 12;

/** Two laps with every click from the `from`th on `by` ticks late (early when negative: then only that click). */
export function slippedLaps(from: number, by: number, side: OlmSide = 'east'): TickInput[] {
  const late = (index: number) => (by < 0 ? index === from : index >= from);
  return [0, 1]
    .flatMap((lap) =>
      LAP.map((step, at) => {
        const index = lap * LAP.length + at;
        return beforeTick(lapTick(step.t) + lap * LAP_TICKS + (late(index) ? by : 0), inputOf(step, side));
      }),
    )
    .sort((a, b) => a.beforeTick - b.beforeTick);
}

/** One moment the learner takes over. */
export interface LostMoment {
  readonly name: string;
  readonly seed: number;
  /** The slip: see {@link slippedLaps}. */
  readonly from: number;
  readonly by: number;
  /** The last tick played for the learner. */
  readonly through: number;
  /** Ticks from `through` to Olm's first move with the learner on Side, when they click Side at once. */
  readonly cue: number;
  /** The first hit back splashes in the example. */
  readonly splash?: true;
}

export const lostSituation = (moment: LostMoment, side: OlmSide = 'east'): Situation =>
  olmSituation({
    gear: 'magic',
    side,
    start: mageTile('pinky', side),
    encounterSeed: moment.seed,
    combatSeed: moment.seed,
    prefix: slippedLaps(moment.from, moment.by, side).filter((each) => each.beforeTick <= moment.through),
    throughTick: moment.through,
  });

/** The section opens on the first sample after `through`: its tick on the clock of the lap that follows. */
export const opensOn = (moment: LostMoment) => OLM_ACTS + 1 - moment.cue;

const TO_SIDE_PROMPT = 'The lap went wrong: click Side.';

export const recoverRoute = (moment: LostMoment): readonly MageStep[] => [
  walk(opensOn(moment) + 1, 'side', OLM_ACTS, null, TO_SIDE_PROMPT, FIRST_HIT),
  walk(OLM_ACTS + 1, 'pinky', -1, null, TO_PINKY_PROMPT, FIRST_HIT),
  hitFromPinky(0),
  ...(moment.splash
    ? SPLASH_LAP.filter((step) => step.t > 0 && step.t <= 12)
    : AFTER_FIRST_HIT.filter((step) => step.t < 8)
  ).map((step) => (step.kind === 'walk' ? { ...step, check: MAGE_CHECKS.backHit } : step)),
];

/** He acts on every fourth tick from the fight's first turn, whatever anyone does. */
const onHisTick = (sample: Sample) => (sample.tick - lapTick(0)) % OLM_ACTION_TICKS === 0;
const hitOffBeat = (sample: Sample) => hitMageHand(sample) && !onHisTick(sample);

/** The lap's tips are for a learner whose last hit was on his tick; until then the way back is Side. */
export const onceBack = (tip: Tip): Tip => ({
  ...tip,
  follow: (sample) =>
    (sample.state.playerNextAttackTick - lapTick(0)) % OLM_ACTION_TICKS === 0 ? tip.follow(sample) : [],
});

const offBeat: Hazard = {
  name: 'hit off the beat',
  observe: (sample, { offset }) =>
    offset > 0 && hitOffBeat(sample) ? 'You hit the mage hand between his moves.' : null,
  reminder: { advice: 'Off the beat. Click Side and wait for Olm to move.' },
};

/** Long enough to miss the first way back in and take the next. */
const WITHIN = 40;

/**
 * In the cycle again: any hit on his tick, then the one that ends a lap, from Mage Back as he turns away from the
 * mage hand. He only looks there after a lap's earlier hits, so any way back in counts and a wrong try costs time only.
 */
export const recoverGoal = (): Goal => ({
  expect: [
    {
      name: FIRST_HIT,
      practicedIn: 'olm-mage-entry',
      observe: (sample, { offset }) => {
        if (offset > 0 && hitMageHand(sample) && onHisTick(sample)) return { passed: true };
        return offset < WITHIN ? null : { passed: false, reason: 'None of your hits came on the tick Olm acted.' };
      },
    },
    {
      name: MAGE_CHECKS.backHit,
      practicedIn: 'olm-mage-lap',
      observe: (sample, { offset }) => {
        if (offset > 0 && hitMageHand(sample) && turnedFromMageHand(sample)) return { passed: true };
        return offset < WITHIN
          ? null
          : {
              passed: false,
              reason: 'You did not finish a lap: hit from Mage Mid, then from Mage Back.',
              untipped: true,
            };
      },
    },
  ],
  avoid: [offBeat],
  checkpoints: [],
  within: WITHIN,
  timeout: 'You did not get back into the 3:0.',
  measures: [{ name: 'Hits off the beat', observe: (sample) => (hitOffBeat(sample) ? 1 : 0) }],
});

/** The world's own route: each moment has its clicks on other ticks. */
export function recoverGuidance(moments: readonly LostMoment[], side: OlmSide = 'east'): Guidance {
  const all = moments.map((moment) => mageGuidance(recoverRoute(moment), opensOn(moment), side));
  return {
    startsOver: true,
    applies: (beat) => all[beat.variation?.index ?? 0].applies?.(beat),
    groundClickAim: (tell) => all[tell.variation?.index ?? 0].groundClickAim?.(tell),
  };
}

const CLEAN = ['RIGHT', 'LEFT', 'MIDDLE'] as const;
const SPLASHED = ['RIGHT', 'MIDDLE', 'LEFT', 'MIDDLE'] as const;

/** The ghost goes on as a reference once Olm looks another way than in the example's lap. */
export function recoverComparability(moments: readonly LostMoment[]): Comparability {
  return {
    diverged: () => null,
    matchAt: ({ sample, position, variation }) => {
      if (!mageHandUp(sample)) return { kind: 'hidden', reason: 'The mage hand is down.' };
      const moment = moments[variation?.index ?? 0];
      const t = position === null ? -1 : position.offset + opensOn(moment);
      if (t < 0) return { kind: 'aligned' };
      const looks = moment.splash ? SPLASHED : CLEAN;
      if (facing(sample) === looks[Math.min(Math.floor(t / OLM_ACTION_TICKS), looks.length - 1)]) {
        return { kind: 'aligned' };
      }
      return { kind: 'reference', reason: 'Olm is looking another way in your fight.' };
    },
  };
}
