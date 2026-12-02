import { toward } from '../../board';
import type { Pos, Unit } from '../../types';
import { alternateBosses } from './alternates';
import { riftBosses } from './riftBosses';
import { bosses } from './bosses';
import { crucible } from './crucible';
import { gallery } from './gallery';
import type { EnemyDef, Rank } from './library';
import { sanctum } from './sanctum';
export type { EnemyDef, Rank } from './library';

export const enemies: EnemyDef[] = [...gallery, ...crucible, ...sanctum, ...bosses, ...alternateBosses, ...riftBosses];
export const enemyCatalog = new Map(enemies.map(enemy => [enemy.id, enemy]));

export function enemyPool(act: number, rank: Rank): EnemyDef[] {
  return enemies.filter(enemy => enemy.act === act && enemy.rank === rank);
}

export function makeEnemy(def: EnemyDef, pos: Pos, id = def.id): Unit {
  return {
    id, templateId: def.id, kind: 'enemy', name: def.name, pos: { ...pos },
    hp: def.hp, maxHp: def.hp, block: 0,
    ...(def.affix && { affix: def.affix }), ...(def.rank === 'boss' && { boss: true, phase: 1 }),
  };
}

export function prepareEnemyIntent(enemy: Unit, hero: Unit, turn: number): void {
  if (enemy.interruptedTurn === turn) { delete enemy.intent; return; }
  const def = enemyCatalog.get(enemy.templateId);
  if (!def) return;
  const pattern = enemy.phase === 2 && def.phaseTwo ? def.phaseTwo : def.pattern;
  const chosen = pattern[Math.max(0, turn - 1) % pattern.length];
  enemy.intent = { ...chosen, direction: toward(enemy.pos, hero.pos) };
}
