import { registeredRange } from './rangeRegistry';
import type { Card, CardType, EffectStep, HeroId, Rarity, TargetRule } from './types';

export type RuneRecipe = [
  id: string, zh: string, en: string, cost: number, type: CardType, targeting: TargetRule,
  rarity: Rarity, zhRules: string, enRules: string, ...effects: EffectStep[],
];

export function inscribe(hero: HeroId | 'neutral', recipes: RuneRecipe[]): Card[] {
  return recipes.map(([id, zh, en, cost, type, targeting, rarity, zhRules, enRules, ...effects]) => ({
    id, hero, ...registeredRange(id), name: { zh, en }, description: { zh: zhRules, en: enRules }, cost,
    targeting, rarity, type, sigils: [], upgraded: false, effects,
  }));
}

export const effect = (kind: EffectStep['kind'], amount: number): EffectStep => ({ kind, amount });
