import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import flameSkip from './flame-skip.tech';
import { tileOf } from './meleeHand';
import { changed, failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'skip';
const own = ownOf(flameSkip, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(flameSkip, [
  { name: 'idle', take: {}, failsOn: fails('hit from Right Side') },
  {
    name: 'goes to Thumb as in any other round',
    take: take(changed(own, 2, walkTo(tileOf('thumb')))),
    failsOn: fails('Flame Skip'),
  },
  { name: 'stands a row too far north', take: take(changed(own, 2, walkTo([36, 36]))), failsOn: fails('Flame Skip') },
  { name: 'clicks the hand two ticks late', take: take(later(own, 4, 2)), failsOn: fails('first hit from Thumb') },
  { name: 'does not go back to Thumb', take: take(without(own, 6, 8)), failsOn: fails('back on Thumb') },
  {
    name: 'Guided takes Flame Skip',
    take: exampleTake(flameSkip),
    guidedAnswer: { sectionId: SECTION, offset: 2, click: walkTo(tileOf('flameSkip')), expect: 'accepted' },
  },
  {
    name: 'Guided refuses the row north of it',
    take: exampleTake(flameSkip),
    guidedAnswer: { sectionId: SECTION, offset: 2, click: walkTo([36, 36]), expect: { refused: /in time/ } },
  },
]);
