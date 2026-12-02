import { describe, expect, it } from 'vitest';
import { allCards } from '../cards/catalog';
import { canFuse, canImprint, elevateCard, fuseCards, imprintCard } from '../cards/fusion';
import { rangeNames } from '../cards/range';
import { resonances, type ResonanceId } from '../cards/resonances';
import { sigilIds } from '../cards/sigils';
import { copyCard, type Card, type CardRange } from '../cards/types';
import { enemies } from '../combat/enemies/catalog';
import { createEncounter, type EncounterRank } from '../combat/enemies/encounters';
import { freeStepTargets,stepsToReach } from '../combat/freeStep';
import { validTargets } from '../combat/resolver';
import { createCombat, getHero, HAND_CAP, type CombatState } from '../combat/state';
import { beltCapacity, charms, isCharmId } from '../charms/catalog';
import type { CombatInput } from '../combat/input';
import { auditCounters, beltAction, ChaosReplay, chooseReset, increment } from './chaosReplay';
import { inBounds } from '../grid';
import { heroes } from '../heroes';
import { PRNG } from '../prng';
import { relicPool } from '../relics/catalog';
import { tileNames } from '../terrain';
import type { CombatEvent, Tile, Unit } from '../types';
import { recipeAction, recipeEncounter, scriptedRecipes } from './resonanceScenarios';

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
  const hidden = id % 31 === 30;
  const act = hidden ? 4 : 1 + Math.floor(id / heroes.length) % 3;
  const rank = hidden ? 'boss' : ranks[Math.floor(id / (heroes.length * 3)) % ranks.length];
  const spawn = createEncounter(rng, act, rng.nextInt(12), rank);
  const pool = rng.shuffle(allCards.filter(card => card.hero === hero.id || card.hero === 'neutral'));
  const deck = [...hero.starterDeck(), ...pool.slice(0, 8).map(copyCard)];
  for (let i = 0; i < 6; i++) {
    const sigil = rng.pick(sigilIds);
    if (canImprint(deck[i], sigil)) deck[i] = imprintCard(deck[i], sigil);
  }
  const candidates = deck.filter(card => canFuse(card, card));
  const hybrid=fuseCards(rng.pick(candidates), rng.pick(candidates));
  deck.push(Math.floor(id/3)%5===0 ? elevateCard(hybrid) : hybrid);
  const relics = [hero.starterRelic, ...rng.shuffle([...allRelics]).slice(0, 3).map(r => r.id)];
  const beltRng = new PRNG(id ^ 0xe71759c1);
  const belt = beltRng.shuffle(charms.map(c=>c.id)).slice(0,beltCapacity(relics));
  return createCombat(rng.nextU32(), {
    hero: unit, deck, relics, belt, enemies: spawn.enemies, tiles: spawn.tiles.map(t => rng.chance(.5) ? rng.pick(tiles) : t),
    collisionMultiplier: rng.chance(.25) ? 2 : 1,
  });
}

interface Coverage {
  plays: number; fused: number; mythicPlays:number; steps:number; backstabs:number; summons: number; maxEvents: number;
  shadows:Map<string,number>;
  ranges:Map<CardRange,number>; ordinary:Map<ResonanceId,number>; mythic:Map<ResonanceId,number>;
  reactions: Set<string>; sigils: Set<string>; stepHeroes:Set<string>; backstabHeroes:Set<string>;
}

function assertBoard(state: CombatState): void {
  const legalValue = (n:number) => Number.isSafeInteger(n) && n>=0;
  if (state.tiles.length !== 15 || state.hand.length > HAND_CAP || !legalValue(state.energy) ||
    !legalValue(state.freeSteps)) throw new Error('Illegal board or resources');
  const occupied = new Set<number>();
  for (const unit of state.units) {
    if (!inBounds(unit.pos) || unit.hp>unit.maxHp ||
      ![unit.hp,unit.maxHp,unit.block,unit.charge??0,...Object.values(unit.status??{})].every(legalValue)) {
      throw new Error('Invalid unit ' + unit.id);
    }
    if (unit.hp <= 0) continue;
    const tile = unit.pos.y * 5 + unit.pos.x;
    if (occupied.has(tile)) throw new Error('Two living units share tile ' + tile);
    occupied.add(tile);
  }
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

function randomAction(state: CombatState, rng: PRNG): CombatInput {
  const steps=freeStepTargets(state);
  if (steps.length && rng.chance(.24)) return {kind:'step',pos:{...rng.pick(steps)}};
  if (rng.chance(.18)) return {kind:'end'};
  const playable = state.hand.map((card, index) => ({ card, index, targets: validTargets(state, index) }))
    .filter(move => move.targets.length);
  if (!playable.length) return {kind:'end'};
  const { card, index, targets } = rng.pick(playable);
  return { kind:'play', index, cardId: card.id, pos: { ...rng.pick(targets) } };
}

function record(coverage:Coverage, events:CombatEvent[], hero:string, card?:Card):void {
  coverage.maxEvents=Math.max(coverage.maxEvents,events.length);
  for (const event of events) {
    if (event.kind==='play') {
      if (!card || card.id!==event.detail) throw new Error('Card play attribution failed');
      coverage.plays++;
      if (card.fusedFrom) coverage.fused++;
      if (card.mythic) coverage.mythicPlays++;
      increment(coverage.ranges,card.range);
      card.sigils.forEach(mark=>coverage.sigils.add(mark));
    }
    if (event.kind==='resonance') {
      if (!card?.resonance || event.detail!==card.resonance) throw new Error('Unattributed resonance trigger');
      increment(card.mythic ? coverage.mythic : coverage.ordinary,card.resonance);
    }
    if (event.kind==='free-step') { coverage.steps++; coverage.stepHeroes.add(hero); }
    if (event.kind==='backstab') { coverage.backstabs++; coverage.backstabHeroes.add(hero); }
    if (event.kind==='afterimage' && event.detail) increment(coverage.shadows,event.detail);
    if (event.kind==='summon') coverage.summons++;
    if (event.kind==='reaction' && event.detail) coverage.reactions.add(event.detail);
  }
}

describe('combat chaos and replay', () => {
  it('resolves 5,000 live enemy/turn phases and independently replays every card, state and log', () => {
    const coverage: Coverage = { plays:0, fused:0, mythicPlays:0, steps:0, backstabs:0, summons:0, maxEvents:0,
      shadows:new Map(), ranges:new Map(), ordinary:new Map(), mythic:new Map(), reactions:new Set(), sigils:new Set(),stepHeroes:new Set(),backstabHeroes:new Set() };
    const audit=auditCounters();
    const bossFights = new Map<string,number>();
    const breakEvents = new Set<string>();
    let completedTurns = 0,approachRewinds=0;
    const scriptedRuns = scriptedRecipes.length*2;
    for (let id = 0; completedTurns < turnGoal; id++) {
      const rng = new PRNG(id ^ 0x704ac592);
      const recipe=id<scriptedRuns ? scriptedRecipes[id%scriptedRecipes.length] : undefined;
      const mythic=id>=scriptedRecipes.length;
      const initialize=()=>recipe ? recipeEncounter(recipe,mythic) : encounter(id-scriptedRuns);
      const pair=new ChaosReplay(id,initialize(),initialize(),audit);
      const {live}=pair, beltPolicy=new PRNG(id^0x388bd744);
      const boss = live.units.find(u=>u.boss);
      if (boss) increment(bossFights,boss.templateId);
      function perform(input:CombatInput):void {
        const played=input.kind==='play'?live.hand[input.index]:undefined;
        const events=pair.commit(input);
        assertBoard(live);
        record(coverage,events,getHero(live).templateId,played);
        for(const e of events) if(boss && e.kind==='boss' && e.detail) breakEvents.add(e.detail);
      }
      let turns=0;
      while (live.outcome === 'active' && completedTurns < turnGoal) {
        if (++turns>150) throw new Error('Encounter did not reach a terminal result within 150 turns: ' + id);
        // Exercise the UI's approach transaction on two live headless engines. Undo it before
        // the normal policy samples its next action, preserving the release cohort's random stream.
        if(!recipe && completedTurns%7===0){
          for(const [index,card] of live.hand.entries()){
            const route=stepsToReach(live,index)[0];
            if(!route)continue;
            const original=JSON.parse(snapshot(live));
            pair.commit({kind:'approach',pos:route.step,index,cardId:card.id});
            pair.commit({kind:'undo-approach'});
            expect(JSON.parse(snapshot(live))).toEqual(original);
            pair.reject({kind:'undo-approach'});
            approachRewinds++;break;
          }
        }
        const actions:CombatInput[]=[];
        const opening=pair.opening();
        while (live.outcome === 'active') {
          if (actions.length>32) throw new Error('Possible unbounded card cycle in encounter ' + id);
          if(!recipe && opening && chooseReset(live,beltPolicy)) pair.rewind(opening,actions,perform);
          if(live.outcome!=='active') break;
          const action=recipe ? recipeAction(live,recipe,actions.length) : beltAction(live,beltPolicy)??randomAction(live,rng);
          perform(action);
          actions.push(action);
          if(action.kind==='end'){completedTurns++;break;}
        }
        snapshot(live);
        pair.laterOrTerminal();
        if(recipe){
          expect((mythic ? coverage.mythic : coverage.ordinary).get(recipe)).toBe(1);
          expect(actions.at(-1)?.kind).toBe('end');
          break;
        }
      }
      for(const event of live.log) if(event.kind==='charm' && isCharmId(event.detail)) increment(audit.retainedUses,event.detail);
    }
    expect(approachRewinds).toBeGreaterThan(100);
    console.info('Matched approach / undo pairs',approachRewinds);
    console.info('Belt and reset audit', {...audit,used:Object.fromEntries(audit.used),retainedUses:Object.fromEntries(audit.retainedUses)});
    for(const counts of [audit.used,audit.retainedUses]) expect(new Set(counts.keys())).toEqual(new Set(charms.map(c=>c.id)));
    expect(audit.useHeroes).toEqual(new Set(heroes.map(h=>h.id)));
    for(const relic of ['ward-clasp','scribe-clasp']) expect(audit.charmRelics.has(relic),relic).toBe(true);
    for(const count of [audit.resets,audit.rngRestored,audit.reshuffleRestored,audit.swappedPlayOrders,audit.beltRestored,audit.deckOrderRestored,audit.staleUseRejected,
      audit.staleDiscardRejected,audit.laterResetRejected,audit.terminalResetRejected]) expect(count).toBeGreaterThan(0);
    expect(audit.secondResetRejected).toBe(audit.resets);
    console.info('Chaos audit', { completedTurns, randomTurns:completedTurns-scriptedRuns, plays: coverage.plays,
      fused:coverage.fused, mythicPlays:coverage.mythicPlays, steps:coverage.steps, backstabs:coverage.backstabs,
      summons:coverage.summons, maxEventsPerAction:coverage.maxEvents, reactions:coverage.reactions.size, sigils:coverage.sigils.size,
      afterimages:Object.fromEntries(coverage.shadows), ranges:Object.fromEntries(coverage.ranges), ordinary:Object.fromEntries(coverage.ordinary), mythic:Object.fromEntries(coverage.mythic) });
    console.info('Boss replay coverage',Object.fromEntries(bossFights),[...breakEvents].sort());
    expect(new Set(bossFights.keys())).toEqual(new Set(enemies.filter(e=>e.rank==='boss').map(e=>e.id)));
    for (const key of ['shell-break','crucible-overload','cut-laser','anchor-break','loom-overload','chrono-recoil','rift-lock']) {
      expect(breakEvents.has(key), key).toBe(true);
    }
    for (const event of ['place','rewind','strike']) expect(coverage.shadows.get(event) ?? 0,event).toBeGreaterThan(0);
    expect(completedTurns).toBe(turnGoal);
    expect(coverage.plays).toBeGreaterThan(turnGoal);
    expect(coverage.fused).toBeGreaterThan(100);
    expect(coverage.summons).toBeGreaterThan(100);
    expect(coverage.reactions.size).toBe(5);
    expect(coverage.sigils.size).toBe(12);
    expect(new Set(coverage.ranges.keys())).toEqual(new Set(Object.keys(rangeNames)));
    for (const counts of [coverage.ordinary,coverage.mythic]) {
      expect(new Set(counts.keys())).toEqual(new Set(resonances.map(r=>r.id)));
    }
    expect(coverage.steps).toBeGreaterThan(100);
    expect(coverage.backstabs).toBeGreaterThan(scriptedRuns);
    expect(coverage.stepHeroes).toEqual(new Set(heroes.map(hero=>hero.id)));
    expect(coverage.backstabHeroes).toEqual(coverage.stepHeroes);
    expect(coverage.mythicPlays).toBeGreaterThan(scriptedRecipes.length);
    expect(coverage.maxEvents).toBeLessThanOrEqual(512);
  }, 20_000);
});
