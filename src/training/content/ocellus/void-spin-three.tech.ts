import { tech } from '../../tech';
import { ocellus, tankTiles } from './binding';

/** Void Spin on the third quadrant, with the practice tones. */
export default tech({
  id: 'ocellus-void-spin-three',
  title: 'Void Spin: three explosions',
  goalVersion: 1,
  purpose: 'learn',
  buildsOn: 'ocellus-void-spin-two',
  about: 'The same off and on, three times in a row.',
  evidence: [
    'docs/encounters/ocellus-facts-spec.md',
    'docs/encounters/ocellus-policy.md',
    'src/encounters/ocellus/constants.ts',
    'src/encounters/ocellus/__tests__/OcellusEncounter.test.ts',
  ],
  situation: ocellus.situation({ attacks: 'spin', destroyed: 2, cues: true }),
  places: tankTiles(2),
  tips: [ocellus.tips.off, ocellus.tips.on, ocellus.tips.rubble],
  guidance: ocellus.guidance(),
  sections: ocellus.sections.spins(2),
});
