import { tech } from '../../tech';
import { olmSituation } from './binding';
import {
  hitFromPinky,
  LAP_EVIDENCE,
  LAP_SPOTS,
  lapComparability,
  lapThrough,
  lapTick,
  MAGE_CHECKS,
  type MageStep,
  mageArrivalTip,
  mageBackTip,
  mageExample,
  mageGuidance,
  mageHit,
  mageLabels,
  magePlaces,
  mageSteps,
  mageTile,
  onMageMid,
  pinkyTip,
  turnFrom,
} from './mageHand';

/** The second half of the lap: the hit from Mage Back, and back to Pinky for the next first hit. */
const STARTS_ON = 3;
const ROUTE: readonly MageStep[] = [...mageSteps(4, 9), hitFromPinky(12)];
const THROUGH = lapTick(STARTS_ON) - 1;

/** A fight whose first hits land. */
const LANDS = 1;

export default tech({
  id: 'olm-mage-back',
  title: 'Go from Mage Mid back to Pinky',
  goalVersion: 1,
  purpose: 'method',
  topic: '3:0 mage hand',
  about: 'Olm looks at the mage hand. Hit from Mage Back, then reach Pinky before he acts again.',
  buildsOn: 'olm-mage-mid',
  evidence: [...LAP_EVIDENCE],
  situation: olmSituation({
    gear: 'magic',
    start: mageTile('pinky'),
    encounterSeed: 1,
    combatSeed: LANDS,
    prefix: lapThrough(3),
    throughTick: THROUGH,
  }),
  places: magePlaces(LAP_SPOTS),
  placeLabels: mageLabels(LAP_SPOTS),
  tips: [mageArrivalTip(), mageBackTip(), pinkyTip()],
  comparability: lapComparability(STARTS_ON),
  guidance: { ...mageGuidance(ROUTE, STARTS_ON), startsOver: true },
  sections: [
    {
      id: 'lap',
      name: 'Mage Back',
      start: onMageMid,
      example: mageExample(ROUTE, STARTS_ON),
      summary:
        'Hit from Mage Mid, click Mage Back right after it, and click the hand when you get there. After that hit, run to Pinky without waiting: you need every tick.',
      goal: {
        expect: [
          mageHit(4, STARTS_ON, MAGE_CHECKS.midHit),
          turnFrom('mageBack', 8, STARTS_ON),
          mageHit(8, STARTS_ON, MAGE_CHECKS.backHit),
          turnFrom('pinky', 12, STARTS_ON),
          mageHit(12, STARTS_ON, MAGE_CHECKS.pinkyHit),
        ],
        avoid: [],
        checkpoints: [],
        within: 9,
        timeout: 'You did not get back to Pinky.',
      },
    },
  ],
});
