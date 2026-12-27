import { tech } from '../../tech';
import { HAND_FALLS, olmSituation } from './binding';
import {
  clickOnArrivalTip,
  intoRhythm,
  labelsOf,
  midSkipTip,
  onCycleTick,
  placesOf,
  ROUND,
  ROUND_COMPARABILITY,
  ROUND_EVIDENCE,
  ROUND_SPOTS,
  rightSideTip,
  roundGoal,
  routeExample,
  routeGuidance,
  tickOf,
  tileOf,
} from './meleeHand';

/** The 4:1 with Olm on the west wall: the same clock, with the tiles turned half around the room. */
const THROUGH = tickOf(3, 1);
const SIDE = 'west';

export default tech({
  id: 'olm-melee-hand-west',
  title: '4:1 on the west wall',
  goalVersion: 1,
  purpose: 'method',
  topic: '4:1 melee hand',
  about: 'Run the same 4:1 with Olm on the west wall, where the tiles are mirrored.',
  buildsOn: 'olm-melee-hand',
  evidence: [...ROUND_EVIDENCE],
  situation: olmSituation({
    side: SIDE,
    start: tileOf('rightSide', SIDE),
    encounterSeed: 1,
    combatSeed: 1,
    prefix: intoRhythm(THROUGH, SIDE),
    throughTick: THROUGH,
  }),
  places: placesOf(ROUND_SPOTS, SIDE),
  placeLabels: labelsOf(ROUND_SPOTS),
  tips: [clickOnArrivalTip(SIDE), midSkipTip(SIDE), rightSideTip(SIDE)],
  comparability: ROUND_COMPARABILITY,
  guidance: routeGuidance(ROUND, 4, SIDE),
  sections: [
    {
      id: 'round',
      name: 'Round',
      start: onCycleTick(4, 'the next round'),
      count: 2,
      endsWhen: HAND_FALLS,
      example: routeExample(ROUND, 4, SIDE),
      summary: 'The timing is the same on the west wall. Only the tiles and the direction you run are mirrored.',
      goal: roundGoal(SIDE, { mid: 'olm-melee-mid-skip', right: 'olm-melee-right-side' }),
    },
  ],
});
