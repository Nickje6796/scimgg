import type { Outcome, Tip } from '../../model';
import { tech, walkTo } from '../../tech';
import { acidCast, acidDrips, acidHits, attackedHand, cycleTick, olmSituation } from './binding';
import {
  ACID_STEP,
  attackAt,
  backOnThumb,
  clickOnArrivalTip,
  HIT_CHECKS,
  hitOn,
  intoRhythm,
  labelsOf,
  midSkipTip,
  placesOf,
  ROUND_COMPARABILITY,
  ROUND_EVIDENCE,
  rightSideTip,
  routeExample,
  routeGuidance,
  type Spot,
  type Step,
  skipMid,
  skipRight,
  steps,
  tickOf,
  tileOf,
  toAcidStep,
} from './meleeHand';

/**
 * An Acid Drip in the 4:1. A pool hurts whoever starts a tick on it once it has been there a tick, so standing on
 * Thumb between two hits is hurt on every one of them. Two ticks out to Acid Step and two back meet no pool twice,
 * and the second hit still falls on 9. In the 4:1 Olm attacks on cycle tick 4 only, so a drip always starts there and
 * runs through the next round's 8: the step is the same in both rounds. `__tests__/acidProof.test.ts` plays it.
 */
const STARTS_ON = 4;
const NEXT = 16;
/** The hit, out, back, and on with the round. */
const thumb = (from: number): readonly Step[] => [toAcidStep(from + 6, from + 7), attackAt(from + 8)];
const ROUTE: readonly Step[] = [
  attackAt(5),
  ...thumb(0),
  ...steps(10, 18),
  attackAt(20),
  ...thumb(NEXT),
  ...steps(10, 10).map((step) => ({ ...step, t: step.t + NEXT, ...('by' in step ? { by: step.by + NEXT } : {}) })),
];
const SPOTS: readonly Spot[] = ['midSkip', 'thumb', 'rightSide', 'acidStep'];
const THROUGH = tickOf(3, 3);

/** No acid on the two ticks after the first hit, however the learner kept off it. */
const stepped = (from: number, name: string): Outcome => ({
  name,
  observe: (sample, { offset }) => {
    if (offset !== from + 8 - STARTS_ON) return null;
    return acidHits(sample, 2).length === 0
      ? { passed: true }
      : { passed: false, reason: 'You stood in your own acid between the two hits from Thumb.' };
  },
});

const acidStepTip: Tip = {
  text: 'Acid drips off you: after your first hit from Thumb, click Acid Step.',
  checks: [ACID_STEP, 'Acid Step, next round'],
  decisions: ['Click Acid Step.'],
  follow: (sample) =>
    acidDrips(sample) && cycleTick(sample) === 5 && attackedHand(sample) !== null ? [walkTo(tileOf('acidStep'))] : [],
};

export default tech({
  id: 'olm-acid',
  title: 'Keep the 4:1 through the acid',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Acid',
  about: 'Acid drips off you for 20 ticks. Step out between your hits from Thumb, and lose no hit.',
  buildsOn: 'olm-melee-hand',
  evidence: [
    ...ROUND_EVIDENCE,
    'docs/encounters/great-olm-facts-spec.md#combat-specials--phases',
    'docs/encounters/great-olm-policy.md',
    'src/training/content/great-olm/__tests__/acidProof.test.ts',
  ],
  situation: olmSituation({
    start: tileOf('rightSide'),
    encounterSeed: 1,
    combatSeed: 1,
    prefix: intoRhythm(THROUGH),
    throughTick: THROUGH,
  }),
  places: placesOf(SPOTS),
  placeLabels: labelsOf(SPOTS),
  tips: [acidStepTip, clickOnArrivalTip('east', SPOTS), midSkipTip(), rightSideTip()],
  comparability: ROUND_COMPARABILITY,
  guidance: routeGuidance(ROUTE, STARTS_ON),
  sections: [
    {
      id: 'acid',
      name: 'Acid',
      start: {
        name: 'the acid',
        within: 3,
        matches: (sample) => cycleTick(sample) === STARTS_ON && acidCast(sample),
      },
      example: routeExample(ROUTE, STARTS_ON),
      summary:
        'Hit from Thumb, click Acid Step, and click the hand again two ticks later. Play the round as usual, and do the same the next time you are on Thumb.',
      goal: {
        expect: [
          hitOn(5, STARTS_ON, HIT_CHECKS.first),
          stepped(0, ACID_STEP),
          hitOn(9, STARTS_ON, HIT_CHECKS.second),
          skipMid(12, STARTS_ON),
          hitOn(13, STARTS_ON, HIT_CHECKS.mid),
          skipRight(16, STARTS_ON),
          hitOn(17, STARTS_ON, HIT_CHECKS.right),
          backOnThumb(19, STARTS_ON),
          hitOn(21, STARTS_ON, 'first hit, next round'),
          stepped(NEXT, 'Acid Step, next round'),
          hitOn(25, STARTS_ON, 'second hit, next round'),
          skipMid(28, STARTS_ON),
        ].map((outcome, index, all) =>
          index === all.length - 1 ? { ...outcome, name: 'Mid Skip, next round' } : outcome,
        ),
        avoid: [],
        checkpoints: [],
        within: 24,
        timeout: 'You did not get through the acid.',
      },
    },
  ],
});
