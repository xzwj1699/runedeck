import type { BoardState, Unit } from '../../types';

const warded = new Set(['monolith-warden','chain-warden','twin-crucible','voltaic-loom','astral-grandmaster','chrono-maw']);

/** The six chapter bosses must expose their second phase before a later turn can finish the fight. */
export function openingFloor(state:BoardState, boss:Unit):number {
  if (state.turn !== 1 || !boss.boss || !warded.has(boss.templateId)) return 0;
  return Math.max(1,Math.floor(boss.maxHp/2));
}
