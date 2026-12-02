import type { Text, Tile } from '../engine/types';

export const terrainHelp: Record<Tile, Text> = {
  NORMAL: { zh: '可安全停留。', en: 'Safe footing.' },
  FIRE: { zh: '进入或在此结束回合时承受 4 点伤害并叠加灼烧。', en: 'Take 4 damage and gain Burn on entry or turn end.' },
  FROST: { zh: '进入时冰缓：攻击降低 25%，移动牌多耗 1 能量。冰面碰撞伤害翻倍。', en: 'Entry chills: −25% attack, +1 move cost. Collisions on ice deal double damage.' },
  SHOCK: { zh: '受雷击时，上下左右连通的导电格上所有单位各受 5 点伤害。', en: 'Lightning deals 5 damage to units on orthogonally connected conduits.' },
  POISON: { zh: '进入或在此结束回合时叠加中毒。回合开始按层数扣血，再移除一层。', en: 'Gain Poison on entry or turn end. At turn start lose HP equal to stacks, then remove one.' },
  SPIKE: { zh: '进入时承受 5 点穿甲伤害。', en: 'Take 5 piercing damage on entry.' },
  RUNE_AMP: { zh: '在此出牌，攻击和格挡各加 3。', en: 'Cards played here gain +3 attack and +3 Block.' },
  CHASM: { zh: '普通敌人坠落即死，获得 5 金。英雄和首领承受 20 点伤害并弹回。', en: 'Falling enemies die and grant 5 gold. Heroes and bosses take 20 damage and bounce back.' },
};
