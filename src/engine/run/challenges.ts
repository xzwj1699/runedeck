import { PRNG } from '../prng';
import type { Text } from '../types';

const label = (zh: string, en: string): Text => ({ zh, en });
const modifier = (zh: string, en: string, description: string, english: string) =>
  ({ name: label(zh, en), description: label(description, english) });

export const mutators = {
  conduit: modifier('全图导电', 'Copper World', '每场战斗的 15 个初始格全部导电。', 'Every battle begins with 15 conductive tiles.'),
  impact: modifier('双倍碰撞', 'Heavy Gravity', '撞墙与单位碰撞伤害翻倍，碎冰可再翻倍。', 'Double wall and unit collision damage. Shatter can double it again.'),
  forge: modifier('炉火初燃', 'First Forge', '第一幕起点成为熔炉，可融合并铭刻一次。', 'Begin Act I at a forge for a fusion and an imprint.'),
  surge: modifier('能量澎湃', 'Power Surge', '每回合基础能量上限由 3 增为 4。', 'Start every turn with 4 base Energy instead of 3.'),
  purse: modifier('满囊行商', 'Loaded Purse', '额外携带 40 金币启程。', 'Begin with 40 extra gold.'),
  heirloom: modifier('古物传承', 'Heirloom', '开局额外获得本日指定的一件普通遗物。', 'Begin with an additional common relic chosen for the day.'),
  swift: modifier('迅捷起笔', 'Quick Inscription', '第一张初始牌获得迅捷印记，打出时抽 1。', 'Your first starter card gains Swift and draws a card on play.'),
  bounty: modifier('悬赏远征', 'Bounty Hunt', '每场战斗的胜利奖励增加 10 金币。', 'Victories award an additional 10 gold.'),
};
export type MutatorId = keyof typeof mutators;
const ids = Object.keys(mutators) as MutatorId[];
export interface DailyChallenge { date: string; seed: number; mutators: [MutatorId, MutatorId] }

/** Validate a caller-supplied local calendar day using Gregorian leap-year rules, without reading a clock. */
export function validDailyDate(date: string): boolean {
  if (!/^\d{8}$/.test(date)) return false;
  const year = Number(date.slice(0, 4)), month = Number(date.slice(4, 6)), day = Number(date.slice(6));
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
}
export function dailyChallenge(date: string): DailyChallenge {
  if (!validDailyDate(date)) throw new RangeError('Expected a valid local calendar day in YYYYMMDD form');
  const seed = Number(date);
  const [first, second] = new PRNG(seed ^ 0x9713a65).shuffle([...ids]);
  return { date, seed, mutators: [first, second] };
}
export const hasMutator = (daily: DailyChallenge | undefined, id: MutatorId): boolean => daily?.mutators.includes(id) ?? false;

interface Difficulty {
  hpScale: number; initialGold: number; strength: number; maxHpLoss: number; priceScale: number;
  restFraction: number; eliteHp: number; lootPenalty: number; actHeal: number; bossStrength: number; bossHp: number;
}
const base: Difficulty = {
  hpScale: 1, initialGold: 65, strength: 0, maxHpLoss: 0, priceScale: 1,
  restFraction: .3, eliteHp: 1, lootPenalty: 0, actHeal: .25, bossStrength: 0, bossHp: 1,
};
function tier(level: number, zh: string, en: string, desc: string, english: string, rules: Partial<Difficulty>) {
  return { level, ...modifier(zh, en, desc, english), rules };
}
export const ascensions = [
  tier(1, '顽石', 'Endurance', '初始敌人生命增加 10%。', 'Encounter enemies gain 10% max HP.', { hpScale: 1.1 }),
  tier(2, '路税', 'Road Tax', '开局金币减少 12。', 'Start with 12 less gold.', { initialGold: 53 }),
  tier(3, '厉兵', 'Sharpened Arms', '初始敌人力量增加 1。', 'Encounter enemies start with 1 extra Strength.', { strength: 1 }),
  tier(4, '旧伤', 'Old Wounds', '英雄生命上限减少 5。', 'Lose 5 starting max HP.', { maxHpLoss: 5 }),
  tier(5, '物稀', 'Scarcity', '所有商店价格提高 20%，向上取整。', 'Shop prices rise 20%, rounded up.', { priceScale: 1.2 }),
  tier(6, '冷焰', 'Cold Embers', '篝火仅恢复 20% 最大生命。', 'Campfires restore 20% max HP.', { restFraction: .2 }),
  tier(7, '精钢', 'Tempered Elites', '精英房初始敌人生命再提高 20%。', 'Enemies in elite rooms gain a further 20% max HP.', { eliteHp: 1.2 }),
  tier(8, '薄赏', 'Lean Spoils', '每场战斗奖励减少 6 金币。', 'Combat rewards yield 6 less gold.', { lootPenalty: 6 }),
  tier(9, '短歇', 'Brief Respite', '幕间只恢复 12.5% 最大生命。', 'Recover only 12.5% max HP between acts.', { actHeal: .125 }),
  tier(10, '终局', 'Endgame', '首领生命再提高 25%，力量额外增加 2。', 'Bosses gain another 25% HP and 2 extra Strength.', { bossHp: 1.25, bossStrength: 2 }),
];

export function difficulty(level: number): Difficulty {
  if (!Number.isInteger(level) || level < 0 || level > 10) throw new RangeError('Ascension must be an integer from 0 to 10');
  return Object.assign({ ...base }, ...ascensions.slice(0, level).map(tier => tier.rules));
}
