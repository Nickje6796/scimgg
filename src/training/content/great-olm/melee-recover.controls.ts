import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { beforeOffset, variationsOf } from '../../tech';
import { ATTACK } from './binding';
import meleeRecover from './melee-recover.tech';
import { failsOn, only } from './routeControls';

const SECTION = 'recover';
const [first] = variationsOf(meleeRecover);
const LATE = 'First hit a tick late';
/** Right Side, a hit there, Thumb on the special, the first hit, then the round. */
const own = exampleTake(first)[SECTION];
const [, , TO_THUMB, FIRST_HIT, TO_MID] = own.map((each) => each.beforeOffset);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);
const shifted = (from: number, by: number) =>
  own.map((each) => (each.beforeOffset >= from ? { ...each, beforeOffset: each.beforeOffset + by } : each));

export default controls(meleeRecover, [
  { name: 'idle', variation: LATE, take: {}, failsOn: fails('first hit from Thumb') },
  {
    name: 'goes on hitting from Thumb',
    variation: LATE,
    take: take([beforeOffset(1, ATTACK)]),
    failsOn: fails('first hit from Thumb'),
  },
  {
    name: 'keeps hitting through the special',
    variation: LATE,
    take: take(own.filter((each) => each.beforeOffset < TO_THUMB)),
    failsOn: fails('first hit from Thumb'),
  },
  {
    name: 'takes the first hit and stays on Thumb',
    variation: LATE,
    take: take(own.filter((each) => each.beforeOffset < TO_MID)),
    failsOn: fails('Mid Skip'),
  },
  {
    name: 'takes the first hit a tick late',
    variation: LATE,
    take: take(shifted(FIRST_HIT, 1)),
    failsOn: fails('first hit from Thumb'),
  },
  {
    name: 'misses the first special and takes the next',
    variation: LATE,
    take: take(shifted(TO_THUMB, 16)),
    passes: true,
  },
]);
