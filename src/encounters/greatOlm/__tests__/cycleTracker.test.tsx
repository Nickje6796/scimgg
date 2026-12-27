// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { cycleTickOf, followHits, hitBelongsOn } from '../cycleTracker';
import { OlmCycleTracker } from '../OlmCycleTracker';
import type { GreatOlmPublicState } from '../snapshot';

const olm = (cycleStep: 0 | 1 | 2 | 3, nextStepIn: number | undefined, rightClaw = 'dead') =>
  ({ cycleStep, nextStepIn, head: { state: 'active' }, rightClaw: { state: rightClaw } }) as GreatOlmPublicState;

describe("Olm's cycle tracker", () => {
  it('counts to his actions on 4, 8, 12 and 16', () => {
    expect(cycleTickOf(olm(0, 1))).toBe(3);
    expect(cycleTickOf(olm(1, 4))).toBe(4);
    expect(cycleTickOf(olm(1, 1))).toBe(7);
    expect(cycleTickOf(olm(3, 1))).toBe(15);
    expect(cycleTickOf(olm(0, 4))).toBe(16);
    expect(cycleTickOf(olm(0, 3))).toBe(1);
    expect(cycleTickOf(olm(0, undefined))).toBeNull();
  });

  it('puts a hit after his action in the 4:1 and on it in the 3:0', () => {
    const on = (mageHandUp: boolean) =>
      Array.from({ length: 16 }, (_, index) => index + 1).filter((t) => hitBelongsOn(t, mageHandUp));
    expect(on(false)).toEqual([1, 5, 9, 13]);
    expect(on(true)).toEqual([4, 8, 12, 16]);
  });

  it('keeps the hits of the last cycle, and no delay from eating or a jump in the clock', () => {
    let trail = followHits(null, 20, 20, 4);
    trail = followHits(trail, 21, 25, 5);
    expect(trail.hits).toEqual([{ tick: 21, at: 5 }]);
    expect(followHits(trail, 21, 25, 5)).toBe(trail);
    expect(followHits(trail, 22, 28, 6).hits).toHaveLength(2);
    expect(followHits(followHits(null, 30, 30, 4), 31, 34, 5).hits).toEqual([]);
    expect(followHits(trail, 40, 44, 8).hits).toEqual([]);
  });

  it('says what comes next, and marks a hit off the beat', () => {
    const shown = (state: GreatOlmPublicState, tick: number, nextAttackTick: number) => (
      <OlmCycleTracker state={state} tick={tick} nextAttackTick={nextAttackTick} sceneRect={null} />
    );
    const { rerender } = render(shown(olm(1, 3), 30, 30));
    expect(screen.getByText(/Next:/).textContent).toBe('Next: Nothing in 3');
    rerender(shown(olm(1, 2), 31, 35));
    expect(screen.getByText('6').dataset.hit).toBe('off');
    expect(screen.getByText('5').dataset.target).toBe('true');
    rerender(shown(olm(0, undefined), 32, 35));
    expect(screen.queryByText(/Next:/)).toBeNull();
  });
});
