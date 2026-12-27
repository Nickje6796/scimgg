import type { Guidance, Sample, Tip } from '../../model';
import { tech } from '../../tech';
import { ATTACK_MAGE_HAND, attackingHand, headAction, MAGE_HAND, standsOn } from './binding';
import { AFTER_FIRST_HIT, FIRST_HIT, OLM_ACTS, olmMoves, SIDE_ROUTE, sideTips, waitingOn } from './mageEntry';
import {
  attackAt,
  LAP_EVIDENCE,
  LAP_SPOTS,
  lapComparability,
  lapGoal,
  mageArrivalTip,
  mageBackTip,
  mageExample,
  mageGuidance,
  mageHandUp,
  mageLabels,
  mageMidTip,
  magePlaces,
  mageTile,
  pinkyTip,
} from './mageHand';

/**
 * The two starts without counting on the east wall (`mageEntry.ts`). From Run-up one click on the hand does
 * it: the run into range takes the four ticks to Olm's next action. From Side it is a click on Pinky, then one
 * on the hand on arrival. The worlds differ by the tile the learner waits on and by when they take over. None has
 * Run-up on the attack before the hand's special: that run is in the middle's view on the special, before it has hit
 * anything, so Olm looks there and attacks once at Mage Mid (`__tests__/threeZeroProof.test.ts`).
 */
const RUN_UP_PROMPT = 'Olm moves: click the mage hand from Run-up.';
const RUN_UP_ROUTE = [attackAt(OLM_ACTS + 1, RUN_UP_PROMPT), ...AFTER_FIRST_HIT];
const SPOTS = ['runUp', 'side', ...LAP_SPOTS] as const;

const onRunUp = (sample: Sample) => standsOn(sample, mageTile('runUp'));

const runUpTip: Tip = {
  text: 'Wait on Run-up. Click the mage hand as soon as Olm moves.',
  checks: [FIRST_HIT],
  decisions: [RUN_UP_PROMPT],
  follow: (sample) =>
    mageHandUp(sample) && !attackingHand(sample, MAGE_HAND) && onRunUp(sample) && headAction(sample) !== null
      ? [ATTACK_MAGE_HAND]
      : [],
};

const lapGuidance = mageGuidance(SIDE_ROUTE, OLM_ACTS);
const guidance: Guidance = {
  ...lapGuidance,
  applies: (beat) =>
    beat.input.decision === RUN_UP_PROMPT && !onRunUp(beat.sample)
      ? { kind: 'not-applicable', reason: 'You are not on Run-up, so the run takes another number of ticks.' }
      : lapGuidance.applies?.(beat),
  startsOver: true,
};

const fromSide = { start: mageExample(SIDE_ROUTE, OLM_ACTS) };
export const FROM_RUN_UP = 'From Run-up, he turns to you';
export const FROM_SIDE = 'From Side, he turns to you';

export default tech({
  id: 'olm-mage-entry',
  title: 'Get into the 3:0 without counting',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Starting the 3:0',
  about: 'Wait away from the mage hand and go as soon as Olm moves. The run gets the timing right.',
  buildsOn: 'olm-mage-lap',
  evidence: [...LAP_EVIDENCE],
  situation: waitingOn('runUp', 1, 5),
  places: magePlaces(SPOTS),
  placeLabels: mageLabels(SPOTS),
  tips: [runUpTip, ...sideTips(), mageArrivalTip(), mageMidTip(), mageBackTip(), pinkyTip()],
  comparability: lapComparability(OLM_ACTS, 'RIGHT'),
  guidance,
  variations: [
    { name: FROM_RUN_UP },
    { name: FROM_SIDE, situation: waitingOn('side', 1, 5), example: fromSide },
    { name: 'From Run-up, he attacks', situation: waitingOn('runUp', 2, 10) },
    { name: 'From Side, he attacks', situation: waitingOn('side', 3, 9), example: fromSide },
    { name: 'From Side, he attacks again', situation: waitingOn('side', 3, 13), example: fromSide },
  ],
  sections: [
    {
      id: 'start',
      name: 'Start',
      start: olmMoves(),
      example: mageExample(RUN_UP_ROUTE, OLM_ACTS),
      summary:
        'Leave the hand alone until Olm turns or attacks. From Run-up, click the mage hand once. From Side, click Pinky, then the hand as you arrive.',
      goal: lapGoal('east', { mid: 'olm-mage-mid', back: 'olm-mage-back' }, OLM_ACTS, FIRST_HIT),
    },
  ],
});
