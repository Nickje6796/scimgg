import { tech } from '../../tech';
import { olmSituation } from './binding';
import {
  clickOnArrivalTip,
  HIT_CHECKS,
  hitOn,
  intoRhythm,
  labelsOf,
  midSkipTip,
  onCycleTick,
  placesOf,
  ROUND_COMPARABILITY,
  ROUND_EVIDENCE,
  ROUND_SPOTS,
  routeExample,
  routeGuidance,
  skipMid,
  steps,
  tickOf,
  tileOf,
} from './meleeHand';

/** The first half of the round: two hits from Thumb, then Olm's second attack skipped from Mid Skip. */
const ROUTE = steps(5, 12);
const THROUGH = tickOf(3, 1);

export default tech({
  id: 'olm-melee-mid-skip',
  title: 'Skip an attack with Mid Skip',
  goalVersion: 1,
  purpose: 'method',
  topic: '4:1 melee hand',
  about: "Hit twice from Thumb, step to Mid Skip so Olm turns instead of attacking, and don't lose a hit.",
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
  tips: [clickOnArrivalTip(), midSkipTip()],
  comparability: ROUND_COMPARABILITY,
  guidance: routeGuidance(ROUTE, 4),
  sections: [
    {
      id: 'skip',
      name: 'Mid Skip',
      start: onCycleTick(4, "Olm's attack"),
      example: routeExample(ROUTE, 4),
      summary:
        "Hit right after Olm attacks and once more from Thumb. Then click Mid Skip, and click the hand as soon as you're there.",
      goal: {
        expect: [
          hitOn(5, 4, HIT_CHECKS.first),
          hitOn(9, 4, HIT_CHECKS.second),
          skipMid(12, 4),
          hitOn(13, 4, HIT_CHECKS.mid),
        ],
        avoid: [],
        checkpoints: [],
        within: 9,
        timeout: 'You did not finish the Mid Skip.',
      },
    },
  ],
});
