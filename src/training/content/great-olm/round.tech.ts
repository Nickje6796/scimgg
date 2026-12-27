import { tech } from '../../tech';
import { olmSituation } from './binding';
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

/** One whole round of the 4:1: four hits, one attack from Olm. */
const THROUGH = tickOf(3, 1);

export default tech({
  id: 'olm-melee-round',
  title: 'Run a full 4:1 round',
  goalVersion: 1,
  purpose: 'method',
  topic: '4:1 melee hand',
  about: 'Four hits in a row for one attack from Olm: twice from Thumb, once after Mid Skip, once from Right Side.',
  buildsOn: 'olm-melee-right-side',
  evidence: [...ROUND_EVIDENCE],
  situation: olmSituation({
    start: tileOf('rightSide'),
    encounterSeed: 1,
    combatSeed: 1,
    prefix: intoRhythm(THROUGH),
    throughTick: THROUGH,
  }),
  places: placesOf(ROUND_SPOTS),
  placeLabels: labelsOf(ROUND_SPOTS),
  tips: [clickOnArrivalTip(), midSkipTip(), rightSideTip()],
  comparability: ROUND_COMPARABILITY,
  guidance: routeGuidance(ROUND, 4),
  sections: [
    {
      id: 'round',
      name: 'Round',
      start: onCycleTick(4, 'the next round'),
      example: routeExample(ROUND, 4),
      summary: 'Hit twice from Thumb, once after Mid Skip and once from Right Side, then go back to Thumb.',
      goal: roundGoal('east', { mid: 'olm-melee-mid-skip', right: 'olm-melee-right-side' }),
    },
  ],
});
