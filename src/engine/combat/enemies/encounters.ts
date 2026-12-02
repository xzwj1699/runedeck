import type { PRNG } from '../../prng';
import type { Pos, Tile, Unit } from '../../types';
import { galleryTiles } from '../gallery';
import { enemyPool, makeEnemy } from './catalog';

export type EncounterRank = 'battle' | 'elite' | 'boss';
export interface Encounter { enemies: Unit[]; tiles: Tile[] }

const crucible: Tile[] = [
  'NORMAL', 'SHOCK', 'SHOCK', 'FIRE', 'FROST',
  'RUNE_AMP', 'NORMAL', 'NORMAL', 'NORMAL', 'SPIKE',
  'NORMAL', 'FROST', 'CHASM', 'FIRE', 'NORMAL',
];
const sanctum: Tile[] = [
  'CHASM', 'NORMAL', 'RUNE_AMP', 'NORMAL', 'POISON',
  'NORMAL', 'NORMAL', 'SHOCK', 'SHOCK', 'NORMAL',
  'FIRE', 'RUNE_AMP', 'FROST', 'NORMAL', 'SPIKE',
];

export function createEncounter(rng: PRNG, act: number, row: number, rank: EncounterRank): Encounter {
  const blueprint = [galleryTiles, crucible, sanctum][act - 1];
  const tiles = rng.chance(0.5) ? [...blueprint] : [...blueprint.slice(10), ...blueprint.slice(5,10), ...blueprint.slice(0,5)];
  // Rotate the opening approach: the first foe can start on ice, copper or neutral stone.
  if (act === 1 && rank === 'battle') {
    const opening = [3, 8, 13][rng.nextInt(3)];
    [tiles[8], tiles[opening]] = [tiles[opening], tiles[8]];
  }
  // The first foe threatens the center. The second can intercept an attack after a displacement.
  const positions: Pos[] = [{ x: rank === 'boss' ? 4 : 3, y: 1 }, { x: 4, y: rng.chance(.5) ? 0 : 2 }];
  if (rank === 'boss') return { tiles, enemies: [makeEnemy(enemyPool(act, 'boss')[0], positions[0])] };
  const normals = rng.shuffle(enemyPool(act, 'normal'));
  const first = rank === 'elite' ? rng.pick(enemyPool(act, 'elite')) : normals.pop()!;
  const enemies = [makeEnemy(first, positions[0])];
  if ((rank === 'battle' && row >= 4) || (rank === 'elite' && act > 1)) {
    enemies.push(makeEnemy(normals[0], positions[1]));
  }
  return { enemies, tiles };
}
