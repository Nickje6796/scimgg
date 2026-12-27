import type { OffsetInput, Outcome } from '../../model';
import { beforeOffset, clickSpawned, decision, tech } from '../../tech';
import { cycleTick, dousedFire, fireOn, flameWallBurn, flameWallRows, olmSituation } from './binding';
import {
  attackAt,
  HIT_CHECKS,
  hitOn,
  intoRhythm,
  labelsOf,
  placesOf,
  ROUND_EVIDENCE,
  ROUND_SPOTS,
  routeExample,
  routeGuidance,
  skipMid,
  steps,
  tickOf,
  tileOf,
  toMidSkip,
} from './meleeHand';

/**
 * A Flame Wall cast around Thumb: Fires stand on both rows beside it from cycle tick 8, and it burns
 * whoever is still between them when it ends, on 15. The Fire toward Mid Skip is doused on 9, in place of
 * the second hit, so the turn on 12 and the hit on 13 are kept. The wall still blocks the way to
 * Right Side on 14, so the player steps back to Mid Skip: Olm acts on 16, and the hit on 17 is kept too.
 */
const STARTS_ON = 4;
const DOUSE_ON = 9;
const [THUMB_X, THUMB_Y] = tileOf('thumb');
const STEP_OUT = toMidSkip(14, 15, {
  needs: undefined,
  throughFire: true,
  check: flameWallBurn.name,
  prompt: 'Click Mid Skip again to get out.',
});
const BEFORE = steps(5, 5);
const AFTER = [toMidSkip(10, 11, { throughFire: true }), attackAt(12), STEP_OUT, attackAt(16)];
const ROUTE = [...BEFORE, ...AFTER];
const THROUGH = tickOf(3, 3);

const douse: OffsetInput = decision(
  'Douse the fire next to you, toward Mid Skip.',
  beforeOffset(DOUSE_ON - STARTS_ON, clickSpawned('fire', 0, { type: 'npcInteraction' })),
);

const doused: Outcome = {
  name: 'douse the fire',
  observe: (sample, { offset }) => {
    if (dousedFire(sample)) return { passed: true };
    return offset < DOUSE_ON - STARTS_ON
      ? null
      : { passed: false, reason: 'You did not douse a fire as soon as they appeared.' };
  },
};

export default tech({
  id: 'olm-flame-wall',
  title: 'Keep the 4:1 through a Flame Wall',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Flame Wall',
  about: 'Olm traps you on Thumb. Douse one fire, reach Mid Skip in time and lose only one hit.',
  buildsOn: 'olm-flame-skip',
  evidence: [
    ...ROUND_EVIDENCE,
    'docs/encounters/great-olm-facts-spec.md#combat-specials--phases',
    'docs/encounters/great-olm-policy.md',
  ],
  situation: olmSituation({
    element: 'flame',
    start: tileOf('rightSide'),
    encounterSeed: 1,
    combatSeed: 1,
    prefix: intoRhythm(THROUGH),
    throughTick: THROUGH,
  }),
  places: placesOf(ROUND_SPOTS),
  placeLabels: labelsOf(ROUND_SPOTS),
  spawns: { fire: fireOn([THUMB_X, THUMB_Y + 1]) },
  guidance: routeGuidance(ROUTE, STARTS_ON),
  sections: [
    {
      id: 'wall',
      name: 'Flame Wall',
      start: {
        name: 'the Flame Wall',
        within: 3,
        matches: (sample) => cycleTick(sample) === STARTS_ON && flameWallRows(sample).length > 0,
      },
      example: [...routeExample(BEFORE, STARTS_ON), douse, ...routeExample(AFTER, STARTS_ON)],
      summary:
        'Hit once, then douse the fire toward Mid Skip as soon as the fires appear. Go to Mid Skip, hit once, and step back out before the wall ends.',
      goal: {
        expect: [
          hitOn(5, STARTS_ON, HIT_CHECKS.first),
          doused,
          skipMid(12, STARTS_ON),
          hitOn(13, STARTS_ON, HIT_CHECKS.mid),
          hitOn(17, STARTS_ON, 'hit after the Flame Wall'),
        ],
        avoid: [flameWallBurn],
        checkpoints: [],
        within: 13,
        timeout: 'You did not get past the Flame Wall.',
      },
    },
  ],
});
