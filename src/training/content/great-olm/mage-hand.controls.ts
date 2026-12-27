import { controls } from '../../controls';
import mageHand from './mage-hand.tech';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'lap';
const own = ownOf(mageHand, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(mageHand, [
  { name: 'idle', take: {}, failsOn: fails('hit from Pinky') },
  { name: 'runs to Mage Mid a tick late', take: take(later(own, 2)), failsOn: fails('Mage Mid') },
  { name: 'does not go to Mage Back', take: take(without(own, 6, 8, 10)), failsOn: fails('Mage Back') },
  { name: 'runs to Pinky a tick late', take: take(later(own, 10)), failsOn: fails('Pinky') },
]);
