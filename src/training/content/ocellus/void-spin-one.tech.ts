import { tech } from '../../tech';
import { ocellus, tankTiles } from './binding';

/** Void Spin on the first quadrant, with the practice tones: a low one for off, a high one for on. */
export default tech({
  id: 'ocellus-void-spin-one',
  title: 'Void Spin: one explosion',
  goalVersion: 1,
  purpose: 'learn',
  buildsOn: 'ocellus-sweep',
  about: 'Prayer off on the purple flash, back on as the sawblade forms.',
  evidence: [
    'docs/encounters/ocellus-facts-spec.md',
    'docs/encounters/ocellus-policy.md',
    'src/encounters/ocellus/constants.ts',
    'src/encounters/ocellus/__tests__/OcellusEncounter.test.ts',
  ],
  situation: ocellus.situation({ attacks: 'spin', destroyed: 0, cues: true }),
  places: tankTiles(0),
  tips: [ocellus.tips.off, ocellus.tips.on, ocellus.tips.rubble],
  guidance: ocellus.guidance(),
  sections: ocellus.sections.spins(0),
});
