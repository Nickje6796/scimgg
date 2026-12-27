import { tech } from '../../tech';
import { ocellus, tankTiles } from './binding';

/** Void Spin on the second quadrant, with the practice tones. */
export default tech({
  id: 'ocellus-void-spin-two',
  title: 'Void Spin: two explosions',
  goalVersion: 1,
  purpose: 'learn',
  buildsOn: 'ocellus-void-spin-one',
  about: 'The same off and on, twice in a row.',
  evidence: [
    'docs/encounters/ocellus-facts-spec.md',
    'docs/encounters/ocellus-policy.md',
    'src/encounters/ocellus/constants.ts',
    'src/encounters/ocellus/__tests__/OcellusEncounter.test.ts',
  ],
  situation: ocellus.situation({ attacks: 'spin', destroyed: 1, cues: true }),
  places: tankTiles(1),
  tips: [ocellus.tips.off, ocellus.tips.on, ocellus.tips.rubble],
  guidance: ocellus.guidance(),
  sections: ocellus.sections.spins(1),
});
