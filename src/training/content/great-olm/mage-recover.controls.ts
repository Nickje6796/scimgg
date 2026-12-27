import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { beforeOffset, variationsOf, walkTo } from '../../tech';
import { ATTACK_MAGE_HAND } from './binding';
import mageRecover from './mage-recover.tech';
import { mageTile } from './mageHand';
import { failsOn, only } from './routeControls';

const SECTION = 'recover';
const [first] = variationsOf(mageRecover);
const own = exampleTake(first)[SECTION];
const EARLY = 'Hit too early from Pinky';
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);
/** The click on Pinky, on the tick after Olm's move, and the one on the hand on arrival. */
const TO_PINKY = own[1].beforeOffset;
const HIT = own[2].beforeOffset;

export default controls(mageRecover, [
  { name: 'idle', variation: EARLY, take: {}, failsOn: fails('first hit') },
  {
    name: 'goes on hitting from where they stand',
    variation: EARLY,
    take: take([beforeOffset(1, ATTACK_MAGE_HAND)]),
    failsOn: fails('first hit'),
  },
  {
    name: 'waits on Side and never goes in',
    variation: EARLY,
    take: take([beforeOffset(1, walkTo(mageTile('side')))]),
    failsOn: fails('first hit'),
  },
  {
    name: 'goes in a tick late',
    variation: EARLY,
    take: take(
      own.map((each) => (each.beforeOffset >= TO_PINKY ? { ...each, beforeOffset: each.beforeOffset + 1 } : each)),
    ),
    failsOn: fails('first hit'),
  },
  {
    name: 'gets the first hit and stays there',
    variation: EARLY,
    take: take(own.filter((each) => each.beforeOffset <= HIT)),
    failsOn: fails('hit from Mage Back'),
  },
  {
    name: 'misses his first move and goes in on the next',
    variation: EARLY,
    take: take(
      own.map((each) => (each.beforeOffset >= TO_PINKY ? { ...each, beforeOffset: each.beforeOffset + 4 } : each)),
    ),
    passes: true,
  },
]);
