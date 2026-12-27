import type { Comparability } from '../../model';
import { tech } from '../../tech';
import { cycleTick, HAND_FALLS, handAlive, olmSituation, olmState } from './binding';
import {
  attackAt,
  HIT_CHECKS,
  hitOn,
  intoRhythm,
  labelsOf,
  onCycleTick,
  placesOf,
  ROUND_EVIDENCE,
  ROUND_SPOTS,
  rightSideTip,
  routeExample,
  routeGuidance,
  skipMid,
  skipRight,
  tickOf,
  tileOf,
  toMidSkip,
  toRightSide,
} from './meleeHand';

/**
 * The round's two skips back to back (1:0): Olm acts every four ticks and turns his head every time, so
 * he never attacks, for one hit every eight ticks. It starts on Right Side, the tick before he turns to
 * the hand, and the run to Mid Skip needs all four ticks.
 */
const STARTS_ON = 15;
const PERIOD = 8;
const ROUTE = [toMidSkip(16, 19, { needs: 'turning' }), attackAt(20), toRightSide(22, 23)];
const THROUGH = tickOf(14, 0);

/** Olm looks at the hand on the first four ticks of a lap, at the middle on the rest. */
const LAP_COMPARABILITY: Comparability = {
  diverged: () => null,
  matchAt: ({ sample }) => {
    if (!handAlive(sample)) return { kind: 'hidden', reason: 'The melee hand is down.' };
    const t = cycleTick(sample);
    if (t === null) return { kind: 'aligned' };
    return olmState(sample)?.headDirection === (t % PERIOD < 4 ? 'RIGHT' : 'MIDDLE')
      ? { kind: 'aligned' }
      : { kind: 'reference', reason: 'Olm is looking another way in your fight.' };
  },
};

export default tech({
  id: 'olm-melee-one-zero',
  title: 'Dodge every attack (1:0)',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Rhythm',
  about: 'Go back and forth between Mid Skip and Right Side so Olm never attacks, with one hit on every lap.',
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
  tips: [rightSideTip()],
  comparability: LAP_COMPARABILITY,
  guidance: routeGuidance(ROUTE, STARTS_ON),
  sections: [
    {
      id: 'lap',
      name: 'Lap',
      start: onCycleTick(STARTS_ON, 'the next lap', PERIOD),
      count: 3,
      endsWhen: HAND_FALLS,
      example: routeExample(ROUTE, STARTS_ON),
      summary:
        'Leave Right Side as soon as you get there and run to Mid Skip. Click the hand from Mid Skip, hit once, then click Right Side.',
      goal: {
        expect: [skipRight(16, STARTS_ON), skipMid(20, STARTS_ON), hitOn(21, STARTS_ON, HIT_CHECKS.mid)],
        avoid: [],
        checkpoints: [],
        within: 8,
        timeout: 'The lap did not finish.',
      },
    },
  ],
});
