import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import { tileOf } from './meleeHand';
import rightSide from './right-side.tech';
import { changed, failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'skip';
const own = ownOf(rightSide, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(rightSide, [
  { name: 'idle', take: {}, failsOn: fails('Right Side skip') },
  { name: 'clicks Right Side a tick late', take: take(later(own, 1)), failsOn: fails('Right Side skip') },
  { name: 'stops a tile short', take: take(changed(own, 1, walkTo([37, 39]))), failsOn: fails('Right Side skip') },
  { name: 'does not attack from Right Side', take: take(without(own, 3)), failsOn: fails('hit from Right Side') },
  { name: 'stays on Right Side', take: take(without(own, 5)), failsOn: fails('back on Thumb') },
  { name: 'does not attack from Thumb', take: take(without(own, 7)), failsOn: fails('first hit from Thumb') },
  {
    name: 'Guided takes Right Side',
    take: exampleTake(rightSide),
    guidedAnswer: { sectionId: SECTION, offset: 1, click: walkTo(tileOf('rightSide')), expect: 'accepted' },
  },
  {
    name: 'Guided refuses the tile before it',
    take: exampleTake(rightSide),
    guidedAnswer: { sectionId: SECTION, offset: 1, click: walkTo([37, 39]), expect: { refused: /in time/ } },
  },
]);
