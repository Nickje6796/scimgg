import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { beforeOffset, walkTo } from '../../tech';
import { ATTACK_MAGE_HAND } from './binding';
import mageEntryWest from './mage-side-west.tech';
import { mageTile } from './mageHand';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the action of Olm's that is the cue. */
const SECTION = 'start';
const own = ownOf(mageEntryWest, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(mageEntryWest, [
  { name: 'idle', take: {}, failsOn: fails('first hit') },
  {
    name: 'clicks the hand straight away',
    take: take([beforeOffset(1, ATTACK_MAGE_HAND)]),
    failsOn: fails('first hit'),
  },
  { name: 'clicks the hand a tick after arriving', take: take(later(own, 4)), failsOn: fails('first hit') },
  { name: 'stays where the hit pulled them', take: take(without(own, 5)), failsOn: fails('Mage Mid') },
  {
    name: 'Guided takes Pinky',
    take: exampleTake(mageEntryWest),
    guidedAnswer: { sectionId: SECTION, offset: 1, click: walkTo(mageTile('pinky', 'west')), expect: 'accepted' },
  },
]);
