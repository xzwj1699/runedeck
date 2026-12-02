import { reactionNames } from '../elements';
import type { Reaction,Text } from '../types';

export const reactions: Record<Reaction, Text> = {
  MELT:{zh:'烈焰与冰霜相遇。清空目标冰缓，并造成额外 10 点伤害。',en:'Fire meets Frost. Clear Chill and deal 10 bonus damage to the target.'},
  SUPERCONDUCT:{zh:'冰霜与导电相遇。清空目标及十字邻格所有单位的格挡，施加 2 层易伤。',en:'Frost meets Shock. Strip all Block and apply 2 Vulnerable in a cross.'},
  DETONATE:{zh:'烈焰与毒沼相遇。消耗目标的中毒层数，对目标和十字邻格造成层数两倍的伤害。',en:'Fire meets Poison. Consume the target’s Poison and deal twice its stacks in a cross.'},
  OVERLOAD:{zh:'烈焰与导电相遇。对十字范围造成 6 点伤害，并向外击退相邻单位 1 格。',en:'Fire meets Shock. Deal 6 in a cross and push adjacent units one tile outward.'},
  SHATTER:{zh:'冰霜地形或冰缓单位卷入碰撞时，碰撞伤害翻倍。',en:'A collision involving Frost terrain or a Chilled unit doubles the impact damage.'},
};

export const reactionRules = new Map<string,{name:Text;description:Text}>((Object.keys(reactions) as Reaction[]).map(id=>[id,{name:reactionNames[id],description:reactions[id]}]));
