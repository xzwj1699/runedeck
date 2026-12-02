import { WIDTH } from '../../board';
import type { PRNG } from '../../prng';
import type { Pos, Tile, Unit } from '../../types';
import { galleryTiles } from '../gallery';
import { enemyPool, makeEnemy, type EnemyDef } from './catalog';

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

export function createEncounter(rng: PRNG, act: number, row: number, rank: EncounterRank, chapterBoss?:EnemyDef): Encounter {
  if (act === 4) {
    if (rank !== 'boss') throw new RangeError('The rift contains only its Sovereign');
    return { tiles: [...sanctum], enemies: [makeEnemy(chapterBoss ?? enemyPool(4, 'boss')[0], { x: 3, y: 1 })] };
  }
  const blueprint = [galleryTiles, crucible, sanctum][act - 1];
  const tiles = rng.chance(0.5) ? [...blueprint] : [...blueprint.slice(10), ...blueprint.slice(5,10), ...blueprint.slice(0,5)];
  // Rotate the opening approach: the first foe can start on ice, copper or neutral stone.
  if (act === 1 && rank === 'battle') {
    const opening = [3, 8, 13][rng.nextInt(3)];
    [tiles[8], tiles[opening]] = [tiles[opening], tiles[8]];
  }
  // The first foe threatens the center. The second can intercept an attack after a displacement.
  const center: Pos = { x: 3, y: 1 };
  const flankRow = rng.chance(.5) ? 0 : 2;
  if (rank === 'boss') {
    // Offset the boss from its escort so one free step cannot simply sidestep both lanes.
    // Preserve the historical encounter roll so changing the boss never rerolls escorts or the battle seed.
    const encounterRoll = rng.pick(enemyPool(act, 'boss'));
    const boss = makeEnemy(chapterBoss ?? encounterRoll, center);
    const flank = { x: 1, y: flankRow };
    const escort = makeEnemy(rng.pick(enemyPool(act, 'elite')), flank);
    const enemies = [boss, escort];
    if (act >= 2) {
      // The other wing can be used as cover or knocked into the escort.
      const y = 2 - flank.y;
      const x = tiles[y * WIDTH + 2] === 'CHASM' ? 3 : 2;
      enemies.push(makeEnemy(rng.pick(enemyPool(act, 'normal')), { x, y }));
    }
    return { tiles, enemies };
  }
  const normals = rng.shuffle(enemyPool(act, 'normal'));
  const first = rank === 'elite' ? rng.pick(enemyPool(act, 'elite')) : normals.pop()!;
  const enemies = [makeEnemy(first, center)];
  if ((rank === 'battle' && row >= 4) || rank === 'elite') {
    enemies.push(makeEnemy(normals[0], {x:4,y:flankRow}));
  }
  return { enemies, tiles };
}
