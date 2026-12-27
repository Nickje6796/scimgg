import { beforeTick, tech } from '../../tech';
import { ATTACK, handAlive, handSpecial, olmSituation } from './binding';
import { FIRST_HIT_PROMPT, firstHitTip, STOP_PROMPT, stopTip } from './meleeEntry';
import {
  attackAt,
  BACK_ON_THUMB,
  backOnThumb,
  clickOnArrivalTip,
  HIT_CHECKS,
  hitOn,
  labelsOf,
  midSkipTip,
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
  toThumb,
} from './meleeHand';

/**
 * Into the 4:1 from anywhere in Olm's cycle. The hand's special is the one action that says where he is:
 * his first attack of the round comes four ticks after it. Leaving the hand alone until that attack has the
 * weapon ready for it, so the hits before the special may be off the beat.
 *
 * Offsets count from the special, which is the tick before the cycle's first (16, or 0 of the next round).
 */
const SPECIAL = 0;
const ROUTE = [toThumb(1, 3, STOP_PROMPT), attackAt(5, FIRST_HIT_PROMPT), ...steps(10, 16)];

/** Hitting from Right Side since `firstHit`, on or off the beat; the learner takes over after `through`. */
const world = (seed: number, firstHit: number, through: number) =>
  olmSituation({
    start: tileOf('rightSide'),
    encounterSeed: seed,
    combatSeed: seed,
    prefix: [beforeTick(firstHit, ATTACK)],
    throughTick: through,
  });
/** The first special of these fights. */
const FIRST_SPECIAL = tickOf(16);

const MID = 'olm-melee-mid-skip';
const RIGHT = 'olm-melee-right-side';

export default tech({
  id: 'olm-melee-entry',
  title: 'Get into the 4:1',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Starting the 4:1',
  about: "Start at any moment in Olm's cycle. Wait for the melee hand's special, then start the round from Thumb.",
  buildsOn: 'olm-melee-round',
  evidence: [...ROUND_EVIDENCE],
  situation: world(1, 8, FIRST_SPECIAL - 6),
  places: placesOf(ROUND_SPOTS),
  placeLabels: labelsOf(ROUND_SPOTS),
  tips: [
    stopTip(BACK_ON_THUMB),
    firstHitTip(),
    clickOnArrivalTip('east', ['midSkip', 'rightSide']),
    midSkipTip(),
    rightSideTip(),
  ],
  comparability: ROUND_COMPARABILITY,
  guidance: routeGuidance(ROUTE, SPECIAL),
  variations: [
    { name: 'On the beat' },
    { name: 'One tick late', situation: world(2, 9, FIRST_SPECIAL - 3) },
    { name: 'Two ticks late', situation: world(3, 10, FIRST_SPECIAL - 9) },
    { name: 'One tick early', situation: world(4, 11, FIRST_SPECIAL - 4) },
  ],
  sections: [
    {
      id: 'start',
      name: 'Start',
      start: {
        name: "the melee hand's special",
        within: 17,
        matches: (sample) => handAlive(sample) && handSpecial(sample),
      },
      example: routeExample(ROUTE, SPECIAL),
      summary:
        "See the hand's special? Stop hitting and go to Thumb. Olm attacks next: click the hand right then, hit twice, and go on with Mid Skip and Right Side.",
      goal: {
        expect: [
          backOnThumb(3, SPECIAL),
          hitOn(5, SPECIAL, HIT_CHECKS.first),
          hitOn(9, SPECIAL, HIT_CHECKS.second),
          skipMid(12, SPECIAL, MID),
          hitOn(13, SPECIAL, HIT_CHECKS.mid, MID),
          skipRight(16, SPECIAL, RIGHT),
          hitOn(17, SPECIAL, HIT_CHECKS.right, RIGHT),
        ],
        avoid: [],
        checkpoints: [],
        within: 17,
        timeout: 'You did not get into the 4:1.',
      },
    },
  ],
});
