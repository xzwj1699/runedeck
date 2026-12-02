import { registeredRange } from './rangeRegistry';
import type { Tile } from '../types';
import type { Card } from './types';

function etching(id: string, zh: string, en: string, tile: Tile, terrainZh: string, terrainEn: string): Card {
  return {
    id, ...registeredRange(id), name: { zh, en }, hero: 'neutral', type: 'skill', rarity: 'common', cost: 1,
    targeting: 'ANY_TILE', effects: [{ kind: 'SET_TILE', amount: 0, tile }],
    description: {
      zh: `将一格刻为${terrainZh}地形，触发相容的元素反应。`,
      en: `Inscribe ${terrainEn} on a tile, triggering compatible reactions.`,
    },
    upgraded: false, sigils: [],
  };
}

export const terrainRunes: Card[] = [
  etching('ember-script', '余烬符', 'Ember Script', 'FIRE', '烈焰', 'Fire'),
  etching('rime-script', '白霜符', 'Rime Script', 'FROST', '冰霜', 'Frost'),
  etching('spark-script', '鸣雷符', 'Spark Script', 'SHOCK', '导电', 'Shock'),
  etching('venom-script', '青蚀符', 'Venom Script', 'POISON', '毒沼', 'Poison'),
];
