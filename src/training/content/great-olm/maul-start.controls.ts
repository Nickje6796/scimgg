import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import { beforeOffset, variationsOf } from '../../tech';
import { ATTACK } from './binding';
import maulStart, { MAUL_HIT, MAUL_MISSED } from './maul-start.tech';
import { failsOn, later, only, without } from './routeControls';

/** Offsets count from tick 1. The takes differ by what the first special hits. */
const SECTION = 'start';
const [hit, miss] = variationsOf(maulStart).map((world) => exampleTake(world)[SECTION]);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(maulStart, [
  { name: 'idle', take: {}, failsOn: fails('opening special') },
  { name: 'attacks without the special', take: take([beforeOffset(1, ATTACK)]), failsOn: fails('opening special') },
  {
    name: 'puts the maul away after a zero',
    variation: MAUL_MISSED,
    take: take(hit),
    failsOn: fails('second special after a zero'),
  },
  { name: 'uses the second special after a hit too', variation: MAUL_HIT, take: take(miss), passes: true },
  { name: 'clicks Mid Skip a tick late', variation: MAUL_HIT, take: take(later(hit, 12)), failsOn: fails('Mid Skip') },
  { name: 'keeps the maul on', variation: MAUL_HIT, take: take(without(hit, 4)), failsOn: fails('lance and defender') },
  {
    name: 'does not click the hand from Mid Skip',
    variation: MAUL_HIT,
    take: take(without(hit, 14)),
    failsOn: fails('hit after Mid Skip'),
  },
]);
