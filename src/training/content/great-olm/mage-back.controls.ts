import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import mageBack from './mage-back.tech';
import { mageTile } from './mageHand';
import { changed, failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'lap';
const own = ownOf(mageBack, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(mageBack, [
  { name: 'idle', take: {}, failsOn: fails('hit from Mage Mid') },
  {
    name: 'stays in his view on the middle row',
    take: take(changed(own, 2, walkTo([37, 44]))),
    failsOn: fails('Mage Back'),
  },
  { name: 'runs to Pinky a tick late', take: take(later(own, 6)), failsOn: fails('Pinky') },
  { name: 'stops a tile short of Pinky', take: take(changed(own, 6, walkTo([37, 39]))), failsOn: fails('Pinky') },
  { name: 'does not hit from Mage Back', take: take(without(own, 4)), failsOn: fails('hit from Mage Back') },
  {
    name: 'Guided takes Mage Back',
    take: exampleTake(mageBack),
    guidedAnswer: { sectionId: SECTION, offset: 2, click: walkTo(mageTile('mageBack')), expect: 'accepted' },
  },
  {
    name: 'Guided refuses the middle row',
    take: exampleTake(mageBack),
    guidedAnswer: { sectionId: SECTION, offset: 2, click: walkTo([37, 44]), expect: { refused: /in time/ } },
  },
]);
