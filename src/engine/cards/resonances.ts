import type { Text, Tile } from '../types';
import type { Card, EffectStep, SigilId } from './types';

const ids = ['ember-impact','frost-ram','blink-blade','aegis-edge','hook-execution','venom-flare','storm-circuit',
  'launch-rig','overclock','flow','tidal-push','shadow-step','twinned','colossus'] as const;
export type ResonanceId = typeof ids[number];

export interface Resonance {
  id: ResonanceId;
  name: Text;
  recipe: Text;
  description: Text;
  mythic: Text;
}

function define(id: ResonanceId, zh: string, en: string, recipeZh: string, recipeEn: string,
  rulesZh: string, rulesEn: string, mythZh: string, mythEn: string): Resonance {
  return { id, name:{zh,en}, recipe:{zh:recipeZh,en:recipeEn}, description:{zh:rulesZh,en:rulesEn}, mythic:{zh:mythZh,en:mythEn} };
}

export const resonances: Resonance[] = [
  define('ember-impact','焚城冲撞','Siegefire','击退＋火焰','Push + Fire',
    '首次击退碰撞时，点燃落点及正交邻格，并对范围内敌人额外造成 4 伤害。','The first push collision ignites the landing cross and deals 4 extra damage to enemies there.','首次击退碰撞时点燃落点及正交邻格，对范围内敌人额外造成 8 伤害。','The first push impact ignites its cross and deals 8 extra damage to enemies there.'),
  define('frost-ram','冰川碎撞','Glacial Ram','击退＋冰霜','Push + Frost',
    '击退前施加 1 层冰缓，碰撞触发碎冰。','Apply 1 Chill before pushing so an impact can Shatter.','击退前施加 2 层冰缓，碰撞触发碎冰。击退额外增加 1 格，成品牌面已计入。','Apply 2 Chill before pushing to Shatter on impact. Push 1 extra tile, already included in the card’s printed distance.'),
  define('blink-blade','影袭突进','Blinkblade','位移＋近战攻击','Movement + melee attack',
    '落地后，下一次直接攻击穿甲并增加 4 伤害。','After moving, the next direct hit pierces Block and gains 4 damage.','落地后，下一次直接攻击穿甲并增加 8 伤害。','After moving, the next direct hit pierces Block and gains 8 damage.'),
  define('aegis-edge','铁壁反震','Aegis Reprisal','格挡＋攻击','Block + attack',
    '每次直接命中附加当前格挡 30% 的伤害。','Direct hits gain damage equal to 30% of current Block.','每次直接命中额外造成当前格挡 60% 的伤害。','Direct hits gain damage equal to 60% of current Block.'),
  define('hook-execution','锁喉处决','Hook Execution','拉近＋近战或范围攻击','Pull + melee or area attack',
    '敌人被拉至身边时，本牌对其直接命中的总伤害额外增加 50%。','Enemies pulled adjacent suffer 50% extra damage from this card’s direct hits.','敌人被拉至身边并存活时，再对其造成相当于本牌所有直接命中合计 100% 的伤害。','A surviving enemy pulled adjacent takes an extra hit equal to 100% of this card’s direct hit power against it.'),
  define('venom-flare','瘟火连爆','Plaguefire','火焰＋毒素','Fire + Poison',
    '对元素所命中的首个敌人额外施加 2 层中毒，立即触发爆燃。','Apply 2 additional Poison to the first enemy touched by an element, then Detonate immediately.','对元素命中的首个敌人额外施加 4 层中毒，立即触发爆燃。','Apply 4 additional Poison to the first enemy touched by an element and Detonate immediately.'),
  define('storm-circuit','极寒超导','Cryocircuit','雷电＋冰霜','Shock + Frost',
    '从元素落点沿相连导电格击穿敌方格挡，再造成 2 伤害。','From the elemental target, strip enemy Block along connected conduits and deal 2 damage.','从元素落点沿相连导电格清除敌方格挡，再造成 4 伤害。','Strip Block from enemies along connected conduits at the elemental target and deal 4 damage.'),
  define('launch-rig','机关弹射','Rig Launcher','召唤＋击退','Summon + push',
    '新召唤的机关立即向远离英雄的方向弹射 2 格。','Immediately launch the newly summoned construct 2 tiles away from the hero.','成功召唤的机关立即向外弹射 3 格。','Launch each newly summoned construct 3 tiles away from the hero.'),
  define('overclock','超频阵列','Overclock Array','召唤＋雷电或充能','Summon + Shock or charge',
    '成功召唤机关时，所有存活机关额外行动一次。','Whenever this card summons a construct, all living constructs take an extra action.','成功召唤时，所有存活友方机关额外行动两次。','After a successful summon, all living allied constructs take two extra actions.'),
  define('flow','思维超流','Thoughtflow','抽牌＋零费或返能','Draw + zero cost or energy refund',
    '若本回合已打出至少 3 张牌（含本牌），返还 1 能量。','Refund 1 Energy when this is the third or later card played this turn.','本回合已打出至少 3 张牌（含本牌）时，返还 2 能量。','Regain 2 Energy if this is at least the third card played this turn.'),
  define('tidal-push','串刺贯推','Skewering Tide','行攻击＋击退','Row attack + push',
    '本牌的行攻击命中的每个存活敌人再被推远 1 格。','Push each surviving enemy hit by the row attack 1 tile away.','本牌行攻击命中后仍存活的每个敌人额外被推远 2 格。','Push each surviving enemy hit by the row attack 2 additional tiles.'),
  define('shadow-step','幻影折跃','Phantom Fold','易位或背刺＋攻击','Swap or backstab + attack',
    '打出本牌后，恢复 1 次战术步。','Recover 1 tactical step after playing this card.','打出本牌后恢复 2 次战术步。','Recover 2 tactical steps after playing this card.'),
  define('twinned','双生极意','Twin Mastery','两张同名牌','Two copies of one card',
    '保持主牌费用，主效果数值乘 1.6，向下取整，只执行一组效果。','Keep the base cost. Multiply the base effect values by 1.6, round down and resolve them once.','主牌的可放大数值按 2 倍计入正文，只结算一组效果。','Scalable base values are doubled in the printed effects. Resolve the sequence once.'),
  define('colossus','秘术超载','Arcane Overload','两张费用均至少为 2 的牌','Both materials cost at least 2',
    '费用封顶 3。抽 1 张，首击额外造成 4 伤害，并获得本回合首次回响。','Cost caps at 3. Draw 1, deal 4 extra on the first hit, and share the once-per-turn Echo.','抽 2 张，首个直接命中额外造成 8 伤害，与回响印记共享每回合首次回响。','Draw 2. The first direct hit deals 8 extra damage. Share the once-per-turn repeat with Echo.'),
];
export const resonanceCatalog = Object.fromEntries(resonances.map(r => [r.id, r])) as Record<ResonanceId, Resonance>;

type Test = (card: Card) => boolean;
const has = (...kinds: EffectStep['kind'][]): Test => c => c.effects.some(e => kinds.includes(e.kind));
const element = (tile: Tile, sigil?: SigilId): Test => c =>
  c.effects.some(e => e.kind === 'SET_TILE' && e.tile === tile) || (!!sigil && c.sigils.includes(sigil));
const attack = has('DAMAGE','ROW_DAMAGE','BLOCK_SLAM');
const melee: Test = c => attack(c) && (c.range === 'MELEE' || c.range === 'REACH_2');
const area: Test = c => melee(c) || has('ROW_DAMAGE')(c) || c.effects.some(e => !!e.shape);
const fire = element('FIRE','IGNITE'), frost = element('FROST','CHILL'), shock = element('SHOCK','VOLT');
const pushes: Test = c => has('PUSH')(c) || c.sigils.includes('FORCE');
const summons = has('SUMMON');
const draws: Test = c => has('DRAW')(c) || c.sigils.includes('SWIFT');
const refunds: Test = c => c.cost === 0 || c.sigils.includes('REFUND') || has('GAIN_ENERGY')(c);
const row: Test = c => c.targeting === 'ROW' && c.range !== 'AROUND_HERO' && has('ROW_DAMAGE')(c);
const swapOrRear: Test = c => has('SWAP')(c) || melee(c);

const combinations: [ResonanceId, Test, Test][] = [
  ['launch-rig',summons,pushes], ['overclock',summons,c => shock(c) || has('OVERCHARGE')(c)],
  ['venom-flare',fire,element('POISON')], ['storm-circuit',shock,frost],
  ['ember-impact',pushes,fire], ['frost-ram',pushes,frost], ['tidal-push',row,pushes],
  ['hook-execution',has('PULL'),area], ['blink-blade',has('MOVE','REWIND'),melee],
  ['aegis-edge',has('BLOCK'),attack], ['flow',draws,refunds], ['shadow-step',swapOrRear,attack],
];

/** Prefer the base’s contribution when several recipes fit; a single recipe works in either order. */
export function matchResonance(base: Card, catalyst: Card): ResonanceId | undefined {
  if (base.id === catalyst.id) return 'twinned';
  if (base.cost >= 2 && catalyst.cost >= 2) return 'colossus';
  const forward = combinations.find(([,a,b]) => a(base) && b(catalyst));
  return (forward ?? combinations.find(([,a,b]) => a(catalyst) && b(base)))?.[0];
}
