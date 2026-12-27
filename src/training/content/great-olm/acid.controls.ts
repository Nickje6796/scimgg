import { controls } from '../../controls';
import acid from './acid.tech';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'acid';
const own = ownOf(acid, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(acid, [
  { name: 'idle', take: {}, failsOn: fails('first hit from Thumb') },
  { name: 'stays on Thumb between the hits', take: take(without(without(own, 2), 4)), failsOn: fails('Acid Step') },
  { name: 'steps out a tick late', take: take(later(own, 2)), failsOn: fails('Acid Step') },
  { name: 'clicks the hand a tick late', take: take(later(own, 4)), failsOn: fails('second hit from Thumb') },
  { name: 'clicks Mid Skip a tick late', take: take(later(own, 6)), failsOn: fails('Mid Skip') },
]);
