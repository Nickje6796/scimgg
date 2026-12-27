import { tech } from '../../tech';
import { olmSituation } from './binding';
import {
  attackAt,
  backOnThumb,
  clickOnArrivalTip,
  HIT_CHECKS,
  hitOn,
  intoRhythm,
  labelsOf,
  onCycleTick,
  placesOf,
  ROUND_COMPARABILITY,
  ROUND_EVIDENCE,
  ROUND_SPOTS,
  rightSideTip,
  routeExample,
  routeGuidance,
  skipRight,
  steps,
  tickOf,
  tileOf,
} from './meleeHand';

/** The second half of the round: the hand's special skipped from Right Side, and back to Thumb for the next. */
const STARTS_ON = 13;
const ROUTE = [...steps(14, 18), attackAt(20)];
const THROUGH = tickOf(12, 1);

export default tech({
  id: 'olm-melee-right-side',
  title: 'Skip the hand special from Right Side',
  goalVersion: 1,
  purpose: 'method',
  topic: '4:1 melee hand',
  about: "Step out of Olm's view on Right Side to skip the special, then go back to Thumb on the beat.",
  buildsOn: 'olm-melee-mid-skip',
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
  tips: [clickOnArrivalTip(), rightSideTip()],
  comparability: ROUND_COMPARABILITY,
  guidance: routeGuidance(ROUTE, STARTS_ON),
  sections: [
    {
      id: 'skip',
      name: 'Right Side',
      start: onCycleTick(STARTS_ON, 'the hit after Mid Skip'),
      example: routeExample(ROUTE, STARTS_ON),
      summary:
        'You start on the hit after Mid Skip, with Olm looking to the middle. Click Right Side, hit once from there, then go back to Thumb.',
      goal: {
        expect: [
          skipRight(16, STARTS_ON),
          hitOn(17, STARTS_ON, HIT_CHECKS.right),
          backOnThumb(19, STARTS_ON),
          hitOn(21, STARTS_ON, HIT_CHECKS.first),
        ],
        avoid: [],
        checkpoints: [],
        within: 8,
        timeout: 'You did not finish the Right Side skip.',
      },
    },
  ],
});
