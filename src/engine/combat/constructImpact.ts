import { damage } from '../board';
import type { BoardState, Unit } from '../types';

export function detonateConstruct(state: BoardState, unit: Unit, base: number): void {
  const power = base + 2 * (unit.charge ?? 0) + (unit.templateId === 'explosive-core' ? 6 : 0);
  state.log.push({ kind: 'status', unitId: unit.id, detail: 'detonate-construct', amount: power, to: { ...unit.pos } });
  damage(state, unit, unit.hp, true);
  for (const victim of state.units) {
    const dx = Math.abs(victim.pos.x - unit.pos.x), dy = Math.abs(victim.pos.y - unit.pos.y);
    if (victim.kind === 'enemy' && victim.hp > 0 && dx + dy === 1) damage(state, victim, power, false, 'physical', true);
  }
}

/** Collision HP loss and the blast are separate. A lethal collision still sets off the charge. */
export function triggerCoreImpact(state: BoardState, moving: Unit, obstacle: Unit): void {
  if (moving.templateId === 'explosive-core' && obstacle.kind === 'enemy') detonateConstruct(state, moving, 2);
  if (obstacle.templateId === 'explosive-core' && moving.kind === 'enemy') detonateConstruct(state, obstacle, 2);
}
