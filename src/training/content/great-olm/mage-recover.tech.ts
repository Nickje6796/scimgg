import { tech } from '../../tech';
import { sideTips } from './mageEntry';
import {
  LAP_EVIDENCE,
  LAP_SPOTS,
  mageArrivalTip,
  mageBackTip,
  mageExample,
  mageFarTip,
  mageHandUp,
  mageLabels,
  mageMidTip,
  magePlaces,
} from './mageHand';
import {
  type LostMoment,
  lostSituation,
  onceBack,
  opensOn,
  recoverComparability,
  recoverGoal,
  recoverGuidance,
  recoverRoute,
} from './mageRecover';

/**
 * A moment for every tick of the lap, each after another slip, so the learner never knows where they start or what
 * went wrong. The seeds are ones whose first hit back lands, and one that splashes.
 */
const MOMENTS: readonly LostMoment[] = [
  { name: 'Hit too early from Pinky', seed: 1, from: 0, by: -1, through: 19, cue: 5 },
  { name: 'Left Pinky too early', seed: 1, from: 0, by: -1, through: 20, cue: 4 },
  { name: 'Hit too late from Pinky', seed: 1, from: 6, by: 1, through: 21, cue: 11 },
  { name: 'Late on the way to Mage Mid', seed: 1, from: 2, by: 1, through: 22, cue: 6 },
  { name: 'Two ticks late to Mage Mid', seed: 2, from: 0, by: 2, through: 23, cue: 9 },
  { name: 'Late on Mage Mid', seed: 2, from: 1, by: 1, through: 24, cue: 8 },
  { name: 'Staff not ready on Mage Mid', seed: 3, from: 4, by: 2, through: 25, cue: 7 },
  { name: 'Late on Mage Back', seed: 2, from: 6, by: 1, through: 26, cue: 6 },
  { name: 'Two ticks late on Mage Back', seed: 4, from: 4, by: 2, through: 27, cue: 5 },
  { name: 'Late, and the hit back in splashes', seed: 4, from: 2, by: 1, through: 16, cue: 8, splash: true },
  { name: 'Hit too late from Mage Back', seed: 3, from: 0, by: 2, through: 17, cue: 7 },
  { name: 'Late on the way to Pinky', seed: 1, from: 2, by: 1, through: 18, cue: 6 },
];
const SPOTS = ['side', ...LAP_SPOTS, 'mageFar'] as const;
const exampleOf = (moment: LostMoment) => mageExample(recoverRoute(moment), opensOn(moment));

export default tech({
  id: 'olm-mage-recover',
  title: 'Get back into the 3:0 from any moment',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Starting the 3:0',
  about: 'You take over halfway a lap that went wrong. Get back on the beat, wherever you are.',
  buildsOn: 'olm-mage-entry',
  evidence: [...LAP_EVIDENCE, 'src/training/content/great-olm/__tests__/recoverProof.test.ts'],
  situation: lostSituation(MOMENTS[0]),
  places: magePlaces(SPOTS),
  placeLabels: mageLabels(SPOTS),
  tips: [...sideTips(), ...[mageArrivalTip(), mageMidTip(), mageFarTip(), mageBackTip()].map(onceBack)],
  comparability: recoverComparability(MOMENTS),
  guidance: recoverGuidance(MOMENTS),
  variations: MOMENTS.map((moment) => ({
    name: moment.name,
    situation: lostSituation(moment),
    example: { recover: exampleOf(moment) },
  })),
  sections: [
    {
      id: 'recover',
      name: 'Recover',
      start: { name: 'your turn', within: 1, onTakeover: true, matches: mageHandUp },
      example: exampleOf(MOMENTS[0]),
      summary:
        'Leave the hand and click Side. As soon as Olm turns or attacks, click Pinky, then the hand as you arrive. Then play the lap.',
      goal: recoverGoal(),
    },
  ],
});
