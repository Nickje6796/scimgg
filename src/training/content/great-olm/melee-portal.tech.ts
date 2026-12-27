import { tech } from '../../tech';
import { olmState } from './binding';
import { firstHitTip, stopTip } from './meleeEntry';
import {
  clickOnArrivalTip,
  HIT_CHECKS,
  labelsOf,
  midSkipTip,
  placesOf,
  ROUND_EVIDENCE,
  ROUND_SPOTS,
  rightSideTip,
} from './meleeHand';
import {
  afterPortal,
  type PortalFight,
  portalComparability,
  portalExample,
  portalGoal,
  portalGuidance,
  portalName,
  portalSituation,
  portalTip,
} from './portal';

/** Near and far, on the hand's side and past the middle: each seed opens its portal on its own tile. No Lightning crosses the way in after it. */
const FIGHTS: readonly PortalFight[] = [
  { seed: 6, tile: [32, 36], cue: 16 },
  { seed: 20, tile: [34, 45], cue: 32 },
  { seed: 1, tile: [35, 41], cue: 16 },
  { seed: 5, tile: [33, 49], cue: 32 },
  { seed: 7, tile: [29, 35], cue: 16 },
  { seed: 9, tile: [29, 48], cue: 32 },
  { seed: 10, tile: [37, 36], cue: 16 },
  { seed: 34, tile: [37, 46], cue: 32 },
  { seed: 13, tile: [31, 38], cue: 16 },
  { seed: 4, tile: [28, 45], cue: 32 },
  { seed: 45, tile: [33, 44], cue: 16 },
  { seed: 105, tile: [35, 51], cue: 32 },
  { seed: 28, tile: [31, 44], cue: 16 },
  { seed: 42, tile: [34, 46], cue: 32 },
  { seed: 44, tile: [30, 39], cue: 16 },
  { seed: 71, tile: [36, 47], cue: 32 },
];

export default tech({
  id: 'olm-melee-portal',
  title: 'Take the portal and get back into the 4:1',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Starting the 4:1',
  about: 'A portal opens on another tile each time. Stand on it before it closes, then get back into the 4:1.',
  buildsOn: 'olm-melee-recover',
  evidence: [
    ...ROUND_EVIDENCE,
    'docs/encounters/great-olm-facts-spec.md#combat-specials--phases',
    'src/training/content/great-olm/__tests__/portalProof.test.ts',
  ],
  situation: portalSituation(FIGHTS[0].seed),
  places: placesOf(ROUND_SPOTS),
  placeLabels: labelsOf(ROUND_SPOTS),
  tips: [
    portalTip(),
    stopTip(HIT_CHECKS.first),
    firstHitTip(),
    ...[clickOnArrivalTip('east', ['midSkip']), midSkipTip(), rightSideTip()].map(afterPortal),
  ],
  comparability: portalComparability(FIGHTS),
  guidance: portalGuidance(FIGHTS),
  variations: FIGHTS.map((fight) => ({
    name: portalName(fight),
    situation: portalSituation(fight.seed),
    example: { portal: portalExample(fight) },
  })),
  sections: [
    {
      id: 'portal',
      name: 'Portal',
      start: { name: 'the portal', within: 1, onTakeover: true, matches: (sample) => olmState(sample) !== null },
      example: portalExample(FIGHTS[0]),
      summary:
        "Click the portal and wait on it. When it is gone, go to Right Side, keep hitting until the hand's special, and go in from Thumb.",
      goal: portalGoal(),
    },
  ],
});
