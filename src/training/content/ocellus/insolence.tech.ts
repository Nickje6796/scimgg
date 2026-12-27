import { tech } from '../../tech';
import { ocellus, southSide } from './binding';

/** Insolence: under him for all three swings, then out onto clean floor. */
export default tech({
  id: 'ocellus-insolence',
  title: 'Insolence',
  goalVersion: 1,
  purpose: 'learn',
  buildsOn: 'ocellus-untether',
  about: 'Get under him for the three swings, then step out onto clean floor.',
  evidence: [
    'docs/encounters/ocellus-facts-spec.md',
    'docs/encounters/ocellus-policy.md',
    'src/encounters/ocellus/constants.ts',
    'src/encounters/ocellus/__tests__/OcellusEncounter.test.ts',
  ],
  situation: ocellus.situation({ attacks: 'insolence' }),
  places: southSide(0),
  tips: [ocellus.tips.insolence],
  guidance: ocellus.guidance(),
  sections: [
    ocellus.sections.insolence({ id: 'insolence-1', back: southSide(0)[0] }),
    ocellus.sections.insolence({ id: 'insolence-2', back: southSide(0)[0] }),
  ],
});
