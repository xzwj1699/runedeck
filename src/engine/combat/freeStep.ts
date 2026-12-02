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
function reachableEnemies(state: CombatState, handIndex: number): Set<string> {
  const result = new Set<string>();
  for (const aim of validTargets(state, handIndex)) {
    const preview = previewCardPlay(state, handIndex, aim);
    if (!preview) continue;
    for (const unit of preview.units) result.add(unit.id);
    for (const event of preview.events) {
      if (event.kind === 'damage' && event.unitId) result.add(event.unitId);
    }
  }
  return result;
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
