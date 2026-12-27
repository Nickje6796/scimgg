import type { Tile } from '../../model';
import { tech } from '../../tech';
import { ocellus, southSide } from './binding';

/** Clear floor next to each burst's pool, on the lesson's own fight (the pools are drawn from its seed). */
const FIRST: readonly Tile[] = [
  [36, 44],
  [35, 43],
  [34, 43],
  [33, 43],
];
const SECOND: readonly Tile[] = [
  [35, 44],
  [34, 43],
  [33, 43],
  [34, 43],
];

/** Untether: Protect from Magic, off four void pools, under him for the eruption and out before the slam. */
export default tech({
  id: 'ocellus-untether',
  title: 'Untether',
  goalVersion: 1,
  purpose: 'learn',
  buildsOn: 'ocellus-void-spin-real',
  about: 'Pray against magic, step off the pools, and time your step out from under him.',
  evidence: [
    'docs/encounters/ocellus-facts-spec.md',
    'docs/encounters/ocellus-policy.md',
    'src/encounters/ocellus/constants.ts',
    'src/encounters/ocellus/__tests__/OcellusEncounter.test.ts',
  ],
  situation: ocellus.situation({ attacks: 'untether' }),
  places: southSide(0),
  tips: [ocellus.tips.magic, ocellus.tips.pool, ocellus.tips.out],
  guidance: ocellus.guidance(),
  sections: [
    ocellus.sections.untether({ id: 'untether-1', pools: FIRST, back: southSide(0)[0] }),
    ocellus.sections.untether({ id: 'untether-2', pools: SECOND, back: southSide(0)[0] }),
  ],
});
