import type { Tile } from '../../model';
import { tech } from '../../tech';
import { ocellus, tankTiles } from './binding';

const [SOUTH, WEST] = tankTiles(0);
/** Clear floor next to each burst's pool, on the lesson's own fight (the pools are drawn from its seed). */
const POOLS: readonly Tile[] = [
  [34, 45],
  [33, 44],
  [33, 43],
  [34, 43],
];

/**
 * The first quadrant's whole rotation, tanked with nothing the game does not show: two sweeps before each special,
 * and Void Spin, Untether, Void Spin, Insolence. Each Void Spin's rubble moves the tank round
 * his corner, and back.
 */
export default tech({
  id: 'ocellus-tank-rotation',
  title: 'Tank the full rotation',
  goalVersion: 2,
  purpose: 'fight',
  buildsOn: 'ocellus-insolence',
  about: 'Sweeps, Void Spin, Untether, and Insolence in the order he uses them.',
  evidence: [
    'docs/encounters/ocellus-facts-spec.md',
    'docs/encounters/ocellus-policy.md',
    'src/encounters/ocellus/constants.ts',
    'src/encounters/ocellus/__tests__/OcellusEncounter.test.ts',
  ],
  situation: ocellus.situation({ attacks: 'rotation' }),
  places: tankTiles(0).slice(0, 2),
  tips: [
    ocellus.tips.sweep,
    ocellus.tips.offNoTone,
    ocellus.tips.onNoTone,
    ocellus.tips.rubble,
    ocellus.tips.magic,
    ocellus.tips.pool,
    ocellus.tips.out,
    ocellus.tips.insolence,
  ],
  guidance: ocellus.guidance(),
  sections: [
    ocellus.sections.sweep({ id: 'sweeps-1', count: 2, practicedIn: 'ocellus-sweep' }),
    ocellus.sections.spin({ id: 'spin-1', destroyed: 0, dodge: WEST, practicedIn: 'ocellus-void-spin-one' }),
    ocellus.sections.sweep({ id: 'sweeps-2', count: 2, from: WEST, practicedIn: 'ocellus-sweep' }),
    ocellus.sections.untether({ pools: POOLS, back: WEST, practicedIn: 'ocellus-untether' }),
    ocellus.sections.sweep({ id: 'sweeps-3', count: 2, from: WEST, practicedIn: 'ocellus-sweep' }),
    ocellus.sections.spin({ id: 'spin-2', destroyed: 0, dodge: SOUTH, practicedIn: 'ocellus-void-spin-one' }),
    ocellus.sections.sweep({ id: 'sweeps-4', count: 2, practicedIn: 'ocellus-sweep' }),
    ocellus.sections.insolence({ back: SOUTH, practicedIn: 'ocellus-insolence' }),
  ],
});
