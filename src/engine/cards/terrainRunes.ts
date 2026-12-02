import { registeredRange } from './rangeRegistry';
import type { Tile } from '../types';
import type { Card, EffectStep } from './types';

function etching(id: string, zh: string, en: string, tile: Tile, terrainZh: string, terrainEn: string,
  cost: number, bonus?: { effect: EffectStep; zh: string; en: string }): Card {
  const paint: EffectStep = { kind: 'SET_TILE', amount: 0, tile };
  return {
    id, ...registeredRange(id), name: { zh, en }, hero: 'neutral', type: 'skill', rarity: 'common', cost,
    targeting: 'ANY_TILE', effects: bonus ? [paint, bonus.effect] : [paint],
    description: {
      zh: `将一格刻为${terrainZh}地形，触发相容的元素反应。${bonus?.zh ?? ''}`,
      en: `Inscribe ${terrainEn} on a tile, triggering compatible reactions.${bonus ? ' ' + bonus.en : ''}`,
    },
    upgraded: false, sigils: [],
  };
}

export const terrainRunes: Card[] = [
  etching('ember-script', '余烬符', 'Ember Script', 'FIRE', '烈焰', 'Fire', 0),
  etching('rime-script', '白霜符', 'Rime Script', 'FROST', '冰霜', 'Frost', 1,
    { effect: { kind: 'BLOCK', amount: 4 }, zh: '获得 4 格挡。', en: 'Gain 4 Block.' }),
  etching('spark-script', '鸣雷符', 'Spark Script', 'SHOCK', '导电', 'Shock', 1,
    { effect: { kind: 'DRAW', amount: 1 }, zh: '抽 1 张牌。', en: 'Draw 1 card.' }),
  etching('venom-script', '青蚀符', 'Venom Script', 'POISON', '毒沼', 'Poison', 1,
    { effect: { kind: 'GAIN_STEP', amount: 1 }, zh: '恢复 1 次战术步。', en: 'Recover one tactical step.' }),
];
