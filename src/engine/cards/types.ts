import type { ConstructKind, Text, Tile } from '../types';
import type { ResonanceId } from './resonances';

export type Refinement = 'discount' | 'power';

export type HeroId = 'vanguard' | 'elementalist' | 'artificer' | 'chronoblade';
export type Rarity = 'starter' | 'common' | 'uncommon' | 'rare' | 'fused';
export type CardType = 'attack' | 'skill' | 'power' | 'construct' | 'status' | 'curse';
export type TargetRule = 'SELF' | 'ANY_CONSTRUCT' | 'AFTERIMAGE_TILE' | 'ANY_ENEMY' | 'ANY_TILE' | 'EMPTY_TILE' | 'ADJACENT' | 'ROW' | 'DIRECTION' | 'NONE';
export type SigilId = 'ECHO' | 'SWIFT' | 'REFUND' | 'RETAIN' | 'PIERCE' | 'SPLASH' | 'IGNITE' | 'CHILL' | 'VOLT' | 'FORCE' | 'LEECH' | 'INNATE';

export type CardRange = 'MELEE' | 'REACH_2' | 'HERO_ROW' | 'RANGED_2_4' | 'AROUND_HERO' | 'GLOBAL';
export interface RangeSpec {
  range: CardRange;
  lob?: boolean;
  linePierce?: boolean;
}

export interface EffectStep extends Partial<RangeSpec> {
  kind: 'DAMAGE' | 'BLOCK' | 'MOVE' | 'PUSH' | 'PULL' | 'SWAP' | 'DRAW' | 'GAIN_ENERGY' | 'ROW_DAMAGE' | 'BLOCK_SLAM' | 'SET_TILE' | 'COUNTER' | 'SUMMON' | 'OVERCHARGE' | 'DETONATE_CONSTRUCTS' | 'GAIN_STEP' | 'AFTERIMAGE' | 'REWIND';
  construct?: ConstructKind;
  shape?: 'row' | 'cross';
  amount: number;
  /** Value before the Twinned resonance multiplier. */
  resonanceBase?: number;
  perEnergy?: boolean;
  domino?: boolean;
  tile?: Tile;
  targeting?: TargetRule;
}

export interface Card extends RangeSpec {
  id: string;
  hero: HeroId | 'neutral';
  name: Text;
  description: Text;
  rarity: Rarity;
  type: CardType;
  cost: number;
  xCost?: boolean;
  /** Set on the combat copy when it leaves the discard pile. */
  recycledTurn?: number;
  targeting: TargetRule;
  effects: EffectStep[];
  sigils: SigilId[];
  upgraded: boolean;
  fusedFrom?: [string, string];
  resonance?: ResonanceId;
  refinement?: Refinement;
  mythic?: boolean;
  temporary?: boolean;
  shardDue?: number;
  endTurnPenalty?: { hp?: number; energy?: number };
}

/** Cards are serializable values. Permanent deck changes create fresh instances. */
export function copyCard(card: Card): Card {
  return {
    ...card, name: { ...card.name }, description: { ...card.description },
    effects: card.effects.map(effect => ({ ...effect })), sigils: [...card.sigils],
    ...(card.endTurnPenalty && { endTurnPenalty: { ...card.endTurnPenalty } }),
    ...(card.fusedFrom && { fusedFrom: [...card.fusedFrom] as [string, string] }),
  };
}
