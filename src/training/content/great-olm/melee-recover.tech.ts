import { tech } from '../../tech';
import { handAlive } from './binding';
import { firstHitTip, stopTip } from './meleeEntry';
import {
  clickOnArrivalTip,
  HIT_CHECKS,
  labelsOf,
  midSkipTip,
  placesOf,
  ROUND_EVIDENCE,
  ROUND_SPOTS,
  rightSideTip,
  routeExample,
} from './meleeHand';
import {
  type LostRound,
  lostRound,
  onceInRound,
  recoverRound,
  recoverRoundComparability,
  recoverRoundGoal,
  recoverRoundGuidance,
  roundOpensOn,
} from './meleeRecover';

/** A moment for every tick of the round, after every kind of slip, so the learner never knows where they start. */
const MOMENTS: readonly LostRound[] = [
  { name: 'First hit a tick late', seed: 1, at: 5, by: 1, through: 7, cue: 9, stands: 2 },
  { name: 'First hit two ticks late', seed: 1, at: 5, by: 2, through: 8, cue: 8, stands: 2 },
  { name: 'First hit three ticks late', seed: 1, at: 5, by: 3, through: 9, cue: 7, stands: 2 },
  { name: 'Late back to Thumb', seed: 1, at: 18, by: 3, through: 26, cue: 6, stands: 2 },
  { name: 'Late first hit, now on Mid Skip', seed: 1, at: 5, by: 1, through: 11, cue: 5, stands: 4 },
  { name: 'Three ticks late, still on Thumb', seed: 1, at: 5, by: 3, through: 12, cue: 4, stands: 2 },
  { name: 'Left for Mid Skip a tick late', seed: 1, at: 10, by: 1, through: 13, cue: 3, stands: 2 },
  { name: 'Three ticks late, now on Mid Skip', seed: 1, at: 5, by: 3, through: 14, cue: 18, stands: 4 },
  { name: 'Left Mid Skip too early', seed: 4, at: 14, by: -1, through: 15, cue: 17, stands: 'idle' },
  { name: 'Hit after Mid Skip two ticks late', seed: 2, at: 12, by: 2, through: 16, cue: 16, stands: 'idle' },
  { name: 'Hit after Mid Skip a tick late', seed: 3, at: 12, by: 1, through: 17, cue: 15, stands: 'hitting' },
  { name: 'Two ticks late the whole round', seed: 3, at: 5, by: 2, through: 18, cue: 14, stands: 'hitting' },
  { name: 'Left for Right Side two ticks late', seed: 10, at: 14, by: 2, through: 19, cue: 13, stands: 'hitting' },
  { name: 'Hit from Right Side two ticks late', seed: 1, at: 16, by: 2, through: 20, cue: 12, stands: 2 },
  { name: 'Late to Mid Skip, then to Thumb', seed: 1, at: 10, by: 1, through: 21, cue: 11, stands: 2 },
  { name: 'Three ticks late to Mid Skip', seed: 1, at: 10, by: 3, through: 22, cue: 10, stands: 2 },
];
const exampleOf = (moment: LostRound) => routeExample(recoverRound(moment), roundOpensOn(moment));

export default tech({
  id: 'olm-melee-recover',
  title: 'Get back into the 4:1 from any moment',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Starting the 4:1',
  about: 'You take over halfway a round that went wrong. Get back into the 4:1, wherever you are.',
  buildsOn: 'olm-melee-entry',
  evidence: [...ROUND_EVIDENCE, 'src/training/content/great-olm/__tests__/meleeRecoverProof.test.ts'],
  situation: lostRound(MOMENTS[0]),
  places: placesOf(ROUND_SPOTS),
  placeLabels: labelsOf(ROUND_SPOTS),
  tips: [
    stopTip(HIT_CHECKS.first),
    firstHitTip(),
    ...[clickOnArrivalTip('east', ['midSkip']), midSkipTip(), rightSideTip()].map(onceInRound),
  ],
  comparability: recoverRoundComparability(MOMENTS),
  guidance: recoverRoundGuidance(MOMENTS),
  variations: MOMENTS.map((moment) => ({
    name: moment.name,
    situation: lostRound(moment),
    example: { recover: exampleOf(moment) },
  })),
  sections: [
    {
      id: 'recover',
      name: 'Recover',
      start: { name: 'your turn', within: 1, onTakeover: true, matches: (sample) => handAlive(sample) },
      example: exampleOf(MOMENTS[0]),
      summary:
        "Go to Right Side and keep hitting until the hand's special. Then click Thumb, hit as soon as Olm attacks, and play the round.",
      goal: recoverRoundGoal(),
    },
  ],
});
