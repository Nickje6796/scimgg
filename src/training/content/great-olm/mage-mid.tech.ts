import { tech } from '../../tech';
import { olmSituation } from './binding';
import {
  LAP_EVIDENCE,
  LAP_OPENS,
  LAP_SPOTS,
  lapComparability,
  lapOpens,
  lapTick,
  MAGE_CHECKS,
  mageArrivalTip,
  mageExample,
  mageGuidance,
  mageHit,
  mageLabels,
  mageMidTip,
  magePlaces,
  mageSteps,
  mageTile,
  turnFrom,
} from './mageHand';

/** The lap's first two hits, from the first tick of the fight: pulled in from Pinky, then out of his view on Mage Mid. */
const ROUTE = mageSteps(0, 4);
const THROUGH = lapTick(LAP_OPENS) - 1;

/** A fight whose first hits land. */
const LANDS = 1;

export default tech({
  id: 'olm-mage-mid',
  title: 'Go from Pinky to Mage Mid',
  goalVersion: 1,
  purpose: 'method',
  topic: '3:0 mage hand',
  about: "Hit the mage hand from Pinky, then get out of Olm's view on Mage Mid so he turns instead of attacking.",
  evidence: [...LAP_EVIDENCE],
  situation: olmSituation({
    gear: 'magic',
    start: mageTile('pinky'),
    encounterSeed: 1,
    combatSeed: LANDS,
    throughTick: THROUGH,
  }),
  places: magePlaces(LAP_SPOTS),
  placeLabels: mageLabels(LAP_SPOTS),
  tips: [mageArrivalTip(), mageMidTip()],
  comparability: lapComparability(LAP_OPENS),
  guidance: { ...mageGuidance(ROUTE, LAP_OPENS), startsOver: true },
  sections: [
    {
      id: 'lap',
      name: 'Mage Mid',
      start: lapOpens(),
      example: mageExample(ROUTE, LAP_OPENS),
      summary:
        'Set your staff to Accurate in a real fight, so the hit from Pinky pulls you in. Run to Mage Mid right after it, then hit again.',
      goal: {
        expect: [
          turnFrom('pinky', 0, LAP_OPENS),
          mageHit(0, LAP_OPENS, MAGE_CHECKS.pinkyHit),
          turnFrom('mageMid', 4, LAP_OPENS),
          mageHit(4, LAP_OPENS, MAGE_CHECKS.midHit),
        ],
        avoid: [],
        checkpoints: [],
        within: 5,
        timeout: 'You did not finish the two hits.',
      },
    },
  ],
});
