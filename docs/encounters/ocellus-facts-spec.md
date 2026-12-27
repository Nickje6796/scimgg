# Ocellus phase 3 facts

What the third phase of Ocellus (The Fractured Archive) is built on. The constants are in
`src/encounters/ocellus/constants.ts` and `src/npcs/ocellus/constants.ts`.

## Sources

- **W**: the OSRS Wiki, read on 2026-12-25:
  [Ocellus](https://oldschool.runescape.wiki/w/Ocellus?oldid=15422202) and
  [The Fractured Archive/Strategies](https://oldschool.runescape.wiki/w/The_Fractured_Archive/Strategies?oldid=15441574).
- **C**: the pinned cache (`scripts/pinnedCache.ts`): NPC 16677, its animations and their frame sounds, graphics and
  objects.
- **R**: timings measured from public encounter recordings (outside.wiki) by the OpenScim project, as written in its
  notes (MIT OR Apache-2.0). The recordings were not read again here, so an R fact rests on those notes. No code was
  copied.
- **R2**: two public recordings on outside.wiki, read on 2026-12-26 for his sounds and sweeps (fights
  `ajJJnsqeCxpOj-7OS8o8zQ` and `M0EqOD-w8Xk-O3E60wP5ww`): 37 sweeps, 9 Void Spins, 4 Untethers.

## Rotation

- W, R: two standard attacks and a sweep, twice, then a special. The specials are Void Spin, Untether, Void Spin,
  Insolence.
- W: a quadrant falls at 75%, 50% and 25% health.
- W, R: the next action comes 3 ticks after a standard attack and 4 after a sweep.
- W: a melee hit in range, or a void shot when out of range. Protect from Magic blocks the shot.

## Sweep

- W: the tank keeps him facing diagonally and walks one tile.
- W: attacks from directly opposite the tank, on the line through his middle, deal 10% more damage. Not during Untether.
- Swept at a corner, the tile straight back from the tank's is outside the three-wide band.
- R2: in 31 of 37 sweeps the tank steps one tile straight back for exactly one tick, out as he swings and in again on
  the next. He stands where he stood through the three ticks after the swing in 36 of 37.
- R: he faces the tile the player ended the last tick on. It hits a tick after the swing, three tiles wide.

## Void Spin

- W: Protect from Melee for the first spin, prayer off by the purple flash, Protect from Melee back on as the sawblade
  forms. A prayer left on is disabled and the explosion hits.
- W: one explosion on the first quadrant, two on the second, three on the third.
- R: from the start of the spin, the spin hits on tick 1 and the explosions on ticks 5, 8 and 11. The flash shows two
  ticks before an explosion and the sawblade one tick before.
- So a click during the flash turns the prayer off in time, and a click on the next tick turns it back on in time.
- R: rubble falls on the tile the player stood on, five ticks after it shows, and leaves debris for 21 ticks.

## Untether

- W: he floats, cannot be hit with melee, and throws magic. The ground erupts everywhere but under him, then he slams
  down.
- R: magic every 4 ticks from tick 10 to 22, the eruption on tick 29, the slam on tick 30.

## Insolence

- W: three swings, up to 45 damage, each leaving cracks that hurt.
- R: swings on ticks 2, 7 and 12, each landing 3 ticks later, along the line from him to the player.

## Sounds

R2: what the server sends beside his animations' own sounds, each time, to the player. `+n` is the delay in cycles.

- Sweep: 12536 +15, on the swing. Void shot: 12633 +25.
- Void Spin: 12561 +32, 12562 +88 and 12563 +100 as it starts (9 of 9); 12565 +3, 12564 +6 and 12560 +58 on every purple
  flash (19 of 19). His animation's 12540 sounds at every explosion, the middle one of three too.
- Untether: 12530, 12633 +25 and 12529 +90 on each of the four bursts; 12628, 12626, 12627 +90 and 12629 +110 on the glow.
