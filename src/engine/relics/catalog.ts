import type { HeroId } from '../cards/types';
import type { Text } from '../types';

export type RelicRarity = 'common' | 'uncommon' | 'rare' | 'boss' | 'shop';
export type RelicHook = 'passive' | 'onCombatStart' | 'onTurnStart' | 'onCardPlay' | 'onCollision' |
  'onReaction' | 'onKill' | 'onConstructSummon' | 'onTurnEnd' | 'onCharmUse';
export type RelicReward = 'block' | 'draw' | 'energy' | 'heal' | 'gold' | 'counter' | 'poison' | 'chill' | 'turret' | 'step';
export type RelicFilter = 'attack' | 'skill' | 'fused' | 'power' | 'emptyEnergy' | 'wounded' | 'wall' | 'unit' |
  'MELT' | 'SUPERCONDUCT' | 'DETONATE' | 'OVERLOAD' | 'SHATTER' | 'longShot' | 'resonant' | 'mythic';
export interface Relic {
  id: string;
  name: Text;
  description: Text;
  rarity: RelicRarity;
  hook: RelicHook;
  rewards: Partial<Record<RelicReward, number>>;
  filter?: RelicFilter;
  limit?: 'battle' | 'turn';
}

export const starterRelics: Record<HeroId, string> = {
  vanguard: 'iron-bracer', elementalist: 'prism', artificer: 'clockwork-core', chronoblade:'refracting-hourglass',
};
const triggers: Record<RelicHook, Text> = {
  passive: { zh: '持续生效', en: 'Always active' },
  onCombatStart: { zh: '战斗开始', en: 'At combat start' },
  onTurnStart: { zh: '回合开始', en: 'At turn start' },
  onCardPlay: { zh: '打出卡牌后', en: 'After playing a card' },
  onCollision: { zh: '碰撞后', en: 'After a collision' },
  onReaction: { zh: '元素反应后', en: 'After a reaction' },
  onKill: { zh: '非召唤敌人阵亡后', en: 'After an original encounter enemy dies' },
  onConstructSummon: { zh: '友方机关入场后', en: 'After summoning an allied construct' },
  onTurnEnd: { zh: '结束回合时', en: 'At turn end' },
  onCharmUse: { zh: '使用符石后', en: 'After using a charm' },
};
const conditions: Record<RelicFilter, Text> = {
  longShot:{zh:'同行或远程攻击牌',en:'Row or ranged attack'}, resonant:{zh:'共鸣牌',en:'Resonant card'},
  mythic:{zh:'传奇牌',en:'Mythic card'},
  attack: { zh: '攻击牌', en: 'Attack cards' }, skill: { zh: '技艺牌', en: 'Skill cards' },
  fused: { zh: '融合牌', en: 'Fused cards' }, power: { zh: '能力牌', en: 'Power cards' },
  emptyEnergy: { zh: '剩余能量为零', en: 'with zero Energy' }, wounded: { zh: '生命不高于半数', en: 'at half HP or less' },
  wall: { zh: '撞墙', en: 'wall impact' }, unit: { zh: '单位相撞', en: 'unit impact' },
  MELT: { zh: '融化', en: 'Melt' }, SUPERCONDUCT: { zh: '超导', en: 'Superconduct' },
  DETONATE: { zh: '爆燃', en: 'Detonate' }, OVERLOAD: { zh: '过载', en: 'Overload' }, SHATTER: { zh: '碎冰', en: 'Shatter' },
};
const gains: Record<RelicReward, Text> = {
  step:{zh:'本回合步移',en:'tactical steps this turn'},
  block: { zh: '格挡', en: 'Block' }, draw: { zh: '抽牌', en: 'draw' }, energy: { zh: '能量', en: 'Energy' },
  heal: { zh: '回复生命', en: 'HP healed' }, gold: { zh: '战利金币', en: 'loot gold' },
  counter: { zh: '反击', en: 'retaliation' }, poison: { zh: '最近敌人中毒', en: 'Poison on nearest enemy' },
  chill: { zh: '最近敌人冰缓', en: 'Chill on nearest enemy' }, turret: { zh: '1 张 0 费消耗的「部署微光炮台」（全场空格自选架设，回合末向同行最近敌人射击 4 点）', en: 'a 0-cost temporary Deploy Glimmer Turret card (place on any empty tile; shoots nearest enemy in its row for 4 at turn end)' },
};

function relic(id: string, zh: string, en: string, rarity: RelicRarity, hook: RelicHook,
  rewards: Relic['rewards'], limit?: Relic['limit'], filter?: RelicFilter): Relic {
  const rules = (lang: keyof Text) => {
    const condition = filter ? ' (' + conditions[filter][lang] + ')' : '';
    const limits = limit === 'turn' ? { zh: '，每回合一次', en: ', once per turn' } :
      limit === 'battle' ? { zh: '，每战一次', en: ', once per battle' } : { zh: '', en: '' };
    const effects = (Object.keys(rewards) as RelicReward[]).map(key => '+' + rewards[key] + ' ' + gains[key][lang]);
    return triggers[hook][lang] + condition + ' · ' + effects.join(' / ') + limits[lang];
  };
  return { id, name: { zh, en }, description: { zh: rules('zh'), en: rules('en') }, rarity, hook, rewards, limit, filter };
}

export const relics: Relic[] = [
  { id:'refracting-hourglass',name:{zh:'折光沙漏',en:'Refracting Hourglass'},rarity:'common',hook:'passive',rewards:{},
    description:{zh:'每回合首次主动移位时，在出发格留下一道时间残影。最多保有两道，下一次直接攻击由残影从各自位置复刻首段伤害。',
      en:'The first voluntary move each turn leaves a time afterimage on the departure tile. Keep up to two. Each repeats the first damage step of your next direct attack from its own tile.'} },
  { id:'pocket-crucible', name:{zh:'随身坩埚',en:'Pocket Crucible'}, rarity:'rare', hook:'onCardPlay', rewards:{},
    description:{zh:'每场战斗首次打出两张满足共鸣配方的基础牌时，把其零费临时融合牌放入手牌，满手则置于抽牌堆顶。打出后消散。',en:'The first two compatible base cards played each battle create a free hybrid in hand, or on top of your draw pile if full. It exhausts on play.'} },
  { id:'longhaft-rune', name:{zh:'长柄符文',en:'Longhaft Rune'}, rarity:'uncommon', hook:'passive', rewards:{},
    description:{zh:'贴身牌的目标距离从 1 格延长到 2 格。背刺仍然生效。',en:'Melee cards can reach targets two tiles away and keep their backstab bonus.'} },
  { id:'resonance-fork', name:{zh:'共鸣音叉',en:'Resonance Fork'}, rarity:'rare', hook:'passive', rewards:{},
    description:{zh:'共鸣词条造成的额外伤害增加 35%，向下取整。',en:'Bonus damage from resonance increases by 35%, rounded down.'} },
  relic('sightline-glass','观星照尺','Sightline Glass','uncommon','onCardPlay',{block:4},'turn','longShot'),
  relic('echo-foil','回声金箔','Echo Foil','shop','onCardPlay',{draw:1},'turn','resonant'),
  relic('mythic-spindle','玄金纺锤','Gilt Spindle','boss','onCardPlay',{step:1,energy:1},'battle','mythic'),
  relic('iron-bracer', '玄铁护腕', 'Blacksteel Bracer', 'common', 'onCollision', { block: 6, draw: 1 }, 'battle'),
  relic('prism', '三相棱晶', 'Trine Prism', 'common', 'onReaction', { energy: 1 }, 'turn'),
  relic('clockwork-core', '发条核心', 'Clockwork Core', 'common', 'onCombatStart', { turret: 1 }, 'battle'),

  relic('basalt-buckle', '玄武石扣', 'Basalt Clasp', 'common', 'onCombatStart', { block: 6 }),
  relic('route-notes', '斥候手札', 'Scout’s Notes', 'common', 'onCombatStart', { draw: 1 }),
  relic('warm-cup', '温玉茶盏', 'Jade Teacup', 'common', 'onCombatStart', { heal: 2 }),
  relic('brass-reserve', '黄铜储能环', 'Brass Reserve', 'uncommon', 'onCombatStart', { energy: 1 }),
  relic('serpent-fang', '青蛇牙', 'Adder Fang', 'common', 'onCombatStart', { poison: 3 }),
  relic('cold-flute', '寒笛', 'Glacier Flute', 'uncommon', 'onCombatStart', { chill: 2 }),
  relic('duelist-pin', '决斗领针', 'Duelist Pin', 'uncommon', 'onCombatStart', { counter: 5, block: 2 }),

  relic('slate-plates', '青石鳞片', 'Slate Scales', 'common', 'onTurnStart', { block: 2 }),
  relic('winter-clock', '冬至时钟', 'Solstice Clock', 'rare', 'onTurnStart', { chill: 1 }),
  relic('field-journal', '阵图册页', 'Field Journal', 'rare', 'onTurnStart', { draw: 1 }),
  relic('heart-ember', '续命心火', 'Kindled Heart', 'boss', 'onTurnStart', { energy: 1 }, undefined, 'wounded'),
  relic('waking-root', '复苏根须', 'Waking Root', 'rare', 'onTurnStart', { heal: 2 }, undefined, 'wounded'),
  relic('thorn-wreath', '荆棘冠', 'Thorn Wreath', 'rare', 'onTurnStart', { counter: 3 }),
  relic('plague-needle', '疫针', 'Plague Needle', 'uncommon', 'onTurnStart', { poison: 1 }),
  relic('rally-horn', '再起号角', 'Rally Horn', 'uncommon', 'onTurnStart', { block: 5 }, undefined, 'wounded'),

  relic('sword-knot', '剑穗', 'Sword Tassel', 'common', 'onCardPlay', { block: 2 }, 'turn', 'attack'),
  relic('librarian-key', '藏书钥', 'Archive Key', 'uncommon', 'onCardPlay', { draw: 1 }, 'turn', 'skill'),
  relic('golden-seam', '金缮钉', 'Kintsugi Stud', 'rare', 'onCardPlay', { block: 4 }, 'turn', 'fused'),
  relic('forge-alembic', '熔匠蒸瓶', 'Forge Alembic', 'boss', 'onCardPlay', { energy: 1 }, 'turn', 'fused'),
  relic('power-loom', '织印梭', 'Sigil Shuttle', 'rare', 'onCardPlay', { draw: 2 }, 'battle', 'power'),
  relic('last-candle', '残烛', 'Last Candle', 'shop', 'onCardPlay', { block: 3 }, 'turn', 'emptyEnergy'),
  relic('merchants-seal', '行商私印', 'Merchant Seal', 'shop', 'onCardPlay', { gold: 2 }, 'turn', 'fused'),
  relic('silver-quill', '银羽笔', 'Silver Quill', 'uncommon', 'onCardPlay', { draw: 1 }, 'turn', 'attack'),

  relic('quarry-coin', '采石钱', 'Quarry Coin', 'common', 'onCollision', { gold: 3 }, 'turn', 'wall'),
  relic('rampart-ring', '城垛指环', 'Rampart Ring', 'common', 'onCollision', { block: 3 }, 'turn', 'wall'),
  relic('bruisers-bell', '裂拳铃', 'Brawler Bell', 'uncommon', 'onCollision', { draw: 1, block: 3 }, 'turn', 'unit'),
  relic('heavy-flywheel', '铸铁飞轮', 'Iron Flywheel', 'rare', 'onCollision', { energy: 1 }, 'turn', 'unit'),
  relic('amber-shin', '琥珀胫甲', 'Amber Greave', 'uncommon', 'onCollision', { heal: 2 }, 'turn'),
  relic('iron-dahlia', '铁牡丹', 'Iron Dahlia', 'rare', 'onCollision', { counter: 3 }, 'turn'),
  relic('stone-viper', '石蝰像', 'Stone Viper', 'uncommon', 'onCollision', { poison: 2 }, 'turn'),

  relic('steam-lens', '蒸汽透镜', 'Steam Lens', 'common', 'onReaction', { draw: 1 }, 'turn', 'MELT'),
  relic('copper-mirror', '紫铜镜', 'Copper Mirror', 'uncommon', 'onReaction', { block: 5 }, 'turn', 'SUPERCONDUCT'),
  relic('cinder-purse', '余烬钱袋', 'Cinder Purse', 'shop', 'onReaction', { gold: 5 }, 'turn', 'DETONATE'),
  relic('arc-dynamo', '电弧轮', 'Arc Dynamo', 'rare', 'onReaction', { energy: 1, block: 2 }, 'turn', 'OVERLOAD'),
  relic('ice-brooch', '碎冰胸针', 'Ice Brooch', 'uncommon', 'onReaction', { chill: 2 }, 'turn', 'SHATTER'),
  relic('quicksilver', '水银滴', 'Quicksilver Drop', 'rare', 'onReaction', { heal: 2, draw: 1 }, 'battle'),
  relic('alchemist-folio', '炼金残卷', 'Alchemist Folio', 'rare', 'onReaction', { draw: 1 }, 'turn'),

  relic('hunters-pouch', '猎人腰包', 'Hunter Pouch', 'common', 'onKill', { gold: 4 }),
  relic('menders-thread', '补血红线', 'Mender Thread', 'common', 'onKill', { heal: 2 }),
  relic('deathwatch', '守夜漏刻', 'Deathwatch', 'uncommon', 'onKill', { draw: 1 }, 'turn'),
  relic('sky-sickle', '穹镰', 'Sky Sickle', 'boss', 'onKill', { energy: 1 }, 'turn'),
  relic('widows-clasp', '守灵银扣', 'Mourner Clasp', 'uncommon', 'onKill', { block: 4 }),
  relic('bone-chalice', '白骨盏', 'Bone Chalice', 'rare', 'onKill', { poison: 3 }),
  relic('ice-epitaph', '寒冰墓铭', 'Frost Epitaph', 'rare', 'onKill', { chill: 1, heal: 1 }),

  relic('mica-sheet', '云母片', 'Mica Sheet', 'common', 'onConstructSummon', { block: 3 }),
  relic('coil-notebook', '线圈笔记', 'Coil Notebook', 'uncommon', 'onConstructSummon', { draw: 1 }, 'turn'),
  relic('pulse-cell', '脉冲电池', 'Pulse Cell', 'rare', 'onConstructSummon', { energy: 1 }, 'turn'),
  relic('makers-stamp', '工坊戳记', 'Maker Stamp', 'shop', 'onConstructSummon', { gold: 3 }, 'turn'),
  relic('repair-kit', '修补匣', 'Repair Kit', 'uncommon', 'onConstructSummon', { heal: 2 }, 'turn'),
  relic('toxic-lubricant', '毒油罐', 'Toxic Lubricant', 'uncommon', 'onConstructSummon', { poison: 2 }),

  relic('night-shell', '夜鳞', 'Night Scale', 'common', 'onTurnEnd', { block: 2 }),
  relic('empty-scabbard', '空剑鞘', 'Empty Scabbard', 'shop', 'onTurnEnd', { block: 4 }, undefined, 'emptyEnergy'),
  relic('thorn-gate', '棘门绳结', 'Thorn Gate', 'uncommon', 'onTurnEnd', { counter: 2 }),
  relic('last-ration', '应急口粮', 'Last Ration', 'uncommon', 'onTurnEnd', { heal: 3 }, 'battle', 'wounded'),
  relic('venom-vial', '蛇髓瓶', 'Marrow Vial', 'common', 'onTurnEnd', { poison: 1 }, undefined, 'emptyEnergy'),
  relic('winter-moon', '霜月坠', 'Frost Moon', 'boss', 'onTurnEnd', { chill: 1, block: 3 }, undefined, 'emptyEnergy'),
  relic('toll-stone', '渡口筹', 'Ferryman Token', 'shop', 'onTurnEnd', { gold: 2 }, undefined, 'emptyEnergy'),
  {id:'wide-belt',name:{zh:'宽纹腰带',en:'Wide Runic Belt'},rarity:'shop',hook:'passive',rewards:{},
    description:{zh:'符石腰带容量从 3 格增至 5 格。',en:'Increase charm belt capacity from 3 slots to 5.'}},
  {id:'alchemical-amplifier',name:{zh:'炼金扩增器',en:'Alchemical Amplifier'},rarity:'rare',hook:'passive',rewards:{},
    description:{zh:'符石给予的资源、层数、推拉距离、锻造张数及直接伤害提高 50%，向下取整。',en:'Charm resources, stacks, push and pull distances, upgrade counts and direct damage increase by 50%, rounded down.'}},
  {id:'starlight-satchel',name:{zh:'星辉石袋',en:'Starlight Satchel'},rarity:'boss',hook:'passive',rewards:{},
    description:{zh:'进入首领战时，若腰带有空格，获得一枚随机稀有符石。',en:'At the start of each boss fight, gain a random rare charm if the belt has room.'}},
  relic('ward-clasp','御印扣','Ward Clasp','common','onCharmUse',{block:3}),
  relic('scribe-clasp','抄录扣','Scribe Clasp','uncommon','onCharmUse',{draw:2,energy:1},'battle'),
];

export const relicCatalog = new Map(relics.map(entry => [entry.id, entry]));
const starters = new Set(Object.values(starterRelics));
export function relicPool(rarity?: RelicRarity, owned: readonly string[] = []): Relic[] {
  return relics.filter(entry => !starters.has(entry.id) && !owned.includes(entry.id) && (!rarity || entry.rarity === rarity));
}
