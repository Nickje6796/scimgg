import { controls } from '../../controls';
import head from './head.tech';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'head';
const own = ownOf(head, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(head, [
  { name: 'idle', take: {}, failsOn: fails('shot from Right Side') },
  { name: 'stays on Right Side', take: take(without(own, 2)), failsOn: fails('away from Right Side') },
  { name: 'does not shoot from Mid Skip', take: take(without(own, 6)), failsOn: fails('shot from Mid Skip') },
  { name: 'stays on Far End', take: take(without(own, 12)), failsOn: fails('Center') },
  { name: 'runs to Center a tick late', take: take(later(own, 12)), failsOn: fails('Center') },
  { name: 'runs to Right Side a tick late', take: take(later(own, 17)), failsOn: fails('Right Side') },
]);
