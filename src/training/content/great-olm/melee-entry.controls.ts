import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { beforeOffset, walkTo } from '../../tech';
import { ATTACK } from './binding';
import meleeEntry from './melee-entry.tech';
import { tileOf } from './meleeHand';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the hand's special. */
const SECTION = 'start';
const own = ownOf(meleeEntry, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(meleeEntry, [
  { name: 'keeps hitting from Right Side', take: {}, failsOn: fails('back on Thumb') },
  { name: 'goes to Thumb a tick later, still in time', take: take(later(own, 1)), passes: true },
  {
    name: 'clicks the hand on arrival, before Olm attacks',
    take: take([...without(own, 5), beforeOffset(3, ATTACK)].sort((a, b) => a.beforeOffset - b.beforeOffset)),
    failsOn: fails('first hit from Thumb'),
  },
  { name: 'clicks the hand a tick late', take: take(later(own, 5)), failsOn: fails('first hit from Thumb') },
  { name: 'stays on Thumb after the second hit', take: take(without(own, 10, 12, 14, 16)), failsOn: fails('Mid Skip') },
  {
    name: 'Guided takes Thumb',
    take: exampleTake(meleeEntry),
    guidedAnswer: { sectionId: SECTION, offset: 1, click: walkTo(tileOf('thumb')), expect: 'accepted' },
  },
]);
