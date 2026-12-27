import type { Tile } from '../../model';
import { tech } from '../../tech';
import { ocellus, southSide } from './binding';

const [WEST] = southSide(0);
const STEP_BACK: Tile = [WEST[0], WEST[1] - 1];

/** His sweep, dodged from the end of his side: straight back after his second hit, then in before he turns. */
export default tech({
  id: 'ocellus-sweep',
  title: 'Tank his sweeps',
  goalVersion: 2,
  purpose: 'learn',
  about: 'Count two hits, step straight back, and step in again so his back stays toward your team.',
  evidence: [
    'docs/encounters/ocellus-facts-spec.md',
    'docs/encounters/ocellus-policy.md',
    'src/encounters/ocellus/constants.ts',
    'src/encounters/ocellus/__tests__/OcellusEncounter.test.ts',
  ],
  situation: ocellus.situation({ attacks: 'sweep' }),
  places: [WEST, STEP_BACK],
  tips: [ocellus.tips.sweep],
  guidance: ocellus.guidance(),
  sections: [ocellus.sections.sweep({ count: 4 })],
});
