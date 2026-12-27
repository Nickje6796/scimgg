import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import meleeHandWest from './melee-hand-west.tech';
import { tileOf } from './meleeHand';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'round';
const own = ownOf(meleeHandWest, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(meleeHandWest, [
  { name: 'idle', take: {}, failsOn: fails('first hit from Thumb') },
  { name: 'clicks Mid Skip a tick late', take: take(later(own, 6)), failsOn: fails('Mid Skip') },
  { name: 'clicks Right Side a tick late', take: take(later(own, 10)), failsOn: fails('Right Side skip') },
  {
    name: 'stays on Thumb instead of Right Side',
    take: take(without(own, 10, 12, 14)),
    failsOn: fails('Right Side skip'),
  },
  { name: 'does not go back to Thumb', take: take(without(own, 14)), failsOn: fails('back on Thumb') },
  {
    name: 'Guided takes the west tile',
    take: exampleTake(meleeHandWest),
    guidedAnswer: { sectionId: SECTION, offset: 6, click: walkTo(tileOf('midSkip', 'west')), expect: 'accepted' },
  },
]);
