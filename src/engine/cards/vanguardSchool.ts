import type { SigilId } from './types';
import { effect as e, inscribe } from './library';

export const vanguardSchool = inscribe('vanguard', [
  ['pommel', '柄击', 'Pommel Strike', 0, 'attack', 'ANY_ENEMY', 'common',
    '造成 4 点伤害。', 'Deal 4 damage.', e('DAMAGE', 4)],
  ['iron-tide', '铁潮', 'Iron Tide', 2, 'attack', 'ROW', 'uncommon',
    '对一行敌人造成 10 点伤害，获得 4 点格挡。', 'Deal 10 damage to an enemy row. Gain 4 Block.', e('ROW_DAMAGE', 10), e('BLOCK', 4)],
  ['shoulder', '沉肩', 'Shoulder Check', 1, 'skill', 'ANY_ENEMY', 'common',
    '获得 5 点格挡，将敌人推开 1 格。', 'Gain 5 Block and push an enemy 1 tile.', e('BLOCK', 5), e('PUSH', 1)],
  ['iron-lure', '引铁诀', 'Lodestone Lure', 1, 'skill', 'ANY_ENEMY', 'common',
    '拉近 2 格，获得 5 格挡，抽 1 张牌。', 'Pull 2 tiles, gain 5 Block and draw 1 card.', e('PULL', 2), e('BLOCK', 5), e('DRAW', 1)],
  ['faultline', '断层劲', 'Fault Line', 2, 'attack', 'ANY_ENEMY', 'uncommon',
    '重推 3 格，再造成 8 点伤害。', 'Push 3 tiles with domino force, then deal 8 damage.', { kind:'PUSH', amount:3, domino:true }, e('DAMAGE', 8)],
  ['mirror-step', '镜步', 'Mirror Step', 1, 'skill', 'ANY_ENEMY', 'uncommon',
    '与敌人易位，获得 8 点格挡。', 'Swap with an enemy and gain 8 Block.', e('SWAP', 1), e('BLOCK', 8)],
  ['red-thread', '穿云索', 'Crimson Thread', 2, 'attack', 'ANY_ENEMY', 'uncommon',
    '拉近 2 格，连续造成两次 6 点伤害。', 'Pull 2 tiles. Deal 6 damage twice.', e('PULL', 2), e('DAMAGE', 6), e('DAMAGE', 6)],
  ['backstep', '退步藏锋', 'Sheltered Retreat', 1, 'skill', 'EMPTY_TILE', 'common',
    '跃至 2–4 格外的空位，获得 8 点格挡。', 'Blink 2–4 tiles to an empty space and gain 8 Block.', e('MOVE', 4), e('BLOCK', 8)],
  ['counter-form', '听劲式', 'Listening Stance', 1, 'power', 'SELF', 'uncommon',
    '获得 4 点格挡；至下回合开始，受敌方直接攻击损血时反击 6 点。', 'Gain 4 Block. Until next turn, retaliate for 6 when an enemy attack costs you HP.', e('BLOCK', 4), e('COUNTER', 6)],
  ['breaker', '破门槌', 'Gatebreaker', 3, 'attack', 'ANY_ENEMY', 'rare',
    '造成 19 点伤害，重推 2 格。', 'Deal 19 damage, then push 2 tiles with domino force.', e('DAMAGE', 19), {kind:'PUSH', amount:2, domino:true}],
  ['measured-breath', '调息', 'Measured Breath', 0, 'skill', 'SELF', 'uncommon',
    '获得 1 点能量。', 'Gain 1 energy.', e('GAIN_ENERGY', 1)],
  ['avalanche', '覆岳', 'Avalanche', 3, 'attack', 'ROW', 'rare',
    '对一行敌人造成 18 点伤害，抽 1 张牌。', 'Deal 18 damage to an enemy row and draw 1 card.', e('ROW_DAMAGE', 18), e('DRAW', 1)],
  ['shield-line', '并盾', 'Joined Shields', 1, 'skill', 'SELF', 'common',
    '获得 8 点格挡，抽 1 张牌。', 'Gain 8 Block and draw 1 card.', e('BLOCK', 8), e('DRAW', 1)],
  ['stone-oath', '岩誓', 'Stone Oath', 2, 'power', 'SELF', 'rare',
    '获得 12 点格挡；至下回合开始，受敌方直接攻击损血时反击 12 点。', 'Gain 12 Block. Until next turn, retaliate for 12 when an enemy attack costs you HP.', e('BLOCK', 12), e('COUNTER', 12)],
  ['pinwheel', '旋刃', 'Pinwheel', 1, 'attack', 'ANY_ENEMY', 'common',
    '造成 3 点伤害，易位后再造成 4 点。', 'Deal 3 damage, swap positions, then deal 4 more.', e('DAMAGE', 3), e('SWAP', 1), e('DAMAGE', 4)],
  ['anvil', '千钧印', 'Anvil Seal', 2, 'attack', 'ANY_ENEMY', 'rare',
    '先获得 6 点格挡，再造成 6 加当前格挡值的伤害。', 'Gain 6 Block, then deal 6 damage plus your current Block.', e('BLOCK', 6), e('BLOCK_SLAM', 6)],
  ['stagger', '错步击', 'Staggering Blow', 1, 'attack', 'ANY_ENEMY', 'common',
    '向外推 1 格，再造成 7 点伤害。', 'Push 1 tile, then deal 7 damage.', e('PUSH', 1), e('DAMAGE', 7)],
  ['linebreaker', '破阵突进', 'Linebreaker', 2, 'attack', 'ANY_ENEMY', 'uncommon',
    '与同行首个敌人易位，对其造成 12 点伤害。', 'Swap with the first enemy in your row and hit it for 12 damage.', e('SWAP', 1), e('ROW_DAMAGE', 12)],
  ['stone-needle', '透石针', 'Stone Needle', 1, 'attack', 'ANY_ENEMY', 'uncommon',
    '造成 8 点伤害。穿甲。', 'Deal 8 damage. Pierce.', e('DAMAGE', 8)],
  ['iron-wheel', '铁轮', 'Iron Wheel', 1, 'attack', 'ANY_ENEMY', 'rare',
    '造成 9 点伤害。溅射。', 'Deal 9 damage. Splash.', e('DAMAGE', 9)],
  ['vigil', '守夜印', 'Night Watch', 0, 'skill', 'SELF', 'common',
    '获得 4 点格挡。保留。', 'Gain 4 Block. Retain.', e('BLOCK', 4)],
  ['quarry', '采石槌', 'Quarry Hammer', 2, 'attack', 'ANY_ENEMY', 'rare',
    '重推 2 格，获得 7 点格挡。触发撞击或反应时返能。', 'Domino push 2 and gain 7 Block. Refund on collision or reaction.', {kind:'PUSH', amount:2, domino:true}, e('BLOCK', 7)],
  ['horizon', '望川诀', 'Far Horizon', 1, 'skill', 'EMPTY_TILE', 'uncommon',
    '跃至 2–4 格外的空位，抽 2 张牌。', 'Blink 2–4 tiles and draw 2 cards.', e('MOVE', 4), e('DRAW', 2)],
  ['white-crest', '白羽阵', 'White Crest', 2, 'attack', 'ROW', 'uncommon',
    '对一行敌人造成两次 5 点伤害。', 'Deal 5 damage to an enemy row twice.', e('ROW_DAMAGE', 5), e('ROW_DAMAGE', 5)],
]);

const schoolSigils: Record<string, SigilId | undefined> = {
  'stone-needle': 'PIERCE', 'iron-wheel': 'SPLASH', vigil: 'RETAIN', quarry: 'REFUND',
};
for (const card of vanguardSchool) {
  const sigil = schoolSigils[card.id];
  if (sigil) card.sigils = [sigil];
}
