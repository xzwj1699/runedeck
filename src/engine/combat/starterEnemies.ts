import type { Pos, Unit } from '../types';
import { enemyCatalog, makeEnemy } from './enemies/catalog';

const formation: [string, Pos][] = [
  ['raider', { x: 3, y: 1 }], ['brute', { x: 3, y: 0 }], ['archer', { x: 4, y: 2 }],
];

export const starterEnemies = formation.map(([id, pos]) => ({ ...enemyCatalog.get(id)!, pos }));

export function makeStarterEnemies(): Unit[] {
  return starterEnemies.map(enemy => makeEnemy(enemy, enemy.pos));
}

export { prepareEnemyIntent as prepareIntent } from './enemies/catalog';
