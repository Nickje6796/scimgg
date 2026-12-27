import type { Situation } from '../../model';
import { tech } from '../../tech';
import { olmSituation } from './binding';
import {
  HEAD_COMPARABILITY,
  HEAD_TIPS,
  headCycleTick,
  headExample,
  headGoal,
  headGuidance,
  headLabels,
  headLaps,
  headPlaces,
  headTile,
} from './headPhase';

/** The first lap; the section opens on his turn to Right Side that ends it, on 8 of his own cycle. */
const THROUGH = 23;
const CYCLE_TICK = 8;
/** The section is two laps long, so his later actions on that tick start nothing. */
const OPENS_BEFORE = THROUGH + CYCLE_TICK;
const fight = (seed: number): Situation =>
  olmSituation({
    gear: 'bow',
    start: headTile('rightSide'),
    encounterSeed: seed,
    combatSeed: seed,
    prefix: headLaps(THROUGH),
    throughTick: THROUGH,
  });

/** What Olm does on his own attacks, by seed. The route is the same in each, and meets none of its random crystals. */
const FIGHTS = [
  { name: 'Plain attacks', seed: 94 },
  { name: 'Acid Drip', seed: 185 },
  { name: 'Plain attacks, second fight', seed: 41 },
  { name: 'Deep Burn', seed: 147 },
  { name: 'Crystal Bombs', seed: 78 },
  { name: 'Acid Drip, second fight', seed: 189 },
  { name: 'Prayer Sphere', seed: 303 },
  { name: 'Deep Burn, second fight', seed: 69 },
] as const;

export default tech({
  id: 'olm-head',
  title: 'Shoot the head on the run',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Head phase',
  about: 'A lap of four tiles with your bow: a shot from each, and only one attack from Olm.',
  buildsOn: 'olm-melee-hand',
  evidence: [
    'docs/encounters/great-olm-facts-spec.md#4-tick-cycle--head-turning',
    'docs/encounters/great-olm-facts-spec.md#combat-specials--phases',
    'docs/encounters/great-olm-policy.md',
    'src/data/tilePackPresets.ts',
    'src/data/playerPresets.ts',
    'src/training/content/great-olm/__tests__/headProof.test.ts',
  ],
  situation: fight(FIGHTS[0].seed),
  places: headPlaces(),
  placeLabels: headLabels(),
  tips: HEAD_TIPS,
  comparability: HEAD_COMPARABILITY,
  guidance: headGuidance,
  variations: FIGHTS.map(({ name, seed }) => ({ name, situation: fight(seed) })),
  sections: [
    {
      id: 'head',
      name: 'Head',
      start: {
        name: 'Olm turning to Right Side',
        within: 3,
        matches: (sample) => headCycleTick(sample) === CYCLE_TICK && sample.tick < OPENS_BEFORE,
      },
      example: headExample(),
      summary:
        'Shoot once from Right Side, Mid Skip, Far End and Center, and run to the next tile right after each shot. Then start again.',
      goal: headGoal(),
    },
  ],
});
