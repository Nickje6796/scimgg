import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import mageHandWest from './mage-hand-west.tech';
import { mageTile } from './mageHand';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'lap';
const own = ownOf(mageHandWest, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(mageHandWest, [
  { name: 'idle', take: {}, failsOn: fails('hit from Pinky') },
  { name: 'runs to Mage Mid a tick late', take: take(later(own, 2)), failsOn: fails('Mage Mid') },
  { name: 'does not go to Mage Back', take: take(without(own, 6, 8, 10)), failsOn: fails('Mage Back') },
  { name: 'runs to Pinky a tick late', take: take(later(own, 10)), failsOn: fails('Pinky') },
  {
    name: 'Guided takes the west tile',
    take: exampleTake(mageHandWest),
    guidedAnswer: { sectionId: SECTION, offset: 2, click: walkTo(mageTile('mageMid', 'west')), expect: 'accepted' },
  },
]);
