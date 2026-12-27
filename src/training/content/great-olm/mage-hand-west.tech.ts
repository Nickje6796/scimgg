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

/** The 3:0 with Olm on the west wall: the same lap, with the tiles turned half around the room. */
const ROUTE = LAP;
const THROUGH = lapTick(LAP_OPENS) - 1;

/** A fight whose first hits land. */
const LANDS = 17;
const SIDE = 'west';

export default tech({
  id: 'olm-mage-hand-west',
  title: '3:0 on the west wall',
  goalVersion: 1,
  purpose: 'method',
  topic: '3:0 mage hand',
  about: 'Run the same 3:0 with Olm on the west wall, where the tiles are mirrored.',
  buildsOn: 'olm-mage-hand',
  evidence: [...LAP_EVIDENCE],
  situation: olmSituation({
    gear: 'magic',
    side: SIDE,
    start: mageTile('pinky', SIDE),
    encounterSeed: 1,
    combatSeed: LANDS,
    throughTick: THROUGH,
  }),
  places: magePlaces(LAP_SPOTS, SIDE),
  placeLabels: mageLabels(LAP_SPOTS),
  tips: [mageArrivalTip(SIDE), mageMidTip(SIDE), mageBackTip(SIDE), pinkyTip(SIDE)],
  comparability: lapComparability(LAP_OPENS),
  guidance: mageGuidance(ROUTE, LAP_OPENS, SIDE),
  sections: [
    {
      id: 'lap',
      name: 'Lap',
      start: lapOpens(SIDE),
      count: 2,
      endsWhen: MAGE_HAND_FALLS,
      example: mageExample(ROUTE, LAP_OPENS, SIDE),
      summary: 'The timing is the same on the west wall. Only the tiles and the direction you run are mirrored.',
      goal: lapGoal(SIDE, { mid: 'olm-mage-mid', back: 'olm-mage-back' }),
    },
  ],
});
