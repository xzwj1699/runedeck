import type { Card } from '../cards/types';
import { drawCards, getHero, type CombatState } from '../combat/state';
import { addStatus, neighbors } from '../elements';
import { damage, inBounds, step, unitAt } from '../grid';
import type { CombatEvent, Unit } from '../types';
import { relicCatalog, type Relic, type RelicHook, type RelicReward } from './catalog';

interface Trigger {
  event?: CombatEvent;
  card?: Card;
}

function qualifies(state: CombatState, relic: Relic, { event, card }: Trigger): boolean {
  if (!relic.filter) return true;
  if (relic.filter === 'wounded') return getHero(state).hp * 2 <= getHero(state).maxHp;
  if (relic.filter === 'emptyEnergy') return state.energy === 0;
  if (relic.filter === 'fused') return card?.rarity === 'fused';
  return card?.type === relic.filter || event?.detail === relic.filter;
}

function nearestEnemy(state: CombatState, unit: Unit): Unit | undefined {
  let nearest: Unit | undefined;
  let distance = Infinity;
  for (const enemy of state.units) {
    if (enemy.hp <= 0 || enemy.kind !== 'enemy') continue;
    const gap = Math.abs(enemy.pos.x - unit.pos.x) + Math.abs(enemy.pos.y - unit.pos.y);
    if (gap < distance) { nearest = enemy; distance = gap; }
  }
  return nearest;
}

function glimmerTurret(state: CombatState, hero: Unit): void {
  const pos = [step(hero.pos, 'right'), ...neighbors(hero.pos)].find(p => inBounds(p) && !unitAt(state, p));
  if (!pos) return;
  const turret: Unit = {
    id: 'glimmer-' + state.units.length, templateId: 'glimmer-turret', kind: 'construct',
    name: { zh: '微光炮台', en: 'Glimmer Turret' }, pos, hp: 12, maxHp: 12, block: 0,
  };
  state.units.push(turret);
  state.log.push({ kind: 'summon', unitId: turret.id, to: { ...pos } });
}

export function fireStarterTurrets(state: CombatState): void {
  for (const turret of state.units) {
    if (turret.hp <= 0 || turret.templateId !== 'glimmer-turret') continue;
    const enemies = state.units.filter(unit => unit.kind === 'enemy' && unit.hp > 0 && unit.pos.y === turret.pos.y);
    const target = enemies.sort((a, b) => Math.abs(a.pos.x - turret.pos.x) - Math.abs(b.pos.x - turret.pos.x))[0];
    if (target) damage(state, target, 4);
  }
}

type ApplyReward = (state: CombatState, hero: Unit, amount: number) => void;
const rewards: Record<RelicReward, ApplyReward> = {
  block(state, hero, amount) {
    hero.block += amount;
    state.log.push({ kind: 'block', unitId: hero.id, amount });
  },
  heal: (_, hero, amount) => { hero.hp = Math.min(hero.maxHp, hero.hp + amount); },
  draw: (state, _, amount) => { drawCards(state, amount); },
  energy: (state, _, amount) => { state.energy += amount; },
  counter: (state, _, amount) => { state.counter = (state.counter ?? 0) + amount; },
  gold: (state, _, amount) => { state.bonusGold = (state.bonusGold ?? 0) + amount; },
  poison(state, hero, amount) {
    const enemy = nearestEnemy(state, hero);
    if (enemy) addStatus(enemy, 'poison', amount);
  },
  chill(state, hero, amount) {
    const enemy = nearestEnemy(state, hero);
    if (enemy) addStatus(enemy, 'chill', amount);
  },
  turret: glimmerTurret,
};

export function triggerRelics(state: CombatState, hook: RelicHook, trigger: Trigger = {}): void {
  if (!state.relics?.length) return;
  const hero = getHero(state);
  if (!hero.hp) return;
  for (const id of state.relics) {
    const relic = relicCatalog.get(id);
    if (!relic || relic.hook !== hook || !qualifies(state, relic, trigger)) continue;
    if (relic.limit) {
      const counter = relic.limit === 'turn' ? state.turn : -1;
      if (state.relicCharges[id] === counter) continue;
      state.relicCharges[id] = counter;
    }
    state.log.push({ kind: 'relic', detail: id, unitId: hero.id });
    for (const key of Object.keys(relic.rewards) as RelicReward[]) {
      rewards[key](state, hero, relic.rewards[key]!);
    }
  }
}

/** Consume newly emitted physics events in order; rewards never replay an earlier card. */
export function processRelicEvents(state: CombatState, start: number): void {
  if (!state.relics?.length) return;
  for (let i = start; i < state.log.length; i++) {
    const event = state.log[i];
    if (event.kind === 'collision') triggerRelics(state, 'onCollision', { event });
    if (event.kind === 'reaction') triggerRelics(state, 'onReaction', { event });
    if (event.kind === 'death' && state.units.some(unit => unit.id === event.unitId && unit.kind === 'enemy')) {
      triggerRelics(state, 'onKill', { event });
    }
    if (event.kind === 'summon' && state.units.some(unit => unit.id === event.unitId && unit.kind === 'construct')) {
      triggerRelics(state, 'onConstructSummon', { event });
    }
  }
}
