import { registeredRange } from './rangeRegistry';
import { vanguardSchool } from './vanguardSchool';
import { copyCard, type Card, type CardType, type EffectStep, type Rarity, type TargetRule } from './types';

const earnedTechniques: Record<string, Rarity | undefined> = {
  exchange: 'uncommon', domino: 'rare', brace: 'common', riposte: 'common', study: 'uncommon',
};

function rune(
  id: string, zh: string, en: string, cost: number, type: CardType, targeting: TargetRule,
  descriptionZh: string, descriptionEn: string, ...effects: EffectStep[]
): Card {
  return {
    id, ...registeredRange(id), hero: 'vanguard', name: { zh, en }, description: { zh: descriptionZh, en: descriptionEn },
    cost, type, targeting, rarity: earnedTechniques[id] ?? 'starter', effects, sigils: [], upgraded: false,
  };
}

export const vanguardCards: Card[] = [
  rune('strike', '刻锋斩', 'Etched Strike', 1, 'attack', 'ANY_ENEMY',
    '对一个敌人造成 7 点伤害。', 'Deal 7 damage to one enemy.', { kind: 'DAMAGE', amount: 7 }),
  rune('guard', '铁纹架势', 'Iron Guard', 1, 'skill', 'SELF',
    '获得 7 点格挡。', 'Gain 7 Block.', { kind: 'BLOCK', amount: 7 }),
  rune('shove', '裂地猛推', 'Tremor Shove', 1, 'attack', 'ANY_ENEMY',
    '造成 4 点伤害，向外推 2 格。', 'Deal 4 damage and push 2 tiles away.', { kind: 'DAMAGE', amount: 4 }, { kind: 'PUSH', amount: 2 }),
  rune('dash', '游隙步', 'Slip Step', 0, 'skill', 'EMPTY_TILE',
    '跃至 2–4 格外的空位，获得 2 格挡和一次额外战术步。', 'Blink 2–4 tiles, gain 2 Block and one extra tactical step.', { kind: 'MOVE', amount: 4 }, { kind: 'BLOCK', amount: 2 }, {kind:'GAIN_STEP',amount:1}),
  rune('slam', '盾面重击', 'Shield Slam', 1, 'attack', 'ANY_ENEMY',
    '造成 3 加当前格挡值的伤害。', 'Deal 3 damage plus your current Block.', { kind: 'BLOCK_SLAM', amount: 3 }),
  rune('pull', '回钩索', 'Grapnel', 1, 'attack', 'ANY_ENEMY',
    '造成 5 点伤害，向自身拉近 1 格。', 'Deal 5 damage and pull 1 tile toward you.', { kind: 'DAMAGE', amount: 5 }, { kind: 'PULL', amount: 1 }),
  rune('sweep', '横断斩', 'Row Cleave', 1, 'attack', 'ROW',
    '对自身正交相邻的所有敌人造成 6 点伤害。', 'Deal 6 damage to each orthogonally adjacent enemy.', { kind: 'ROW_DAMAGE', amount: 6 }),
  rune('exchange', '易位诀', 'Crossing Paths', 0, 'skill', 'ANY_ENEMY',
    '与敌人交换位置，再对其造成 4 伤害。', 'Swap with an enemy, then deal 4 damage to it.', { kind: 'SWAP', amount: 1 }, { kind: 'DAMAGE', amount: 4 }),
  rune('domino', '叠山劲', 'Domino Chain', 2, 'attack', 'ANY_ENEMY',
    '造成 8 点伤害并重推 2 格。相撞时连锁击退。', 'Deal 8 damage and push 2 tiles with domino force.', { kind: 'DAMAGE', amount: 8 }, { kind: 'PUSH', amount: 2, domino: true }),
  rune('brace', '叠甲印', 'Layered Ward', 2, 'skill', 'SELF',
    '获得 15 点格挡。', 'Gain 15 Block.', { kind: 'BLOCK', amount: 15 }),
  rune('riposte', '攻守式', 'Guarded Cut', 1, 'attack', 'ANY_ENEMY',
    '造成 5 点伤害，获得 4 点格挡。', 'Deal 5 damage and gain 4 Block.', { kind: 'DAMAGE', amount: 5 }, { kind: 'BLOCK', amount: 4 }),
  rune('study', '观隙', 'Read the Opening', 0, 'skill', 'SELF',
    '抽 2 张牌。', 'Draw 2 cards.', { kind: 'DRAW', amount: 2 }),
  ...vanguardSchool,
];

export function starterDeck(): Card[] {
  const ids = ['strike', 'strike', 'guard', 'guard', 'shove', 'shove', 'dash', 'slam', 'pull', 'sweep'];
  return ids.map(id => copyCard(vanguardCards.find(card => card.id === id)!));
}
