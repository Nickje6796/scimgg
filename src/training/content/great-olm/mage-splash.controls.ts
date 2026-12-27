import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { variationsOf, walkTo } from '../../tech';
import mageSplash, { HIT_LANDS, HIT_SPLASHES } from './mage-splash.tech';
import { mageTile } from './mageHand';
import { failsOn, later, only } from './routeControls';

/** Offsets count from the section's start. The takes differ by what the first hit does. */
const SECTION = 'lap';
const [splash, landed] = variationsOf(mageSplash).map((world) => exampleTake(world)[SECTION]);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(mageSplash, [
  { name: 'idle', take: {}, failsOn: fails('hit from Pinky') },
  { name: 'ignores the splash', variation: HIT_SPLASHES, take: take(landed), failsOn: fails('Mage Far') },
  {
    name: 'runs to Mage Far a tick late',
    variation: HIT_SPLASHES,
    take: take(later(splash, 6)),
    failsOn: fails('Mage Far'),
  },
  {
    name: 'runs to Mage Back a tick late',
    variation: HIT_SPLASHES,
    take: take(later(splash, 9)),
    failsOn: fails('Mage Back'),
  },
  {
    name: 'runs to Mage Far after a hit that landed',
    variation: HIT_LANDS,
    take: take(splash),
    failsOn: fails('Mage Back'),
  },
  {
    name: 'Guided takes Mage Far after a splash',
    variation: HIT_SPLASHES,
    take: exampleTake(mageSplash),
    guidedAnswer: { sectionId: SECTION, offset: 6, click: walkTo(mageTile('mageFar')), expect: 'accepted' },
  },
]);
