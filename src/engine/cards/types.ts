import type { Text, Tile } from '../types';

export type HeroId = 'vanguard' | 'elementalist' | 'artificer';
export type Rarity = 'starter' | 'common' | 'uncommon' | 'rare' | 'fused';
export type CardType = 'attack' | 'skill' | 'power' | 'construct' | 'status' | 'curse';
export type TargetRule = 'SELF' | 'ANY_ENEMY' | 'ANY_TILE' | 'EMPTY_TILE' | 'ADJACENT' | 'ROW' | 'DIRECTION' | 'NONE';
export type SigilId = 'ECHO' | 'SWIFT' | 'REFUND' | 'RETAIN' | 'PIERCE' | 'SPLASH' | 'IGNITE' | 'CHILL' | 'VOLT' | 'FORCE' | 'LEECH' | 'INNATE';

export interface EffectStep {
  kind: 'DAMAGE' | 'BLOCK' | 'MOVE' | 'PUSH' | 'PULL' | 'SWAP' | 'DRAW' | 'GAIN_ENERGY' | 'ROW_DAMAGE' | 'BLOCK_SLAM' | 'SET_TILE';
  amount: number;
  domino?: boolean;
  tile?: Tile;
}

export interface Card {
  id: string;
  hero: HeroId | 'neutral';
  name: Text;
  description: Text;
  rarity: Rarity;
  type: CardType;
  cost: number;
  targeting: TargetRule;
  effects: EffectStep[];
  sigils: SigilId[];
  upgraded: boolean;
  fusedFrom?: [string, string];
}

/** Cards are serializable values. Permanent deck changes create fresh instances. */
export function copyCard(card: Card): Card {
  return {
    ...card, name: { ...card.name }, description: { ...card.description },
    effects: card.effects.map(effect => ({ ...effect })), sigils: [...card.sigils],
    ...(card.fusedFrom && { fusedFrom: [...card.fusedFrom] as [string, string] }),
  };
}
