// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { FakeHost } from '../../../__tests__/fakeHost';
import { engineFor, itemStatsAvailable, loadItemStats } from '../../../__tests__/testEngine';
import type { TakeInput } from '../../../model';
import { TrainingSession } from '../../../session';
import { walkTo } from '../../../tech';
import { ATTACK_MAGE_HAND } from '../binding';
import mageBack from '../mage-back.tech';
import { lapTick, mageTile } from '../mageHand';

const ANSWERS: Readonly<Record<string, TakeInput>> = {
  'Click the mage hand.': ATTACK_MAGE_HAND,
  'Click the mage hand from Pinky.': ATTACK_MAGE_HAND,
  'Click Mage Back.': walkTo(mageTile('mageBack')),
  'Click Pinky.': walkTo(mageTile('pinky')),
};

/** Guided to its end or its first restart, every hold answered as asked, with one walk off the route after lap tick `strayOn`. */
async function play(strayOn: number | null) {
  const host = new FakeHost(engineFor(mageBack, await loadItemStats()));
  const session = new TrainingSession(mageBack, host, 'guided');
  const view = () => session.getSnapshot();
  await host.settle();
  session.start();
  await host.settle();
  const prompts: string[] = [];
  for (let step = 0; step < 40 && view().guided?.state !== 'done'; step++) {
    const prompt = view().guided?.hold?.prompt;
    if (prompt !== undefined) {
      prompts.push(prompt);
      host.learner(ANSWERS[prompt]);
    } else if (strayOn !== null && host.engine.currentTick === lapTick(strayOn)) {
      host.learner(walkTo([35, 44]));
    }
    host.tick();
  }
  const said = view().note?.text ?? null;
  host.elapse(20_000);
  await host.settle();
  return { host, view, prompts, said };
}

describe.skipIf(!itemStatsAvailable())('Guided on the way back to Pinky', () => {
  it('says a miss, sets the fight up again and holds on the first decision', async () => {
    const { host, view, said } = await play(5);
    expect(said).toBe("You were still in Olm's view, so he attacked. The fight is set up again from the start.");
    expect(view().phase).not.toBe('ready');
    host.ticks(3);
    expect(view().guided?.hold?.prompt).toBe('Click the mage hand.');
  });

  it('does not ask for the hit from Pinky of a learner who is not there', async () => {
    const { prompts, said } = await play(9);
    expect(prompts).toContain('Click Pinky.');
    expect(prompts).not.toContain('Click the mage hand from Pinky.');
    expect(said).toMatch(/set up again/);
  });

  it('waits on the ready state after a clean run', async () => {
    const { view, prompts } = await play(null);
    expect(prompts).toHaveLength(5);
    expect(view()).toMatchObject({ phase: 'ready', guided: { playedThrough: true } });
  });
});
