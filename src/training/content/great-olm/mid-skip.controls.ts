import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import { tileOf } from './meleeHand';
import midSkip from './mid-skip.tech';
import { changed, failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'skip';
const own = ownOf(midSkip, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(midSkip, [
  { name: 'idle', take: {}, failsOn: fails('first hit from Thumb') },
  { name: 'attacks a tick late', take: take(later(own, 1)), failsOn: fails('first hit from Thumb') },
  { name: 'clicks Mid Skip a tick late', take: take(later(own, 6)), failsOn: fails('Mid Skip') },
  { name: 'stops short of Mid Skip', take: take(changed(own, 6, walkTo([37, 43]))), failsOn: fails('Mid Skip') },
  { name: 'stays on Thumb', take: take(without(own, 6)), failsOn: fails('Mid Skip') },
  {
    name: 'clicks the hand a tick late from Mid Skip',
    take: take(later(own, 8)),
    failsOn: fails('hit after Mid Skip'),
  },
  {
    name: 'Guided takes Mid Skip',
    take: exampleTake(midSkip),
    guidedAnswer: { sectionId: SECTION, offset: 6, click: walkTo(tileOf('midSkip')), expect: 'accepted' },
  },
  {
    name: 'Guided refuses the tile before it',
    take: exampleTake(midSkip),
    guidedAnswer: { sectionId: SECTION, offset: 6, click: walkTo([37, 43]), expect: { refused: /in time/ } },
  },
]);
