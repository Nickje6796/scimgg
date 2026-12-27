import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { variationsOf } from '../../tech';
import meleePortal from './melee-portal.tech';
import { failsOn, only } from './routeControls';

const SECTION = 'portal';
const [first] = variationsOf(meleePortal);
const FIRST = 'Portal 5 west and 5 south of Thumb';
/** The portal, Right Side, a hit there, Thumb on the special, the first hit, then the round. */
const own = exampleTake(first)[SECTION];
const [TO_PORTAL, BACK, , TO_THUMB] = own.map((each) => each.beforeOffset);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);
const shifted = (from: number, by: number) =>
  own.map((each) => (each.beforeOffset >= from ? { ...each, beforeOffset: each.beforeOffset + by } : each));

export default controls(meleePortal, [
  { name: 'idle', take: {}, failsOn: fails('on the portal') },
  {
    name: 'leaves the portal before it closes',
    variation: FIRST,
    take: take(own.map((each) => (each.beforeOffset === BACK ? { ...each, beforeOffset: BACK - 2 } : each))),
    failsOn: fails('on the portal'),
  },
  {
    name: 'stays where the portal was',
    variation: FIRST,
    take: take(own.filter((each) => each.beforeOffset === TO_PORTAL)),
    failsOn: fails('first hit from Thumb'),
  },
  {
    name: 'misses the first special and takes the next',
    variation: FIRST,
    take: take(shifted(TO_THUMB, 16)),
    passes: true,
  },
]);
