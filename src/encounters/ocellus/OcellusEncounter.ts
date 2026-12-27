import { z } from 'zod';
import type { NpcActor } from '../../core/actors/NpcActor';
import type { ArenaConfig } from '../../core/arena/ArenaConfig';
import { scheduleNpcAction } from '../../core/combat/npcActionClock';
import { canNpcAttack, resolveAttackRequest } from '../../core/combat/npcAttackRequest';
import { ACTIVE_ENCOUNTER_OUTCOME, type EncounterOutcome } from '../../core/encounters/outcome';
import type { EncounterSnapshot } from '../../core/encounters/snapshot';
import type {
  Encounter,
  EncounterContext,
  EncounterEngineRules,
  EncounterRunStartContext,
  EncounterTickResult,
  EnvironmentalDamage,
  NpcMovementRequest,
} from '../../core/encounters/types';
import { type EncounterGraphicCue, emitEncounterVisual } from '../../core/events/encounterVisual';
import { NPC_OVERHEAD_TEXT_CYCLES } from '../../core/events/types';
import { isArenaFootprintWalkable } from '../../core/npcMovementCollision';
import { isPlayerUnderFootprint, pursuePlayer } from '../../core/npcPursuit';
import { mulberry32 } from '../../core/rng';
import {
  OCELLUS_ACTOR_ID,
  OCELLUS_DEFENCE_FLOOR,
  OCELLUS_MAX_HP,
  OCELLUS_NPC_ID,
  OCELLUS_SIZE,
  OCELLUS_SPOTANIMS,
  ocellusFormulaStats,
} from '../../npcs/ocellus/constants';
import type { Coordinate, MechanicsConfig } from '../../types/simulation';
import { emitOcellusAudio, type OcellusAudioCue } from './audioCues';
import {
  OCELLUS_GROUND_DAMAGE,
  OCELLUS_INSOLENCE,
  OCELLUS_KIND,
  OCELLUS_LEAD_IN_TICKS,
  OCELLUS_MELEE_MAX_HIT,
  OCELLUS_MELEE_PRAYER_PENETRATION,
  OCELLUS_POSITIONS,
  OCELLUS_QUADRANT_ORDER,
  OCELLUS_SEVER_MESSAGE,
  OCELLUS_SPIN,
  OCELLUS_STANDARD_TICKS,
  OCELLUS_SWEEP,
  OCELLUS_SWEEP_TICKS,
  OCELLUS_UNTETHER,
  OCELLUS_VOID_SHOT,
  type OcellusQuadrant,
  ocellusRubbleTick,
  ocellusSpinExplosions,
  ocellusSpinNextAction,
  OCELLUS_DAMAGE_SOURCES as SOURCES,
} from './constants';
import {
  buildOcellusControls,
  OCELLUS_ATTACKS_KEY,
  OCELLUS_CUES_KEY,
  OCELLUS_QUADRANT_KEY,
  type OcellusAttackSet,
  parseOcellusAttacks,
  parseOcellusDestroyed,
} from './controls';
import {
  isUnderOcellus,
  ocellusArena,
  ocellusInsolenceRings,
  ocellusIslandTiles,
  ocellusOrientation,
  ocellusQuadrantAt,
  ocellusSweepDirection,
  ocellusSweepRings,
} from './geometry';
import type { OcellusAction, OcellusGroundPiece, OcellusSpecial } from './snapshot';

const MELEE_PLAN = {
  formulaStyle: 'melee_slash',
  damageType: 'melee',
  attackKind: 'melee_slash',
  impactDelayTicks: 0,
  maxHit: OCELLUS_MELEE_MAX_HIT,
  sourceDeathPolicy: 'cancel-before-impact',
} as const;

type Step = 'standard' | 'sweep' | 'special';
/** R, every cycle of six recordings; W: two standard attacks, a sweep, twice over, then a special. */
const ROTATION: readonly Step[] = ['standard', 'standard', 'sweep', 'standard', 'standard', 'sweep', 'special'];
/** Policy 4: a drill of one attack keeps the two standard attacks before it. */
const SWEEP_DRILL: readonly Step[] = ['standard', 'standard', 'sweep'];
const SPECIAL_DRILL: readonly Step[] = ['standard', 'standard', 'special'];

/** The runs' share of his health held for each quadrant destroyed (W: he moves on at 75%, 50% and 25%). */
const HELD_HEALTH = [1, 0.75, 0.5];

const SPECIAL_LINES: Partial<Record<OcellusSpecial, string>> = { untether: 'Untether...', insolence: 'Insolence...' };

/** Something already set off that lands on a later tick, read against where the player stands then. */
type Pending = { readonly tick: number } & (
  | { readonly kind: 'voidShot' }
  | { readonly kind: 'sweep'; readonly rings: readonly Coordinate[][] }
  | { readonly kind: 'rubble'; readonly tile: Coordinate }
  | { readonly kind: 'poolCatch'; readonly tiles: readonly Coordinate[] }
  | { readonly kind: 'poolHit' }
  | { readonly kind: 'insolence'; readonly rings: readonly Coordinate[][] }
);

const seedsSchema = z.object({ encounterSeed: z.number().int().min(0).max(0xffffffff) }).strict();
const newSeed = (): number => Math.floor(Math.random() * 0x100000000);

const sameTile = (a: Coordinate, b: Coordinate): boolean => a[0] === b[0] && a[1] === b[1];
const holds = (tiles: readonly Coordinate[], tile: Coordinate): boolean => tiles.some((each) => sameTile(each, tile));
const typeless = (source: string, baseDamage: [number, number]): EnvironmentalDamage => ({
  baseDamage,
  attackType: 'typeless',
  source,
});

function onTiles(
  spotAnimId: number,
  rings: readonly (readonly Coordinate[])[],
  delay: (ring: number) => number,
): EncounterGraphicCue[] {
  return rings.flatMap((ring, index) =>
    ring.map((tile) => ({
      spotAnimId,
      target: { kind: 'tile' as const, position: [tile[0], tile[1]] as Coordinate },
      delayCycles: delay(index),
      height: 0,
    })),
  );
}

/**
 * Practice for Ocellus's third phase: him and one tank on one of its first three quadrants, for as long as the learner
 * likes. What a team mate would handle, and moving on to the next quadrant, are left out
 * (docs/encounters/ocellus-policy.md).
 *
 * A tick runs what earlier attacks set off first (`resolveHazards`: the overhead includes this tick's click, the tile
 * is the one the player ended last tick on), then his turn, then the player's step.
 */
export class OcellusEncounter implements Encounter {
  public readonly kind = OCELLUS_KIND;
  readonly runStartMechanicsKeys = [OCELLUS_QUADRANT_KEY, OCELLUS_ATTACKS_KEY] as const;

  private random: () => number;
  private destroyedCount = 0;
  private attacks: OcellusAttackSet = 'rotation';
  private opened = false;
  private step = 0;
  private nextTick = OCELLUS_LEAD_IN_TICKS;
  private specialsStarted = 0;
  private special: { readonly kind: OcellusSpecial; readonly startTick: number } | null = null;
  private lastAction: { readonly kind: OcellusAction; readonly tick: number } | null = null;
  private pending: Pending[] = [];
  private ground: OcellusGroundPiece[] = [];
  private severedTick: number | null = null;
  private erupted = false;
  private facingUntil: number | null = null;

  constructor(private encounterSeed = newSeed()) {
    this.encounterSeed >>>= 0;
    this.random = mulberry32(this.encounterSeed);
  }

  private get quadrant(): OcellusQuadrant {
    return OCELLUS_QUADRANT_ORDER[this.destroyedCount];
  }

  // Run setup.

  configureRunStart(mechanics: Readonly<Partial<MechanicsConfig>>, ctx?: EncounterRunStartContext): void {
    const destroyed = parseOcellusDestroyed(mechanics[OCELLUS_QUADRANT_KEY]);
    this.attacks = parseOcellusAttacks(mechanics[OCELLUS_ATTACKS_KEY]);
    if (destroyed === this.destroyedCount) return;
    this.destroyedCount = destroyed;
    if (!ctx || !this.opened) return;
    ctx.despawnNpc(OCELLUS_ACTOR_ID);
    ctx.placePlayer(this.playerStart(destroyed));
    ctx.spawnNpc(this.createOcellus(ctx.world.getPlayer()?.id ?? null));
  }

  getDefaultPlayerStart(mechanics: Readonly<Partial<MechanicsConfig>>): Coordinate {
    return this.playerStart(parseOcellusDestroyed(mechanics[OCELLUS_QUADRANT_KEY]));
  }

  /** The west end of his south side, the tile the lessons tank from. */
  private playerStart(destroyed: number): Coordinate {
    const [x, y] = OCELLUS_POSITIONS[OCELLUS_QUADRANT_ORDER[destroyed]];
    return [x, y - 1];
  }

  getIntroConfig(): null {
    return null;
  }

  createNpcs(): NpcActor[] {
    this.opened = true;
    return [this.createOcellus('player')];
  }

  private createOcellus(targetId: string | null): NpcActor {
    const position = OCELLUS_POSITIONS[this.quadrant];
    return {
      id: OCELLUS_ACTOR_ID,
      kind: 'npc',
      role: 'boss',
      npcTypeId: OCELLUS_NPC_ID,
      archetypeId: OCELLUS_ACTOR_ID,
      position: [...position],
      previousPosition: [...position],
      size: OCELLUS_SIZE,
      facing: 0,
      alive: true,
      history: new Map(),
      vitals: { hp: this.heldHealth(), maxHp: OCELLUS_MAX_HP },
      formulaStats: ocellusFormulaStats(),
      defenceDrainFloor: OCELLUS_DEFENCE_FLOOR,
      combat: {
        attackSpeed: OCELLUS_STANDARD_TICKS,
        attackRange: 1,
        attackStyle: 'melee',
        targetId,
        nextActionTick: this.nextTick,
        lastAttackTick: null,
        animations: { idle: null, walk: null, run: null, attack: null, death: null },
      },
    };
  }

  /** Policy 1: his health for the quadrant, put back every tick so he never moves on. */
  private heldHealth(): number {
    return Math.floor(OCELLUS_MAX_HP * HELD_HEALTH[this.destroyedCount]);
  }

  reset(seeds?: Record<string, unknown>): void {
    this.encounterSeed = seedsSchema.parse(seeds ?? { encounterSeed: newSeed() }).encounterSeed;
    this.random = mulberry32(this.encounterSeed);
    this.opened = false;
    this.step = 0;
    this.nextTick = OCELLUS_LEAD_IN_TICKS;
    this.specialsStarted = 0;
    this.special = null;
    this.lastAction = null;
    this.pending = [];
    this.ground = [];
    this.severedTick = null;
    this.erupted = false;
    this.facingUntil = null;
  }

  getSeeds(): { encounterSeed: number } {
    return { encounterSeed: this.encounterSeed };
  }

  // What earlier attacks set off.

  resolveHazards(ctx: EncounterContext, mechanics: Partial<MechanicsConfig>): EnvironmentalDamage[] {
    const boss = ctx.world.getNpc(OCELLUS_ACTOR_ID);
    if (!boss?.alive) return [];
    const hits: EnvironmentalDamage[] = [];
    this.ground = this.ground.filter((piece) => ctx.tick < piece.untilTick);
    const under = this.ground.find((piece) => piece.fromTick < ctx.tick && sameTile(piece.tile, ctx.playerPos));
    if (under) hits.push(typeless(under.kind === 'debris' ? SOURCES.debris : SOURCES.crack, OCELLUS_GROUND_DAMAGE));

    const due = this.pending.filter((each) => each.tick === ctx.tick);
    this.pending = this.pending.filter((each) => each.tick > ctx.tick);
    for (const each of due) hits.push(...this.land(each, ctx));

    if (this.special !== null) {
      const at = ctx.tick - this.special.startTick;
      if (this.special.kind === 'spin') hits.push(...this.spinTick(at, boss, ctx, mechanics));
      else if (this.special.kind === 'untether') hits.push(...this.untetherTick(at, boss, ctx));
      else this.insolenceTick(at, boss, ctx);
    }
    return hits;
  }

  private land(due: Pending, ctx: EncounterContext): EnvironmentalDamage[] {
    switch (due.kind) {
      case 'voidShot':
        return [{ baseDamage: [...OCELLUS_VOID_SHOT.damage], attackType: 'magic', source: SOURCES.voidShot }];
      case 'sweep':
        this.show(
          ctx,
          onTiles(OCELLUS_SPOTANIMS.sweep, due.rings, (ring) => 2 * (ring + 1)),
        );
        return holds(due.rings.flat(), ctx.playerPos) ? [typeless(SOURCES.sweep, OCELLUS_SWEEP.damage)] : [];
      case 'rubble':
        this.ground.push({
          kind: 'debris',
          tile: due.tile,
          fromTick: ctx.tick,
          untilTick: ctx.tick + OCELLUS_SPIN.debrisTicks,
        });
        return sameTile(due.tile, ctx.playerPos) ? [typeless(SOURCES.rubble, OCELLUS_SPIN.rubbleDamage)] : [];
      case 'poolCatch':
        if (holds(due.tiles, ctx.playerPos)) this.pending.push({ tick: ctx.tick + 1, kind: 'poolHit' });
        return [];
      case 'poolHit':
        return [typeless(SOURCES.pool, OCELLUS_UNTETHER.poolDamage)];
      case 'insolence': {
        this.show(
          ctx,
          onTiles(OCELLUS_SPOTANIMS.insolence, due.rings, (ring) => 2 * (ring + 2)),
        );
        due.rings.forEach((ring, index) => {
          for (const tile of ring) {
            this.ground.push({
              kind: index === due.rings.length - 1 ? 'crackEnd' : 'crack',
              tile,
              fromTick: ctx.tick,
              untilTick: ctx.tick + OCELLUS_INSOLENCE.crackTicks,
            });
          }
        });
        return holds(due.rings.flat(), ctx.playerPos) ? [typeless(SOURCES.insolence, OCELLUS_INSOLENCE.damage)] : [];
      }
    }
  }

  private spinTick(
    at: number,
    boss: NpcActor,
    ctx: EncounterContext,
    mechanics: Partial<MechanicsConfig>,
  ): EnvironmentalDamage[] {
    const explosions = ocellusSpinExplosions(this.destroyedCount);
    const last = explosions[explosions.length - 1];
    // Each carries its explosion's sound (12540). The pulse is as long as the gap between two.
    if (explosions.includes(at)) this.clip(ctx, at === last ? 'spinEnd' : 'spinPulse');
    if (at === ocellusRubbleTick(this.destroyedCount) && this.onHisIsland(ctx.playerPos)) {
      const tile: Coordinate = [...ctx.playerPos];
      this.show(
        ctx,
        onTiles(OCELLUS_SPOTANIMS.rubble, [[tile]], () => 0),
      );
      emitOcellusAudio(ctx.tickEvents, 'rubble', tile);
      this.pending.push({ tick: ctx.tick + OCELLUS_SPIN.rubbleLandTicks, kind: 'rubble', tile });
    }

    const cues = mechanics[OCELLUS_CUES_KEY] === true;
    if (explosions.includes(at + OCELLUS_SPIN.flashBefore)) {
      const flash = at + OCELLUS_SPIN.flashBefore === last ? OCELLUS_SPOTANIMS.spinBurst : OCELLUS_SPOTANIMS.spinCharge;
      this.show(ctx, [this.onBoss(flash, boss)]);
      emitOcellusAudio(ctx.tickEvents, 'spinFlash');
      if (cues) this.practiceCue(ctx, 'OFF', 'prayerOff');
    }
    if (explosions.includes(at + OCELLUS_SPIN.checkBefore)) {
      if (ctx.world.getPlayer()?.activePrayer && this.onHisIsland(ctx.playerPos)) {
        this.severedTick = ctx.tick;
        ctx.setProtectionPrayer?.(null);
        ctx.tickEvents.emit({
          type: 'game_message',
          kind: 'game',
          segments: [{ text: OCELLUS_SEVER_MESSAGE, color: '#ff3045' }],
        });
      }
      if (cues) this.practiceCue(ctx, 'ON', 'prayerOn');
    }

    const exploding = explosions.includes(at);
    if (!this.onHisIsland(ctx.playerPos) || (at !== OCELLUS_SPIN.hitTick && !exploding)) return [];
    // Severed the tick before, he hits whatever prayer went on since (W: "forcing them to take a hit").
    if (exploding && this.severedTick === ctx.tick - OCELLUS_SPIN.checkBefore) {
      return [typeless(SOURCES.spinSevered, OCELLUS_SPIN.damage)];
    }
    return [{ baseDamage: OCELLUS_SPIN.damage, attackType: 'melee', source: SOURCES.spin }];
  }

  private untetherTick(at: number, boss: NpcActor, ctx: EncounterContext): EnvironmentalDamage[] {
    const timing = OCELLUS_UNTETHER;
    const player = ctx.world.getPlayer();
    if (at === timing.floatFrom) {
      this.clip(ctx, 'untetherFloat');
      boss.formulaStats = { ...boss.formulaStats, defensive: ocellusFormulaStats(true).defensive } as NonNullable<
        NpcActor['formulaStats']
      >;
    }
    if (timing.castTicks.some((tick) => tick === at) && player) {
      const target = {
        kind: 'actor' as const,
        actorId: player.id,
        size: 1,
        position: [...ctx.playerPos] as Coordinate,
      };
      const tiles = this.poolTiles(ctx.playerPos);
      this.show(ctx, [
        { spotAnimId: OCELLUS_SPOTANIMS.untetherCast, target, delayCycles: 0, height: 0 },
        { spotAnimId: OCELLUS_SPOTANIMS.untetherCastWith, target, delayCycles: 0, height: 0 },
        ...onTiles(OCELLUS_SPOTANIMS.pool, [tiles], () => 0),
      ]);
      emitOcellusAudio(ctx.tickEvents, 'untetherCast');
      this.pending.push({ tick: ctx.tick + timing.poolCatchTicks, kind: 'poolCatch', tiles });
    }
    if (at === timing.markTick) this.show(ctx, [this.onBoss(OCELLUS_SPOTANIMS.untetherMark, boss)]);
    if (at === timing.glowTick) {
      this.show(
        ctx,
        onTiles(OCELLUS_SPOTANIMS.untetherGlow, [[[boss.position[0] + 1, boss.position[1] + 1]]], () => 0),
      );
      emitOcellusAudio(ctx.tickEvents, 'untetherGlow');
    }
    const under = isUnderOcellus(boss.position, ctx.playerPos);
    if (at === timing.eruptionTick) {
      this.clip(ctx, 'untetherSlam');
      boss.formulaStats = { ...boss.formulaStats, defensive: ocellusFormulaStats().defensive } as NonNullable<
        NpcActor['formulaStats']
      >;
      this.erupted = !under;
      return under ? [] : [typeless(SOURCES.eruption, timing.eruptionDamage)];
    }
    if (at === timing.slamTick && under) {
      const [low, high] = timing.slamDamage;
      return [typeless(SOURCES.slam, this.erupted ? [Math.floor(low / 2), Math.floor(high / 2)] : [low, high])];
    }
    if (timing.castTicks.some((tick) => tick + timing.magicAfterCast === at)) {
      return [{ baseDamage: timing.magicDamage, attackType: 'magic', source: SOURCES.untetherMagic }];
    }
    return [];
  }

  /** R: 12 to 14 pools a burst, one of them on the player. The rest are drawn over the island (policy 6). */
  private poolTiles(player: Coordinate): Coordinate[] {
    const floor = ocellusIslandTiles(this.quadrant).filter((tile) => !sameTile(tile, player));
    const tiles: Coordinate[] = this.onHisIsland(player) ? [[...player]] : [];
    while (tiles.length < OCELLUS_UNTETHER.poolCount) {
      tiles.push(...floor.splice(Math.floor(this.random() * floor.length), 1));
    }
    return tiles;
  }

  private insolenceTick(at: number, boss: NpcActor, ctx: EncounterContext): void {
    if (!OCELLUS_INSOLENCE.swingTicks.some((tick) => tick === at)) return;
    this.clip(ctx, 'insolence');
    const { position } = boss;
    this.face(boss, ctx.playerPos[0] - position[0] - 1, ctx.playerPos[1] - position[1] - 1, ctx.tick + 4);
    this.pending.push({
      tick: ctx.tick + OCELLUS_INSOLENCE.hitTicks,
      kind: 'insolence',
      rings: ocellusInsolenceRings(position, ctx.playerPos, this.quadrant),
    });
  }

  // His turn.

  moveNpc(actor: NpcActor, ctx: EncounterContext): Iterable<NpcMovementRequest> {
    if (this.facingUntil !== null && ctx.tick >= this.facingUntil) {
      this.facingUntil = null;
      delete actor.lockedFacing;
    }
    const player = ctx.world.getPlayer();
    if (actor.id !== OCELLUS_ACTOR_ID || !player?.alive || ctx.tick >= this.nextTick || this.special !== null)
      return [];
    if (this.lastAction?.kind === 'sweep' && ctx.tick < this.lastAction.tick + OCELLUS_SWEEP.holdTicks) return [];
    if (!isPlayerUnderFootprint(actor.position, OCELLUS_SIZE, ctx.playerPos) && this.canReach(actor, ctx)) return [];
    return pursuePlayer(actor, ctx.playerPos, this.random, {
      size: OCELLUS_SIZE,
      maxSpeed: 1,
      canOccupy: isArenaFootprintWalkable,
      underFootprint: 'random-cardinal',
      unreachable: 'nearest-reachable',
    });
  }

  private canReach(boss: NpcActor, ctx: EncounterContext): boolean {
    const player = ctx.world.getPlayer();
    return player !== undefined && player !== null && canNpcAttack(boss, player, MELEE_PLAN);
  }

  processNpcTick(actor: NpcActor, ctx: EncounterContext): EncounterTickResult {
    const nothing: EncounterTickResult = { environmentalDamages: [] };
    const player = ctx.world.getPlayer();
    if (actor.id !== OCELLUS_ACTOR_ID || !player?.alive || ctx.tick < this.nextTick) return nothing;
    this.special = null;
    const rotation = this.rotation();
    const step = rotation[this.step];
    this.step = (this.step + 1) % rotation.length;
    actor.combat.lastAttackTick = ctx.tick;

    if (step === 'special') {
      this.startSpecial(actor, ctx);
      return nothing;
    }
    if (step === 'sweep') {
      this.act('sweep', actor, ctx.tick, OCELLUS_SWEEP_TICKS);
      const direction = ocellusSweepDirection(actor.position, ctx.playerPos);
      this.face(actor, direction[0], direction[1], ctx.tick + OCELLUS_SWEEP.holdTicks);
      this.clip(ctx, 'sweep');
      emitOcellusAudio(ctx.tickEvents, 'sweep');
      this.pending.push({
        tick: ctx.tick + OCELLUS_SWEEP.hitTicks,
        kind: 'sweep',
        rings: ocellusSweepRings(actor.position, direction, this.quadrant),
      });
      return nothing;
    }
    if (this.canReach(actor, ctx)) {
      this.act('melee', actor, ctx.tick, OCELLUS_STANDARD_TICKS);
      this.clip(ctx, 'melee');
      const attack = resolveAttackRequest({ attacker: actor, target: player, plan: MELEE_PLAN, random: this.random });
      if (!attack) throw new TypeError('Missing formula stats for Ocellus or the player');
      const prayerReduction = { type: 'reduce', value: OCELLUS_MELEE_PRAYER_PENETRATION } as const;
      return { environmentalDamages: [], npcAttacks: [{ ...attack, prayerReduction }] };
    }
    this.act('voidShot', actor, ctx.tick, OCELLUS_STANDARD_TICKS);
    this.castVoidShot(actor, ctx);
    return nothing;
  }

  private rotation(): readonly Step[] {
    if (this.attacks === 'rotation') return ROTATION;
    return this.attacks === 'sweep' ? SWEEP_DRILL : SPECIAL_DRILL;
  }

  private act(kind: OcellusAction, boss: NpcActor, tick: number, interval: number): void {
    this.lastAction = { kind, tick };
    this.nextTick = tick + interval;
    scheduleNpcAction(boss.combat, tick, interval);
  }

  private castVoidShot(boss: NpcActor, ctx: EncounterContext): void {
    const player = ctx.world.getPlayer();
    if (!player) return;
    const shot = OCELLUS_VOID_SHOT;
    emitEncounterVisual(ctx.tickEvents, {
      animations: [{ actorId: OCELLUS_ACTOR_ID, clipId: 'voidShot', delayCycles: 0 }],
      graphics: [this.onBoss(OCELLUS_SPOTANIMS.voidShotCast, boss, shot.castCycles)],
      projectiles: [
        {
          spotAnimId: OCELLUS_SPOTANIMS.voidShot,
          sourcePosition: [boss.position[0] + 1.5, boss.position[1] + 1.5],
          target: { kind: 'actor', actorId: player.id, size: 1, position: [...ctx.playerPos] },
          startDelayCycles: shot.startCycles,
          endDelayCycles: shot.endCycles,
          slope: shot.slope,
          startOffset: 0,
          startHeight: shot.startHeight,
          endHeight: shot.endHeight,
        },
      ],
    });
    emitOcellusAudio(ctx.tickEvents, 'voidShot');
    this.pending.push({ tick: ctx.tick + shot.hitTicks, kind: 'voidShot' });
  }

  /** The special due after `started` of them. */
  private specialAt(started: number): OcellusSpecial {
    if (this.attacks === 'spin' || this.attacks === 'untether' || this.attacks === 'insolence') return this.attacks;
    if (started % 2 === 0) return 'spin';
    // R (6 of 6): Untether is the first quadrant's first other special, Insolence every later one's; then in turn.
    const other = Math.floor(started / 2) + (this.destroyedCount === 0 ? 0 : 1);
    return other % 2 === 0 ? 'untether' : 'insolence';
  }

  private startSpecial(boss: NpcActor, ctx: EncounterContext): void {
    const kind = this.specialAt(this.specialsStarted++);
    this.special = { kind, startTick: ctx.tick };
    this.erupted = false;
    const line = SPECIAL_LINES[kind];
    if (line !== undefined) {
      ctx.tickEvents.emit({
        type: 'overhead_text',
        anchor: { kind: 'actor', actorId: OCELLUS_ACTOR_ID },
        overheadText: line,
        durationCycles: NPC_OVERHEAD_TEXT_CYCLES,
      });
      ctx.tickEvents.emit({ type: 'game_message', kind: 'game', segments: [{ text: `Ocellus: ${line}` }] });
    }
    if (kind === 'spin') {
      this.act(kind, boss, ctx.tick, ocellusSpinNextAction(this.destroyedCount));
      this.clip(ctx, 'spin');
      this.show(ctx, [this.onBoss(OCELLUS_SPOTANIMS.spin, boss)]);
      emitOcellusAudio(ctx.tickEvents, 'spinStart');
    } else if (kind === 'untether') {
      this.act(kind, boss, ctx.tick, OCELLUS_UNTETHER.nextAction);
      this.clip(ctx, 'untether');
    } else {
      this.act(kind, boss, ctx.tick, OCELLUS_INSOLENCE.nextAction);
    }
  }

  processPostTick(ctx: EncounterContext): EnvironmentalDamage[] {
    const boss = ctx.world.getNpc(OCELLUS_ACTOR_ID);
    if (boss?.alive) boss.vitals.hp = this.heldHealth();
    return [];
  }

  // Drawing and sound.

  private onHisIsland(tile: Coordinate): boolean {
    return ocellusQuadrantAt(tile) === this.quadrant;
  }

  private onBoss(spotAnimId: number, boss: NpcActor, delayCycles = 0): EncounterGraphicCue {
    return {
      spotAnimId,
      target: { kind: 'actor', actorId: boss.id, size: OCELLUS_SIZE, position: [...boss.position] },
      delayCycles,
      height: 0,
    };
  }

  private show(ctx: EncounterContext, graphics: readonly EncounterGraphicCue[]): void {
    emitEncounterVisual(ctx.tickEvents, { animations: [], projectiles: [], graphics });
  }

  private clip(ctx: EncounterContext, clipId: string): void {
    emitEncounterVisual(ctx.tickEvents, {
      animations: [{ actorId: OCELLUS_ACTOR_ID, clipId, delayCycles: 0 }],
      projectiles: [],
      graphics: [],
    });
  }

  private face(boss: NpcActor, dx: number, dy: number, untilTick: number): void {
    boss.lockedFacing = ocellusOrientation(dx, dy);
    this.facingUntil = untilTick;
  }

  private practiceCue(ctx: EncounterContext, text: string, cue: OcellusAudioCue): void {
    ctx.tickEvents.emit({
      type: 'overhead_text',
      anchor: { kind: 'actor', actorId: OCELLUS_ACTOR_ID },
      overheadText: text,
      overheadTextColor: cue === 'prayerOff' ? '#ff5cff' : '#5cff7a',
      durationCycles: 30,
    });
    emitOcellusAudio(ctx.tickEvents, cue);
  }

  // What the engine and the scene read.

  getSnapshot(ctx: { readonly tick: number }): EncounterSnapshot {
    const rotation = this.rotation();
    const step = rotation[this.step];
    const { special } = this;
    const at = special === null ? -1 : ctx.tick - special.startTick;
    return {
      kind: OCELLUS_KIND,
      state: {
        quadrant: this.quadrant,
        destroyed: OCELLUS_QUADRANT_ORDER.slice(0, this.destroyedCount),
        lastAction: this.lastAction && { ...this.lastAction },
        next: { kind: step === 'special' ? this.specialAt(this.specialsStarted) : step, tick: this.nextTick },
        special: special && { ...special },
        airborne: this.isAirborne(at),
        severedTick: this.severedTick,
      },
      visuals: {
        ground: this.ground.map((piece) => ({ ...piece, tile: [...piece.tile] as Coordinate })),
        rubble: this.pending.flatMap((each) =>
          each.kind === 'rubble' ? [{ tile: [...each.tile] as Coordinate, landTick: each.tick }] : [],
        ),
        pools: this.pending.flatMap((each) =>
          each.kind === 'poolCatch'
            ? [{ tiles: each.tiles.map((tile) => [...tile] as Coordinate), catchTick: each.tick }]
            : [],
        ),
      },
    };
  }

  private isAirborne(at: number): boolean {
    return this.special?.kind === 'untether' && at >= OCELLUS_UNTETHER.floatFrom && at < OCELLUS_UNTETHER.floatUntil;
  }

  getEngineRules(): EncounterEngineRules {
    return {
      multiCombat: true,
      // W, Untether: "becoming immune to melee attacks".
      validateAttack: (kind, _targetId, ctx) =>
        kind.startsWith('melee') && this.special !== null && this.isAirborne(ctx.tick - this.special.startTick)
          ? false
          : null,
    };
  }

  getOutcome(): EncounterOutcome {
    return ACTIVE_ENCOUNTER_OUTCOME;
  }

  getDefaultMechanicsConfig(): Partial<MechanicsConfig> {
    return buildOcellusControls().defaultMechanicsConfig;
  }

  getArenaConfig(): ArenaConfig {
    const walkable = OCELLUS_QUADRANT_ORDER.flatMap(ocellusIslandTiles).map(([x, y]) => `${x},${y}`);
    return {
      bounds: { minX: 19, maxX: 43, minY: 29, maxY: 52, width: 25, height: 24 },
      walkableTiles: new Set(walkable),
      collisionMap: null,
    };
  }

  refineArenaConfig(base: ArenaConfig): ArenaConfig {
    return ocellusArena(base);
  }

  getNpcDamageSourceLabel(): string {
    return SOURCES.melee;
  }
}
