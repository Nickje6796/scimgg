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

/** The 4:1, round after round, until the melee hand falls. */
const THROUGH = tickOf(3, 1);

export default tech({
  id: 'olm-melee-hand',
  title: '4:1 until the melee hand falls',
  goalVersion: 1,
  purpose: 'method',
  topic: '4:1 melee hand',
  about: 'Keep the 4:1 going round after round, with every special live, until the melee hand is down.',
  buildsOn: 'olm-melee-round',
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
      count: 2,
      endsWhen: HAND_FALLS,
      example: routeExample(ROUND, 4),
      summary: 'Repeat the round without losing a hit until the melee hand is down.',
      goal: roundGoal('east', { mid: 'olm-melee-mid-skip', right: 'olm-melee-right-side' }),
    },
  ],
});
