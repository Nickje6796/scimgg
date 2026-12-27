import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import { tileOf } from './meleeHand';
import oneZero from './one-zero.tech';
import { failsOn, later, only, ownOf } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'lap';
const own = ownOf(oneZero, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(oneZero, [
  { name: 'idle', take: {}, failsOn: fails('Mid Skip') },
  { name: 'leaves Right Side a tick late', take: take(later(own, 1)), failsOn: fails('Mid Skip') },
  { name: 'clicks the hand a tick late', take: take(later(own, 5)), failsOn: fails('hit after Mid Skip') },
  { name: 'clicks Right Side a tick late', take: take(later(own, 7)), failsOn: fails('Right Side skip') },
  {
    name: 'Guided takes Mid Skip',
    take: exampleTake(oneZero),
    guidedAnswer: { sectionId: SECTION, offset: 1, click: walkTo(tileOf('midSkip')), expect: 'accepted' },
  },
]);
