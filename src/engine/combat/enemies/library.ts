import type { Intent, Text, Tile, Unit } from '../../types';

export type Rank = 'normal' | 'elite' | 'boss';
export type Pattern = Omit<Intent, 'direction'>[];
export interface EnemyDef {
  id: string;
  name: Text;
  lore: Text;
  hp: number;
  act: number;
  rank: Rank;
  pattern: Pattern;
  phaseTwo?: Pattern;
  affix?: Unit['affix'];
}
export const text = (zh: string, en: string): Text => ({ zh, en });

export function move(kind: Intent['kind'], zh: string, en: string, amount: number, range = 1, tile?: Tile): Pattern[number] {
  return { kind, name: text(zh, en), amount, range, ...(tile && { tile }) };
}

export function foe(id: string, act: number, zh: string, en: string, hp: number,
  loreZh: string, loreEn: string, ...pattern: Pattern): EnemyDef {
  return { id, act, name: text(zh, en), hp, lore: text(loreZh, loreEn), pattern, rank: 'normal' };
}

export function elite(affix: NonNullable<Unit['affix']>, def: EnemyDef): EnemyDef {
  return { ...def, rank: 'elite', affix };
}
