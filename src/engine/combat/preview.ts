import type { Card } from '../cards/types';
import { samePos, WIDTH } from '../grid';
import type { CombatEvent, Pos, Status, Text, Tile, Unit } from '../types';
import { playCard } from './resolver';
import { cloneCombat, getHero, type CombatState } from './state';

export interface UnitDelta {
  id: string;
  from: Pos;
  to: Pos;
  hpDelta: number;
  chargeDelta?: number;
  blockDelta: number;
  lethal: boolean;
  statusBefore: Unit['status'];
  statusAfter: Unit['status'];
}

export interface TileDelta {
  pos: Pos;
  before: Tile;
  after: Tile;
}

export interface ActionPreview {
  units: UnitDelta[];
  summons?: { id: string; name: Text; pos: Pos; hp: number }[];
  tiles: TileDelta[];
  afterimagesAfter?: Pos[];
  events: CombatEvent[];
  energyDelta: number;
  freeStepsDelta?: number;
  landingStrikeAfter?: number;
  drawnCards?: Card[];
  upgradedCards?: Card[];
  charmEchoAfter?: boolean;
  generatedCard?: { card: Card; pile: 'hand' | 'drawPile' };
  blockDelta: number;
  goldDelta: number;
}

const statuses: readonly Status[] = ['burn', 'chill', 'poison', 'vulnerable'];

function sameStatus(before: Unit, after: Unit): boolean {
  return before.status === after.status ||
    statuses.every(status => (before.status?.[status] ?? 0) === (after.status?.[status] ?? 0));
}

export function previewCardPlay(state: CombatState, handIndex: number, pos: Pos,
  afterPreview?: (simulated: CombatState) => void): ActionPreview | undefined {
  const simulated = cloneCombat(state);
  if (!playCard(simulated, handIndex, pos)) return;
  const forecast = combatDifference(state, simulated);
  afterPreview?.(simulated);
  return forecast;
}

export function combatDifference(state: CombatState, simulated: CombatState): ActionPreview {
  const units: UnitDelta[] = [];
  // Combat preserves the order of existing units, including defeated pieces.
  for (const [index, before] of state.units.entries()) {
    const after = simulated.units[index];
    const hpDelta = after.hp - before.hp;
    const blockDelta = after.block - before.block;
    const chargeDelta = (after.charge ?? 0) - (before.charge ?? 0);
    if (!chargeDelta && !hpDelta && !blockDelta && samePos(before.pos, after.pos) && sameStatus(before, after)) continue;
    units.push({
      id: before.id, from: { ...before.pos }, to: { ...after.pos }, hpDelta, blockDelta, ...(chargeDelta && { chargeDelta }),
      lethal: before.hp > 0 && after.hp === 0, statusBefore: before.status && { ...before.status },
      statusAfter: after.status && { ...after.status },
    });
  }
  const tiles: TileDelta[] = [];
  for (const [i, before] of state.tiles.entries()) {
    const after = simulated.tiles[i];
    if (before !== after) tiles.push({ pos: { x: i % WIDTH, y: Math.floor(i / WIDTH) }, before, after });
  }
  const forecast: ActionPreview = {
    summons: simulated.units.slice(state.units.length).map(u => ({ id: u.id, name: u.name, pos: { ...u.pos }, hp: u.hp })),
    units, tiles, events: simulated.log.slice(state.log.length),
    freeStepsDelta: simulated.freeSteps - state.freeSteps,
    energyDelta: simulated.energy - state.energy, blockDelta: getHero(simulated).block - getHero(state).block,
    goldDelta: (simulated.bonusGold ?? 0) - (state.bonusGold ?? 0),
  };
  if (!!state.charmEcho!==!!simulated.charmEcho) forecast.charmEchoAfter=!!simulated.charmEcho;
  if (forecast.events.some(e=>e.kind==='charm')) {
    const drawn=simulated.hand.slice(state.hand.length);
    const upgraded=simulated.hand.slice(0,state.hand.length).filter((c,i)=>c.upgraded && !state.hand[i].upgraded);
    if(drawn.length) forecast.drawnCards=drawn;
    if(upgraded.length) forecast.upgradedCards=upgraded;
  }
  const beforeImages=state.afterimages??[], afterImages=simulated.afterimages??[];
  if(beforeImages.length!==afterImages.length || afterImages.some((p,i)=>!samePos(beforeImages[i],p))) {
    forecast.afterimagesAfter=afterImages.map(p=>({...p}));
  }
  if ((simulated.landingStrike ?? 0) !== (state.landingStrike ?? 0)) forecast.landingStrikeAfter = simulated.landingStrike ?? 0;
  const generated = forecast.events.find(e => e.kind === 'relic' && e.detail === 'pocket-crucible');
  if (generated) {
    for (const pile of ['hand','drawPile'] as const) {
      const card = simulated[pile].find(c => c.temporary && c.id === generated.targetId);
      if (card) { forecast.generatedCard = { card, pile }; break; }
    }
  }
  return forecast;
}
