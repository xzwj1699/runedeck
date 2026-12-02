import { checkLaser, trackLaser } from './bosses/rules';
import { chainAllowsCrossing } from './bosses/chain';
import { moveSurcharge, neighbors, tileAt } from '../elements';
import { moveUnit, samePos, unitAt } from '../grid';
import { processRelicEvents } from '../relics/hooks';
import type { Pos, Tile } from '../types';
import { resolveAffixes } from './enemies/intents';
import { combatDifference, previewCardPlay, type ActionPreview } from './preview';
import { forecastEndTurn, validTargets } from './resolver';
import { cloneCombat, getHero, refreshOutcome, type CombatState } from './state';

export function freeStepCost(state: CombatState): number {
  return state.custom?.includes('endless-steps') ? 0 : moveSurcharge(getHero(state));
}

export function freeStepTargets(state: CombatState): Pos[] {
  if (state.outcome !== 'active' || (state.freeSteps <= 0 && !state.custom?.includes('endless-steps')) || state.energy < freeStepCost(state)) return [];
  const from=getHero(state).pos;
  return neighbors(from).filter(pos => !unitAt(state,pos) && chainAllowsCrossing(state,from,pos));
}

/** A player action consumes its allowance even when landing on a lethal trap or bouncing from a chasm. */
export function freeStep(state: CombatState, destination: Pos): boolean {
  if (!freeStepTargets(state).some(pos => samePos(pos, destination))) return false;
  delete state.approachUndo;
  const hero = getHero(state);
  const laser = trackLaser(state);
  const from = { ...hero.pos };
  const cost = freeStepCost(state);
  const start = state.log.length;
  state.energy -= cost;
  if (!state.custom?.includes('endless-steps')) state.freeSteps--;
  state.log.push({ kind: 'free-step', unitId: hero.id, from, to: { ...destination }, amount: cost });
  state.playerAction = true;
  moveUnit(state, hero, destination);
  delete state.playerAction;
  checkLaser(state,laser);
  resolveAffixes(state, start);
  processRelicEvents(state, start);
  refreshOutcome(state);
  return true;
}

export interface FreeStepPreview extends ActionPreview {
  from: Pos;
  destination: Pos;
  landing: Pos;
  terrain: Tile;
  cost: number;
  remaining: number;
  outcome: CombatState['outcome'];
  threatsBefore: string[];
  threatsAfter: string[];
}

/** Resolve the real opponent phase in order. A blocked shot still hits; a shot intercepted by a turret misses the hero. */
function threateningEnemies(state: CombatState): string[] {
  const forecast = cloneCombat(state), hits: string[] = [];
  forecastEndTurn(forecast, (enemy, hitHero) => { if (hitHero) hits.push(enemy.id); });
  return hits;
}

export function previewFreeStep(state: CombatState, destination: Pos): FreeStepPreview | undefined {
  const simulated = cloneCombat(state);
  if (!freeStep(simulated, destination)) return;
  return {
    ...combatDifference(state, simulated),
    from: { ...getHero(state).pos }, destination: { ...destination }, landing: { ...getHero(simulated).pos },
    terrain: tileAt(state, destination), cost: freeStepCost(state), remaining: simulated.freeSteps,
    outcome: simulated.outcome, threatsBefore: threateningEnemies(state), threatsAfter: threateningEnemies(simulated),
  };
}

export interface StepReach { step: Pos; targets: Pos[] }

/** Some attacks aim at the hero or a board tile and hit several enemies at once. */
function attacksFromHere(state:CombatState,index:number) {
  const enemies=new Set(state.units.filter(u=>u.hp>0 && u.kind==='enemy').map(u=>u.id));
  return validTargets(state,index).flatMap(pos=>{
    const preview=previewCardPlay(state,index,pos);
    if(!preview)return [];
    const hits=new Set(preview.units.map(u=>u.id).filter(id=>enemies.has(id)));
    for(const e of preview.events) if(e.kind==='damage' && e.unitId && enemies.has(e.unitId)) hits.add(e.unitId);
    return hits.size ? [{pos,hits}] : [];
  });
}

function reachableEnemies(state:CombatState,index:number):Set<string> {
  return new Set(attacksFromHere(state,index).flatMap(a=>[...a.hits]));
}

/** A row or area attack may reach an enemy by aiming at a different square. */
export function approachAims(state:CombatState,index:number):Pos[] {
  const attacks=attacksFromHere(state,index),foes=new Set(attacks.flatMap(a=>[...a.hits]));
  if(foes.size!==1)return attacks.map(a=>a.pos);
  const foe=state.units.find(unit=>foes.has(unit.id))!;
  const best=attacks.find(a=>samePos(a.pos,foe.pos))??attacks[0];
  return [best.pos];
}

/** Compare the foes actually affected by any affordable play from either position. */
export function stepsToReach(state: CombatState, handIndex: number): StepReach[] {
  const steps = freeStepTargets(state);
  if (!steps.length || !state.hand[handIndex]) return [];
  const before = reachableEnemies(state, handIndex);
  const options: StepReach[] = [];
  for (const step of steps) {
    const simulated = cloneCombat(state);
    freeStep(simulated, step);
    const after = reachableEnemies(simulated, handIndex);
    const targets = simulated.units.filter(unit =>
      unit.kind === 'enemy' && unit.hp > 0 && after.has(unit.id) && !before.has(unit.id)).map(unit => ({ ...unit.pos }));
    if (targets.length) options.push({ step, targets });
  }
  return options;
}
