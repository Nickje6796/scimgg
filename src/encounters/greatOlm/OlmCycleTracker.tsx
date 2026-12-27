import { useRef } from 'react';
import type { Rect } from '../../layout/osrsClientLayout';
import { CYCLE_LENGTH, CYCLE_STEPS, cycleTickOf, followHits, type HitTrail, hitBelongsOn } from './cycleTracker';
import './OlmCycleTracker.css';
import type { GreatOlmPublicState } from './snapshot';

/** Clear of the boss's health bar at the top of the scene. */
const BELOW_HEALTH_BAR = 52;
const TICKS = Array.from({ length: CYCLE_LENGTH }, (_, index) => index + 1);

/**
 * Where Olm is in his cycle, as a row of 16 ticks: what he does on 4, 8, 12 and 16, the ticks a hit belongs on
 * (outlined), and the player's own last hits, on or off the beat. An aid the player turns on; it reads the
 * fight and changes nothing in it.
 */
export function OlmCycleTracker({
  state,
  tick,
  nextAttackTick,
  sceneRect,
}: {
  state: GreatOlmPublicState;
  tick: number;
  nextAttackTick: number;
  sceneRect: Rect | null;
}) {
  const trail = useRef<HitTrail | null>(null);
  const now = cycleTickOf(state);
  trail.current = followHits(trail.current, tick, nextAttackTick, now);
  if (now === null || state.head.state !== 'active') return null;
  const mageHandUp = state.rightClaw.state === 'active';
  // With the hands gone a shot has no beat of his to fall on: only the player's own are marked.
  const headPhase = state.phase === 'head';
  const hits = new Set(trail.current.hits.map((hit) => hit.at));
  const step = Math.floor((now % CYCLE_LENGTH) / CYCLE_STEPS.length);
  const next = CYCLE_STEPS[step];
  const wait = 4 - (now % 4);
  return (
    <section
      className="olm-cycle"
      aria-label="Olm's cycle"
      style={
        sceneRect === null
          ? undefined
          : { left: sceneRect.x + sceneRect.width / 2, top: sceneRect.y + BELOW_HEALTH_BAR }
      }
    >
      <p className="olm-cycle__next">
        Next: <b>{next}</b> in {wait}
      </p>
      <div className="olm-cycle__cells">
        {TICKS.map((t) => {
          const belongs = !headPhase && hitBelongsOn(t, mageHandUp);
          return (
            <span
              key={t}
              className="olm-cycle__cell"
              data-now={t === now || undefined}
              data-acts={t % 4 === 0 || undefined}
              data-target={belongs || undefined}
              data-hit={hits.has(t) ? (belongs || headPhase ? 'on' : 'off') : undefined}
            >
              {t}
            </span>
          );
        })}
      </div>
      <div className="olm-cycle__steps" aria-hidden="true">
        {CYCLE_STEPS.map((name, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the four steps are fixed positions.
          <span key={index} data-next={index === step || undefined}>
            {name}
          </span>
        ))}
      </div>
    </section>
  );
}
