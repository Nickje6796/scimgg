import { tech } from '../../tech';
import { ocellus, tankTiles } from './binding';

/** Void Spin on the third quadrant as the game has it: no practice tones. */
export default tech({
  id: 'ocellus-void-spin-real',
  title: 'Void Spin without the tones',
  goalVersion: 1,
  purpose: 'learn',
  buildsOn: 'ocellus-void-spin-three',
  about: 'Three explosions with only what the game shows you.',
  evidence: [
    'docs/encounters/ocellus-facts-spec.md',
    'docs/encounters/ocellus-policy.md',
    'src/encounters/ocellus/constants.ts',
    'src/encounters/ocellus/__tests__/OcellusEncounter.test.ts',
  ],
  situation: ocellus.situation({ attacks: 'spin', destroyed: 2, cues: false }),
  places: tankTiles(2),
  tips: [ocellus.tips.offNoTone, ocellus.tips.onNoTone, ocellus.tips.rubble],
  guidance: ocellus.guidance(),
  sections: ocellus.sections.spins(2),
});
