import type { Outcome } from '../../model';
import { tech } from '../../tech';
import { flameWallRows, olmSituation } from './binding';
import {
  attackAt,
  backOnThumb,
  FLAME_SKIP,
  HIT_CHECKS,
  hitOn,
  intoRhythm,
  labelsOf,
  onCycleTick,
  placesOf,
  ROUND_COMPARABILITY,
  ROUND_EVIDENCE,
  routeExample,
  routeGuidance,
  type Spot,
  tickOf,
  tileOf,
  toFlameSkip,
  toThumb,
} from './meleeHand';

/**
 * The tick of the round Olm attacks on, met on the south row in the flame phase: a Flame Wall stands on the
 * rows either side of the player, and there is no floor for one of them there, so he cannot cast it. The
 * pinned fight casts one on this attack at a player anywhere it fits (`__tests__/fourOneProof.test.ts`).
 */
const STARTS_ON = 16;
const ROUTE = [attackAt(17), toFlameSkip(18, 19), attackAt(20), toThumb(22, 23), attackAt(24)];
const THROUGH = tickOf(15, 2);
const SPOTS: readonly Spot[] = ['midSkip', 'thumb', 'rightSide', 'flameSkip'];

const noWall: Outcome = {
  name: FLAME_SKIP,
  observe: (sample, { offset }) => {
    if (offset !== 20 - STARTS_ON) return null;
    return flameWallRows(sample).length === 0
      ? { passed: true }
      : { passed: false, reason: 'Olm cast a Flame Wall around you: you were not on Flame Skip as he attacked.' };
  },
};

export default tech({
  id: 'olm-flame-skip',
  title: 'Stop the Flame Wall with Flame Skip',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Flame Wall',
  about: "In the flame phase, take Olm's attack on the tile where a Flame Wall doesn't fit, without losing a hit.",
  buildsOn: 'olm-melee-round',
  evidence: [...ROUND_EVIDENCE, 'docs/encounters/great-olm-facts-spec.md#combat-specials--phases'],
  situation: olmSituation({
    element: 'flame',
    start: tileOf('rightSide'),
    encounterSeed: 1,
    combatSeed: 1,
    prefix: intoRhythm(THROUGH),
    throughTick: THROUGH,
  }),
  places: placesOf(SPOTS),
  placeLabels: labelsOf(SPOTS),
  comparability: ROUND_COMPARABILITY,
  guidance: routeGuidance(ROUTE, STARTS_ON),
  sections: [
    {
      id: 'skip',
      name: 'Flame Skip',
      start: onCycleTick(STARTS_ON, 'the hit from Right Side'),
      example: routeExample(ROUTE, STARTS_ON),
      summary:
        "Hit once from Right Side, then click Flame Skip instead of Thumb. Click the hand as soon as you're there, and go to Thumb after the hit.",
      goal: {
        expect: [
          hitOn(17, STARTS_ON, HIT_CHECKS.right),
          noWall,
          hitOn(21, STARTS_ON, HIT_CHECKS.first),
          backOnThumb(23, STARTS_ON),
          hitOn(25, STARTS_ON, HIT_CHECKS.second),
        ],
        avoid: [],
        checkpoints: [],
        within: 9,
        timeout: 'You did not finish the Flame Skip.',
      },
    },
  ],
});
