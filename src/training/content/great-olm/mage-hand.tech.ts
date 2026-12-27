import { tech } from '../../tech';
import { MAGE_HAND_FALLS, olmSituation } from './binding';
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

/** Lap after lap until the mage hand falls. A lap whose first hit splashes counts too, played the longer way. */
const ROUTE = LAP;
const THROUGH = lapTick(LAP_OPENS) - 1;

/** A fight whose first hits land. */
const LANDS = 17;

export default tech({
  id: 'olm-mage-hand',
  title: '3:0 until the mage hand falls',
  goalVersion: 1,
  purpose: 'method',
  topic: '3:0 mage hand',
  about: 'Keep the 3:0 going until the mage hand is down, and watch for splashes.',
  buildsOn: 'olm-mage-lap',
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
  guidance: mageGuidance(ROUTE, LAP_OPENS),
  sections: [
    {
      id: 'lap',
      name: 'Lap',
      start: lapOpens(),
      count: 2,
      endsWhen: MAGE_HAND_FALLS,
      example: mageExample(ROUTE, LAP_OPENS),
      summary:
        'Repeat the lap until the mage hand is down. If a first hit splashes, go on to Mage Far and pick the lap up from there.',
      goal: lapGoal('east', { mid: 'olm-mage-mid', back: 'olm-mage-back' }),
    },
  ],
});
