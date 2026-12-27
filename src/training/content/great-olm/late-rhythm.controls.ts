import { controls } from '../../controls';
import lateRhythm from './late-rhythm.tech';
import { failsOn, later, only, ownOf } from './routeControls';

/** Offsets count from the section's start. */
const SECTION = 'round';
const own = ownOf(lateRhythm, SECTION);
const take = (inputs: Parameters<typeof only>[1]) => only(SECTION, inputs);
const fails = (evidence: string) => failsOn(SECTION, evidence);

export default controls(lateRhythm, [
  { name: 'idle', take: {}, failsOn: fails('Mid Skip') },
  { name: 'stays for the second hit, then leaves', take: take(later(own, 1, 3)), failsOn: fails('Mid Skip') },
  {
    name: 'clicks the hand as soon as Mid Skip is reached',
    take: take(own.map((each) => (each.beforeOffset === 4 ? { ...each, beforeOffset: 3 } : each))),
    failsOn: fails('Mid Skip'),
  },
  { name: 'leaves a tick later, still in time', take: take(later(own, 1)), passes: true },
  { name: 'clicks Right Side a tick late', take: take(later(own, 6)), failsOn: fails('Right Side skip') },
]);
