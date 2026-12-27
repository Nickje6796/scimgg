import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import tankRotation from './tank-rotation.tech';

/** Sweeps from tick 14, Void Spin on 28 and 114, Untether on 57, Insolence on 143. */
const own = exampleTake(tankRotation);

export default controls(tankRotation, [
  { name: 'stands still', take: {}, failsOn: { sectionId: 'sweeps-1', evidence: 'sweep', kind: 'hazard', tick: 15 } },
  {
    name: 'forgets the prayer on the first Void Spin',
    take: { ...own, 'spin-1': (own['spin-1'] ?? []).filter((input) => input.input.kind === 'walk') },
    failsOn: { sectionId: 'spin-1', evidence: 'prayer on at the check', kind: 'hazard', tick: 32 },
  },
]);
