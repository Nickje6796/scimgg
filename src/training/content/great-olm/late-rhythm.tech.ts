import { beforeTick, tech } from '../../tech';
import { ATTACK, olmSituation } from './binding';
import {
  attackAt,
  backOnThumb,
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
  skipMid,
  skipRight,
  steps,
  tickOf,
  tileOf,
  toMidSkip,
} from './meleeHand';

/**
 * A round with the second hit from Thumb left out (3:1). The first hit came two ticks late, so the
 * second would leave no time for Mid Skip; without it the weapon is ready again for the hit after it.
 */
const STARTS_ON = 8;
const ROUTE = [
  toMidSkip(9, 11, { prompt: 'Skip a hit: click Mid Skip now.' }),
  attackAt(12, 'Now click the melee hand.'),
  ...steps(14, 18),
  attackAt(20),
];
const LATE_HIT = tickOf(7, 1);

export default tech({
  id: 'olm-melee-late-rhythm',
  title: 'Fix a late hit by skipping one (3:1)',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Rhythm',
  about: 'Your first hit was two ticks late. Leave out the second one and be back on the beat in the same round.',
  buildsOn: 'olm-melee-round',
  evidence: [...ROUND_EVIDENCE],
  situation: olmSituation({
    start: tileOf('rightSide'),
    encounterSeed: 1,
    combatSeed: 1,
    prefix: [...intoRhythm(tickOf(3, 1)), beforeTick(LATE_HIT, ATTACK)],
    throughTick: LATE_HIT,
  }),
  places: placesOf(ROUND_SPOTS),
  placeLabels: labelsOf(ROUND_SPOTS),
  tips: [rightSideTip()],
  comparability: ROUND_COMPARABILITY,
  guidance: routeGuidance(ROUTE, STARTS_ON),
  sections: [
    {
      id: 'round',
      name: 'Round',
      start: onCycleTick(STARTS_ON, "Olm's quiet turn"),
      example: routeExample(ROUTE, STARTS_ON),
      summary:
        "Your last hit was late, so there's no time for a second one. Go to Mid Skip early, wait one tick there, then click the hand.",
      goal: {
        expect: [
          skipMid(12, STARTS_ON),
          hitOn(13, STARTS_ON, HIT_CHECKS.mid),
          skipRight(16, STARTS_ON),
          hitOn(17, STARTS_ON, HIT_CHECKS.right),
          backOnThumb(19, STARTS_ON),
          hitOn(21, STARTS_ON, HIT_CHECKS.first),
        ],
        avoid: [],
        checkpoints: [],
        within: 13,
        timeout: 'You did not get back on the beat.',
      },
    },
  ],
});
