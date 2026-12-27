import type { OlmHeadDirection, OlmSide } from '../../../encounters/greatOlm/constants';
import type { Comparability, Goal, Guidance, Outcome, Sample, Situation, TickInput, Tip } from '../../model';
import {
  attackedHand,
  cycleTick,
  FIRST_ACTION_TICK,
  handAlive,
  headAction,
  OLM_ACTION_TICKS,
  olmSituation,
  olmState,
} from './binding';
import { FIRST_HIT_PROMPT, STOP_PROMPT } from './meleeEntry';
import {
  attackAt,
  HIT_CHECKS,
  intoRhythm,
  midSkipped,
  routeGuidance,
  SKIP_MID,
  SKIP_RIGHT,
  type Step,
  steps,
  tickOf,
  tileOf,
  toRightSide,
  toThumb,
} from './meleeHand';

/**
 * Back into the 4:1 from any moment of a round that went wrong: go to Right Side, which turns Olm to the melee hand
 * and keeps the learner in his view, until the hand's special; then in from Thumb as in `melee-entry.tech.ts`.
 * `__tests__/meleeRecoverProof.test.ts` plays it from every tick of a round, after each kind of slip, on both walls.
 */

/** The round that slips. Its special and the next are a Crystal Burst and Lightning: neither moves the learner away. */
export const SLIP_ROUND = 3;

/**
 * Rounds with the click on cycle tick `at` of the slipping round `by` ticks late, and every click after it
 * (early when negative: then only that click), through absolute tick `through`.
 */
export function slippedRounds(at: number, by: number, through: number, side: OlmSide = 'east'): TickInput[] {
  const slip = tickOf(at, SLIP_ROUND);
  return intoRhythm(through + Math.max(-by, 0), side)
    .map((input) =>
      (by < 0 ? input.beforeTick === slip : input.beforeTick >= slip)
        ? { ...input, beforeTick: input.beforeTick + by }
        : input,
    )
    .filter((input) => input.beforeTick <= through)
    .sort((a, b) => a.beforeTick - b.beforeTick);
}

/** One moment the learner takes over. */
export interface LostRound {
  readonly name: string;
  readonly seed: number;
  /** The slip: see {@link slippedRounds}. */
  readonly at: number;
  readonly by: number;
  /** The last tick played for the learner, on the slipping round's clock (past 16 it runs into the next). */
  readonly through: number;
  /** Ticks from `through` to the first special with the learner on Right Side, when they go there at once. */
  readonly cue: number;
  /** Where they stand: the ticks to Right Side, or on it already, hitting or not. */
  readonly stands: number | 'hitting' | 'idle';
}

export const lostRound = (moment: Omit<LostRound, 'name' | 'cue' | 'stands'>, side: OlmSide = 'east'): Situation => {
  const throughTick = tickOf(moment.through, SLIP_ROUND);
  return olmSituation({
    side,
    longFight: true,
    start: tileOf('rightSide', side),
    encounterSeed: moment.seed,
    combatSeed: moment.seed,
    prefix: slippedRounds(moment.at, moment.by, throughTick, side),
    throughTick,
  });
};

/** The section opens on the first sample after `through`: its tick counted from the special that is the cue. */
export const roundOpensOn = (moment: LostRound) => 1 - moment.cue;

const TO_RIGHT_SIDE_PROMPT = 'The round went wrong: click Right Side.';
export const KEEP_HITTING_PROMPT = 'Hit from Right Side until the special.';

/** In from Right Side, counted from the special. */
export const IN_ON_THE_SPECIAL: readonly Step[] = [
  { ...toThumb(1, 3, STOP_PROMPT), check: HIT_CHECKS.first },
  attackAt(5, FIRST_HIT_PROMPT),
  ...steps(10, 14),
];

export function recoverRound(moment: LostRound): readonly Step[] {
  const first = roundOpensOn(moment) + 1;
  const walks = typeof moment.stands === 'number' ? moment.stands : 0;
  const back: Step[] = [];
  if (walks > 0) {
    back.push({
      ...toRightSide(first, first + walks),
      check: HIT_CHECKS.first,
      needs: undefined,
      prompt: TO_RIGHT_SIDE_PROMPT,
    });
  }
  if (moment.stands !== 'hitting' && first + walks < 0) back.push(attackAt(first + walks, KEEP_HITTING_PROMPT));
  return [...back, ...IN_ON_THE_SPECIAL];
}

/** The round's tips are for a learner whose last hit came the tick after he acted; until then the way back is Right Side. */
export const onceInRound = (tip: Tip): Tip => ({
  ...tip,
  follow: (sample) =>
    (sample.state.playerNextAttackTick - FIRST_ACTION_TICK - 1) % OLM_ACTION_TICKS === 0 ? tip.follow(sample) : [],
});

interface Window {
  /** Nothing counts up to this offset. */
  readonly after: number;
  readonly within: number;
}
/** Room for missing the first special and taking the next. */
const FROM_THE_START: Window = { after: 0, within: 52 };

/** Something that happens on cycle tick `t` of any round, so every way back in counts. */
function once(
  { after, within }: Window,
  name: string,
  reason: string,
  practicedIn: string,
  t: number,
  done: (sample: Sample) => boolean,
): Outcome {
  return {
    name,
    practicedIn,
    observe: (sample, { offset }) => {
      if (offset > after && cycleTick(sample) === t && done(sample)) return { passed: true };
      return offset < within ? null : { passed: false, reason };
    },
  };
}
const turnedTo = (sample: Sample, way: OlmHeadDirection) =>
  headAction(sample) === 'turn' && olmState(sample)?.headDirection === way;

/** In the round again: the hit after his attack, then both skips with the hit between them. A wrong try costs time only. */
export const recoverRoundGoal = (window: Window = FROM_THE_START): Goal => ({
  expect: [
    once(
      window,
      HIT_CHECKS.first,
      'None of your hits came right after his attack that follows the special.',
      'olm-melee-entry',
      5,
      (sample) => attackedHand(sample) !== null,
    ),
    once(
      window,
      SKIP_MID,
      'Olm never turned to the middle, so you did not make Mid Skip in time.',
      'olm-melee-mid-skip',
      12,
      midSkipped,
    ),
    once(
      window,
      HIT_CHECKS.mid,
      'You did not hit the hand right after Olm turned to the middle.',
      'olm-melee-mid-skip',
      13,
      (sample) => attackedHand(sample) !== null && olmState(sample)?.headDirection === 'MIDDLE',
    ),
    once(
      window,
      SKIP_RIGHT,
      'You were not on Right Side in time to skip the special.',
      'olm-melee-right-side',
      16,
      (sample) => turnedTo(sample, 'RIGHT'),
    ),
  ],
  avoid: [],
  checkpoints: [],
  within: window.within,
  timeout: 'You did not get back into the 4:1.',
});

/** The world's own route: each moment has its clicks on other ticks. */
export function recoverRoundGuidance(moments: readonly LostRound[], side: OlmSide = 'east'): Guidance {
  const all = moments.map((moment) => routeGuidance(recoverRound(moment), roundOpensOn(moment), side));
  return {
    startsOver: true,
    applies: (beat) => all[beat.variation?.index ?? 0].applies?.(beat),
    groundClickAim: (tell) => all[tell.variation?.index ?? 0].groundClickAim?.(tell),
  };
}

/** The ghost goes on as a reference once Olm looks another way than in the example's round. */
export function recoverRoundComparability(moments: readonly LostRound[]): Comparability {
  return {
    diverged: () => null,
    matchAt: ({ sample, position, variation }) => {
      if (!handAlive(sample)) return { kind: 'hidden', reason: 'The melee hand is down.' };
      const t = position === null ? 0 : position.offset + roundOpensOn(moments[variation?.index ?? 0]);
      if (t < 4 || olmState(sample)?.headDirection === (t >= 12 && t < 16 ? 'MIDDLE' : 'RIGHT'))
        return { kind: 'aligned' };
      return { kind: 'reference', reason: 'Olm is looking another way in your fight.' };
    },
  };
}
