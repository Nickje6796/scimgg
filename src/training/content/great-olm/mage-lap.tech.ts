import { tech } from '../../tech';
import { olmSituation } from './binding';
import {
  LAP,
  LAP_EVIDENCE,
  LAP_OPENS,
  LAP_SPOTS,
  lapComparability,
  lapGoal,
  lapOpens,
  lapTick,
  mageArrivalTip,
  mageBackTip,
  mageExample,
  mageGuidance,
  mageLabels,
  mageMidTip,
  magePlaces,
  mageTile,
  pinkyTip,
} from './mageHand';

/** One whole lap: three hits, and Olm only turns. */
const ROUTE = LAP;
const THROUGH = lapTick(LAP_OPENS) - 1;

/** A fight whose first hits land. */
const LANDS = 1;

export default tech({
  id: 'olm-mage-lap',
  title: 'Run a full 3:0 lap',
  goalVersion: 1,
  purpose: 'method',
  topic: '3:0 mage hand',
  about: 'Three hits in twelve ticks from Pinky, Mage Mid and Mage Back, while Olm only turns his head.',
  buildsOn: 'olm-mage-back',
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
  tips: [mageArrivalTip(), mageMidTip(), mageBackTip(), pinkyTip()],
  comparability: lapComparability(LAP_OPENS),
  guidance: { ...mageGuidance(ROUTE, LAP_OPENS), startsOver: true },
  sections: [
    {
      id: 'lap',
      name: 'Lap',
      start: lapOpens(),
      example: mageExample(ROUTE, LAP_OPENS),
      summary: 'After every hit, look at his head. Melee hand: Mage Mid. Mage hand: Mage Back. Middle: Pinky.',
      goal: lapGoal('east', { mid: 'olm-mage-mid', back: 'olm-mage-back' }),
    },
  ],
});
