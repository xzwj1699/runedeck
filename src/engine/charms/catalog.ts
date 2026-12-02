import type { Text } from '../types';

export type CharmRarity = 'common' | 'uncommon' | 'rare';
function stone<I extends string>(id:I,rarity:CharmRarity,zh:string,en:string,descriptionZh:string,descriptionEn:string) {
  return {id,rarity,name:{zh,en},description:{zh:descriptionZh,en:descriptionEn}};
}
export const charms = [
  stone('tidal-stone','rare','推浪石','Tidal Stone','从右至左，将所有存活敌人向右推 2 格；撞击与地形照常结算。','Starting on the right, push every living enemy 2 tiles right. Resolve collisions and terrain.'),
  stone('blink-stone','uncommon','移形石','Blink Stone','瞬移到任意可达空格，触发落脚地形；锁链仍能封行。','Teleport to an empty tile and trigger its terrain. A locked row still binds you.'),
  stone('fire-flask','common','烈焰瓶','Flame Flask','将所选格和正交邻格涂成烈焰，立即触发接触与反应。','Paint the target and its cardinal neighbors Fire, resolving contact and reactions.'),
  stone('frost-flask','common','寒霜瓶','Frost Flask','将所选格和正交邻格涂成冰霜，立即触发接触与反应。','Paint the target and its cardinal neighbors Frost, resolving contact and reactions.'),
  stone('storm-net','uncommon','雷网石','Storm Net','将所选整行涂成导电格，再对连通区内每个单位放电 5 点。','Paint a row Conduit, then shock each occupant in its connected network once for 5.'),
  stone('venom-flask','common','毒雾瓶','Venom Flask','在十字范围铺毒，格内单位承受 2 层中毒。毒沼接触计入这 2 层。','Paint the target and cardinal neighbors Venom. Apply 2 Poison to occupants, including terrain contact.'),
  stone('echo-stone','rare','回响石','Echo Stone','下一张牌强制回响一次，即使本回合已回响。伤害和格挡按 60% 结算。','Your next card echoes once, even after an Echo this turn. Repeat damage and Block at 60%.'),
  stone('energy-stone','common','充能石','Energy Stone','本回合获得 2 点能量。','Gain 2 Energy this turn.'),
  stone('insight-stone','common','灵光石','Insight Stone','立即抽 3 张牌，至当前手牌上限为止。','Draw 3 cards now, up to your current hand limit.'),
  stone('aegis-stone','common','神佑石','Aegis Stone','立即获得 16 点格挡。','Gain 16 Block immediately.'),
  stone('sunder-stone','uncommon','破甲石','Sunder Stone','清除一名敌人的全部格挡，并施加 2 层易伤。','Remove all Block from one enemy and apply 2 Vulnerable.'),
  stone('stride-stone','common','步移石','Stride Stone','本回合获得 2 次额外免费步移。冰缓的能量附加费仍生效。','Gain 2 tactical steps this turn. Chill still charges its movement surcharge.'),
  stone('forge-stone','rare','锻造石','Forge Stone','本战随机升级至多 2 张可升级手牌，永久卡组保持原样。','Upgrade up to 2 randomly selected eligible cards in your hand for this battle.'),
  stone('overclock-stone','uncommon','造物超频石','Overclock Stone','所有存活友方机关获得 2 层过载并立即额外行动一次。','Give every living allied construct 2 charge, then trigger one extra action.'),
  stone('afterimage-stone','uncommon','残影凝结石','Afterimage Stone','在任意空格或脚下留下残影；下次直接攻击按影格射程复刻，上限 2 枚。','Place an afterimage on an empty tile or your own. Up to two can repeat your next direct hit from their positions.'),
  stone('healing-dew','uncommon','治疗甘露','Healing Dew','回复 12 点生命，最高至生命上限。','Heal 12 HP, up to maximum HP.'),
  stone('melt-stone','rare','熔解石','Melting Stone','从上至下、从左至右引爆棋盘各格的元素组合。格内状态或正交邻格提供第二元素，每格至多反应一次。','Ignite elemental pairs across the board in reading order. An occupant’s status or cardinal neighbor supplies the second element. Each tile reacts at most once.'),
  stone('hook-stone','common','钩锁石','Grapnel Stone','将一名敌人向英雄拉近 2 格，沿途结算碰撞和地形。','Pull an enemy 2 tiles toward the hero, resolving collisions and terrain.'),
  stone('spike-stone','common','尖刺石','Spike Stone','在一格布置尖刺。格内已有单位时，立即对其造成 5 点穿透伤害。','Lay Spikes on a tile. Immediately deal 5 piercing damage to its occupant.'),
  stone('purify-stone','uncommon','净化石','Purifying Stone','清除一个友方单位的灼烧、冰缓、中毒和易伤。','Remove all Burn, Chill, Poison and Vulnerable from an ally.'),
];
export type CharmId = typeof charms[number]['id'];
export interface Charm {id:CharmId;rarity:CharmRarity;name:Text;description:Text}
export const charmCatalog = new Map<CharmId,Charm>(charms.map(c=>[c.id,c]));
export function isCharmId(value:unknown):value is CharmId {
  return typeof value==='string' && charmCatalog.has(value as CharmId);
}
export function beltCapacity(relics:readonly string[]=[]):number {
  return relics.includes('wide-belt')?5:3;
}
