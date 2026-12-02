import { effect as e, inscribe } from './library';
import { terrainRunes } from './terrainRunes';

export const neutralCards = [...terrainRunes, ...inscribe('neutral', [
  ['flicker', '战术闪步', 'Tactical Blink', 0, 'skill', 'EMPTY_TILE', 'common',
    '瞬移至 2–4 格外的空位。', 'Blink to an empty tile 2–4 steps away.', e('MOVE', 4)],
  ['resonance', '秘术共振', 'Arcane Resonance', 1, 'skill', 'SELF', 'rare',
    '抽 2 张牌，获得 1 点能量。', 'Draw 2 cards and gain 1 energy.', e('DRAW', 2), e('GAIN_ENERGY', 1)],
  ['scribe', '抄录', 'Transcribe', 0, 'skill', 'SELF', 'common',
    '抽 1 张牌，获得 2 格挡。', 'Draw 1 card and gain 2 Block.', e('DRAW', 1), e('BLOCK', 2)],
  ['waystone', '路标石', 'Waystone', 1, 'skill', 'ANY_TILE', 'uncommon',
    '把一个格子刻为增幅符阵，抽 1 张牌。', 'Inscribe an Amplifier tile and draw 1 card.', {kind:'SET_TILE', amount:0, tile:'RUNE_AMP'}, e('DRAW', 1)],
  ['scorch', '灼伤', 'Scorch', 1, 'status', 'SELF', 'common',
    '花费能量处理灼伤。留在手中结束回合时失去 2 生命。', 'Spend energy to dress the burn. Lose 2 HP if held at turn end.', e('DRAW', 0)],
  ['icebind', '冰缚', 'Icebound', 1, 'status', 'SELF', 'common',
    '获得 1 点格挡。留在手中结束回合时失去 1 生命。', 'Gain 1 Block. Lose 1 HP if held at turn end.', e('BLOCK', 1)],
  ['frailty', '虚弱符', 'Rune of Frailty', 2, 'curse', 'SELF', 'common',
    '解除本轮诅咒。留在手中结束回合时失去 3 生命。', 'Dispel this turn’s curse. Lose 3 HP if held at turn end.', e('DRAW', 0)],
  ['debt', '血契', 'Blood Debt', 1, 'curse', 'SELF', 'uncommon',
    '抽 1 张牌。留在手中结束回合时失去 2 生命。', 'Draw 1 card. Lose 2 HP if held at turn end.', e('DRAW', 1)],
])];

const penalties: Record<string, number | undefined> = { scorch: 2, icebind: 1, frailty: 3, debt: 2 };
for (const card of neutralCards) {
  const hp = penalties[card.id];
  if (hp) card.endTurnPenalty = { hp };
}
