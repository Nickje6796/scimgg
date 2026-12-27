import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import { tileOf } from './meleeHand';
import round from './round.tech';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'round';
const own = ownOf(round, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(round, [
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
    name: 'Guided refuses Right Side in place of Mid Skip',
    take: exampleTake(round),
    guidedAnswer: { sectionId: SECTION, offset: 6, click: walkTo(tileOf('rightSide')), expect: { refused: /in time/ } },
  },
]);
