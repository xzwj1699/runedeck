import { describe, expect, it } from 'vitest';
import { allCards } from '../cards/catalog';
import { canFuse, canImprint, fuseCards, imprintCard } from '../cards/fusion';
import { sigilIds } from '../cards/sigils';
import { copyCard } from '../cards/types';
import { createEncounter, type EncounterRank } from '../combat/enemies/encounters';
import { freeStep, freeStepTargets } from '../combat/freeStep';
import { endTurn, playCard, validTargets } from '../combat/resolver';
import { createCombat, HAND_CAP, type CombatState } from '../combat/state';
import { inBounds } from '../grid';
import { heroes } from '../heroes';
import { PRNG } from '../prng';
import { relicPool } from '../relics/catalog';
import { tileNames } from '../terrain';
import type { CombatEvent, Pos, Tile, Unit } from '../types';

const ranks: EncounterRank[] = ['battle', 'elite', 'boss'];
const tiles = Object.keys(tileNames) as Tile[];
const allRelics = relicPool();
const turnGoal = 5_000;

function encounter(id: number): CombatState {
  const rng = new PRNG(Math.imul(id + 1, 0x9e3779b1));
  const hero = heroes[id % heroes.length];
  const unit: Unit = {
    id: 'hero', templateId: hero.id, kind: 'hero', name: hero.name, pos: { x: 1, y: 1 },
    hp: hero.maxHp, maxHp: hero.maxHp, block: 0,
  };
  const act = 1 + Math.floor(id / heroes.length) % 3, rank = ranks[Math.floor(id / 9) % ranks.length];
  const spawn = createEncounter(rng, act, rng.nextInt(12), rank);
  const pool = rng.shuffle(allCards.filter(card => card.hero === hero.id || card.hero === 'neutral'));
  const deck = [...hero.starterDeck(), ...pool.slice(0, 8).map(copyCard)];
  for (let i = 0; i < 6; i++) {
    const sigil = rng.pick(sigilIds);
    if (canImprint(deck[i], sigil)) deck[i] = imprintCard(deck[i], sigil);
  }
  const candidates = deck.filter(card => canFuse(card, card));
  deck.push(fuseCards(rng.pick(candidates), rng.pick(candidates)));
  const relics = [hero.starterRelic, ...rng.shuffle([...allRelics]).slice(0, 3).map(r => r.id)];
  return createCombat(rng.nextU32(), {
    hero: unit, deck, relics, enemies: spawn.enemies, tiles: spawn.tiles.map(t => rng.chance(.5) ? rng.pick(tiles) : t),
    collisionMultiplier: rng.chance(.25) ? 2 : 1,
  });
}

type Action = { index: number; pos: Pos; card: string } | { step:Pos } | 'end';
interface TurnRecord { actions: Action[]; snapshot: string }
interface Coverage { plays: number; fused: number; summons: number; reactions: Set<string>; sigils: Set<string>; maxEvents: number }

function assertBoard(state: CombatState): void {
  if (state.tiles.length !== 15 || state.hand.length > HAND_CAP || state.energy < 0) throw new Error('Illegal board or resources');
  const occupied = new Set<number>();
  for (const unit of state.units) {
    if (!inBounds(unit.pos) || unit.hp < 0 || unit.hp > unit.maxHp || unit.block < 0) throw new Error('Invalid unit ' + unit.id);
    if (unit.hp <= 0) continue;
    const tile = unit.pos.y * 5 + unit.pos.x;
    if (occupied.has(tile)) throw new Error('Two living units share tile ' + tile);
    occupied.add(tile);
  }
}

/** Abort excessive event emission while the trigger chain is still executing. */
function guardLog(state: CombatState): () => void {
  let start = state.log.length;
  Object.defineProperty(state.log, 'push', {
    value(...events: CombatEvent[]) {
      if (state.log.length + events.length - start > 512) throw new Error('A single action exceeded 512 events');
      return Array.prototype.push.apply(state.log, events);
    },
  });
  return () => { start = state.log.length; };
}

function snapshot(state: CombatState): string {
  // The replacer also sees card amounts, statuses, RNG, intent ranges, and every numeric field in past events.
  return JSON.stringify(state, (_, value: unknown) => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Non-finite simulation number');
    if (typeof value === 'object' && value && 'x' in value && 'y' in value &&
      (typeof value.x !== 'number' || typeof value.y !== 'number' || !inBounds({ x: value.x, y: value.y }))) {
      throw new Error('Out-of-bounds position in state or combat log');
    }
    return value;
  });
}

function randomAction(state: CombatState, rng: PRNG): Action {
  const steps=freeStepTargets(state);
  if (steps.length && rng.chance(.24)) return {step:{...rng.pick(steps)}};
  if (rng.chance(.18)) return 'end';
  const playable = state.hand.map((card, index) => ({ card, index, targets: validTargets(state, index) }))
    .filter(move => move.targets.length);
  if (!playable.length) return 'end';
  const { card, index, targets } = rng.pick(playable);
  return { index, card: card.id, pos: { ...rng.pick(targets) } };
}

function perform(state: CombatState, action: Action, reset: () => void, coverage?: Coverage): void {
  reset();
  const start = state.log.length;
  if (action === 'end') {
    const turn = state.turn;
    endTurn(state);
    if (state.outcome === 'active' && state.turn !== turn + 1) throw new Error('End turn did not advance');
  } else if ('step' in action) {
    if (!freeStep(state,action.step)) throw new Error('Illegal recorded tactical step');
  } else {
    const card = state.hand[action.index];
    if (card?.id !== action.card || !playCard(state, action.index, action.pos)) throw new Error('Illegal recorded card play');
    if (coverage) {
      coverage.plays++;
      if (card.fusedFrom) coverage.fused++;
      card.sigils.forEach(mark => coverage.sigils.add(mark));
    }
  }
  assertBoard(state);
  if (coverage) {
    coverage.maxEvents = Math.max(coverage.maxEvents, state.log.length - start);
    for (const event of state.log.slice(start)) {
      if (event.kind === 'summon') coverage.summons++;
      if (event.kind === 'reaction' && event.detail) coverage.reactions.add(event.detail);
    }
  }
}

describe('combat chaos and replay', () => {
  it('resolves 5,000 live enemy/turn phases and independently replays every card, state and log', () => {
    const coverage: Coverage = { plays: 0, fused: 0, summons: 0, reactions: new Set(), sigils: new Set(), maxEvents: 0 };
    let completedTurns = 0;
    for (let id = 0; completedTurns < turnGoal; id++) {
      const rng = new PRNG(id ^ 0x704ac592);
      const live = encounter(id), reset = guardLog(live), history: TurnRecord[] = [];
      while (live.outcome === 'active' && completedTurns < turnGoal) {
        if (history.length >= 150) throw new Error('Encounter did not reach a terminal result within 150 turns: ' + id);
        const actions: Action[] = [];
        while (live.outcome === 'active') {
          if (actions.length > 32) throw new Error('Possible unbounded card cycle in encounter ' + id);
          const action = randomAction(live, rng);
          actions.push(action);
          perform(live, action, reset, coverage);
          if (action === 'end') { completedTurns++; break; }
        }
        history.push({ actions, snapshot: snapshot(live) });
      }
      const replay = encounter(id), resetReplay = guardLog(replay);
      for (const [index, turn] of history.entries()) {
        for (const action of turn.actions) perform(replay, action, resetReplay);
        // Compare the full snapshot including log ordering. Never clone live state to initialize replay.
        if (JSON.stringify(replay) !== turn.snapshot) throw new Error('Replay diverged: encounter ' + id + ' turn ' + (index + 1));
      }
    }
    console.info('Chaos audit', { completedTurns, plays: coverage.plays, fused: coverage.fused, summons: coverage.summons,
      maxEventsPerAction: coverage.maxEvents, reactions: coverage.reactions.size, sigils: coverage.sigils.size });
    expect(completedTurns).toBe(turnGoal);
    expect(coverage.plays).toBeGreaterThan(turnGoal);
    expect(coverage.fused).toBeGreaterThan(100);
    expect(coverage.summons).toBeGreaterThan(100);
    expect(coverage.reactions.size).toBe(5);
    expect(coverage.sigils.size).toBe(12);
    expect(coverage.maxEvents).toBeLessThanOrEqual(512);
  }, 20_000);
});
