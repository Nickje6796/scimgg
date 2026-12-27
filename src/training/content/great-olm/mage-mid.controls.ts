import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { walkTo } from '../../tech';
import mageMid from './mage-mid.tech';
import { mageTile } from './mageHand';
import { changed, failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'lap';
const own = ownOf(mageMid, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(mageMid, [
  { name: 'idle', take: {}, failsOn: fails('hit from Pinky') },
  { name: 'runs to Mage Mid a tick late', take: take(later(own, 2)), failsOn: fails('Mage Mid') },
  { name: 'stops on the middle row', take: take(changed(own, 2, walkTo([37, 44]))), failsOn: fails('Mage Mid') },
  { name: 'does not hit from Mage Mid', take: take(without(own, 5)), failsOn: fails('hit from Mage Mid') },
  {
    name: 'Guided takes Mage Mid',
    take: exampleTake(mageMid),
    guidedAnswer: { sectionId: SECTION, offset: 2, click: walkTo(mageTile('mageMid')), expect: 'accepted' },
  },
  {
    name: 'Guided refuses the middle row',
    take: exampleTake(mageMid),
    guidedAnswer: { sectionId: SECTION, offset: 2, click: walkTo([37, 44]), expect: { refused: /in time/ } },
  },
]);
