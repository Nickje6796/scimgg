import { controls } from '../../controls';
import flameWall from './flame-wall.tech';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'wall';
const own = ownOf(flameWall, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(flameWall, [
  { name: 'idle', take: {}, failsOn: fails('first hit from Thumb') },
  { name: 'does not douse a fire', take: take(without(own, 5)), failsOn: fails('douse the fire') },
  { name: 'douses a tick late', take: take(later(own, 5)), failsOn: fails('douse the fire') },
  { name: 'clicks Mid Skip a tick late', take: take(later(own, 6)), failsOn: fails('Mid Skip') },
  {
    name: 'stays between the walls',
    take: take(without(own, 10)),
    failsOn: failsOn(SECTION, 'Flame Wall burn', 'hazard'),
  },
]);
