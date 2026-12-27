import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { beforeOffset, variationsOf, walkTo } from '../../tech';
import { ATTACK_MAGE_HAND } from './binding';
import mageEntry, { FROM_RUN_UP, FROM_SIDE } from './mage-entry.tech';
import { mageTile } from './mageHand';
import { failsOn, later, only, ownOf, without } from './routeControls';

/** Offsets count from the action of Olm's that is the cue. */
const SECTION = 'start';
const own = ownOf(mageEntry, SECTION);
const fromSide = exampleTake(variationsOf(mageEntry)[1])[SECTION];
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(mageEntry, [
  { name: 'idle', take: {}, failsOn: fails('first hit') },
  {
    name: 'clicks the hand a tick late',
    variation: FROM_RUN_UP,
    take: take(later(own, 1)),
    failsOn: fails('first hit'),
  },
  {
    name: 'walks to Pinky from Run-up and clicks on arrival',
    variation: FROM_RUN_UP,
    take: take([beforeOffset(1, walkTo(mageTile('pinky'))), beforeOffset(5, ATTACK_MAGE_HAND)]),
    failsOn: fails('first hit'),
  },
  {
    name: 'clicks the hand from Side straight away',
    variation: FROM_SIDE,
    take: take([beforeOffset(1, ATTACK_MAGE_HAND)]),
    failsOn: fails('first hit'),
  },
  {
    name: 'reaches Pinky and clicks a tick late',
    variation: FROM_SIDE,
    take: take(later(fromSide, 4)),
    failsOn: fails('first hit'),
  },
  {
    name: 'runs to Mage Mid a tick later, still in time',
    variation: FROM_RUN_UP,
    take: take(later(own, 5)),
    passes: true,
  },
  {
    name: 'stays where the run ended',
    variation: FROM_RUN_UP,
    take: take(without(own, 5)),
    failsOn: fails('Mage Mid'),
  },
]);
