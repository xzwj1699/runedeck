import type { Text } from '../types';
import type { MapNode } from './mapGen';

function rule<const Id extends string>(id:Id,zh:string,en:string,detail:string,english:string) {
  return {id,name:{zh,en},description:{zh:detail,en:english}} satisfies {id:Id;name:Text;description:Text};
}

export const customRules=[
  rule('mixed-deck','万牌同源','Open Library','奖励与商店从全职业及中立牌共156张中抽选，包含基础牌、状态与诅咒。','Rewards and shops draw from all 156 cards, including starters, statuses and curses.'),
  rule('opening-forge','炉火先行','Opening Forge','第一幕起点变为免费熔炉，可融合一次、铭刻一次。','The first room is a free forge with one fusion and one imprint.'),
  rule('heavy-impact','重力碰撞','Heavy Impact','撞墙、撞击单位的基础碰撞伤害翻倍。','Double base wall and unit collision damage.'),
  rule('glass-cannon','玻璃大炮','Glass Cannon','所有单位受到的伤害翻倍，再由格挡吸收；首领保护仍生效。','Double damage to all units before Block. Boss protections still apply.'),
  rule('wild-tiles','元素潮涌','Wild Tiles','每个玩家回合开始时，随机一格涂上不同于原地形的火、冰、雷或毒，照常触发反应。','At the start of each player turn, paint a random tile with a different fire, frost, shock or poison element. Reactions apply.'),
  rule('endless-steps','无尽步移','Endless Steps','步移不限次数且免除冰缓能量消耗。只能踏入相邻合法空格，照常触发地形。','Step any number of times at zero Energy, even while Chilled. Adjacency, blockers and terrain still apply.'),
  rule('twin-heirlooms','双重传承','Twin Heirlooms','开局获得两件不同的种子随机首领遗物。','Start with two distinct boss relics chosen by the seed.'),
  rule('elite-map','精英远征','Elite Expedition','各幕全部普通战斗升级为精英；其他房间类型保持原样。','Every ordinary battle on every map becomes an elite encounter.'),
  rule('deep-hand','深谋广握','Deep Hand','每回合抽牌由5张增至7张，手牌上限由9张增至11张。','Draw 7 cards each turn and hold up to 11.'),
  rule('loaded-purse','冒险津贴','Loaded Purse','开局额外获得50金币。','Start with 50 extra gold.'),
  rule('charged-core','充能核心','Charged Core','每场战斗的基础能量上限由3增至4。','Start every battle with a base Energy capacity of 4.'),
  rule('field-kit','应急行囊','Field Kit','开局符石腰带中装入一枚神佑石和一份治疗甘露。','Start with an Aegis Stone and Healing Dew in your belt.'),
  rule('marked-blade','汲血刻印','Marked Blade','起始牌组的第一张牌附带汲血印记。','Imprint LEECH on the first card of the starting deck.'),
  rule('bounty','赏金契约','Bounty Contract','每场胜利额外获得12金币。','Earn 12 extra gold for each battle won.'),
  rule('battle-ward','守护律动','Battle Ward','每个玩家回合开始时获得3点格挡。','Gain 3 Block at the beginning of every player turn.'),
] as const;

export type CustomRuleId=typeof customRules[number]['id'];
const ids=new Set<string>(customRules.map(r=>r.id));

export function validCustomRules(v:unknown):v is CustomRuleId[] {
  return Array.isArray(v) && v.length<=ids.size && new Set(v).size===v.length &&
    [...v].every(id=>typeof id==='string' && ids.has(id));
}

export function customizeMap(map:MapNode[],mutators?:readonly CustomRuleId[]):void {
  if(mutators?.includes('elite-map')) for(const node of map) if(node.type==='battle') node.type='elite';
}
