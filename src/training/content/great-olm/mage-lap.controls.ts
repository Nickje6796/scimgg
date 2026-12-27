import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import mageLap from './mage-lap.tech';
import { mageTile } from './mageHand';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'lap';
const own = ownOf(mageLap, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(mageLap, [
  { name: 'idle', take: {}, failsOn: fails('hit from Pinky') },
  { name: 'runs to Mage Mid a tick late', take: take(later(own, 2)), failsOn: fails('Mage Mid') },
  { name: 'does not go to Mage Back', take: take(without(own, 6, 8, 10)), failsOn: fails('Mage Back') },
  { name: 'runs to Pinky a tick late', take: take(later(own, 10)), failsOn: fails('Pinky') },
  {
    name: 'Guided refuses Mage Back in place of Mage Mid',
    take: exampleTake(mageLap),
    guidedAnswer: {
      sectionId: SECTION,
      offset: 2,
      click: walkTo(mageTile('mageBack')),
      expect: { refused: /in time/ },
    },
  },
]);
