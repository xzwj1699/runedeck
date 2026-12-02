import { registeredRange } from './rangeRegistry';
import type { Text, Tile } from '../types';
import { tileNames } from '../terrain';
import { copyCard, type Card, type CardType, type EffectStep, type Rarity, type SigilId, type TargetRule } from './types';

interface SpellStep { effect: EffectStep; words: Text }
const step = (kind: EffectStep['kind'], amount: number, zh: string, en: string): SpellStep =>
  ({ effect: { kind, amount }, words: { zh, en } });
const hit = (n: number) => step('DAMAGE', n, `造成 ${n} 点伤害`, `deal ${n} damage`);
const rowHit = (n: number) => step('ROW_DAMAGE', n, `对目标行敌人造成 ${n} 点伤害`, `deal ${n} damage to the enemy row`);
const guard = (n: number) => step('BLOCK', n, `获得 ${n} 点格挡`, `gain ${n} Block`);
const push = (n: number) => step('PUSH', n, `向外推 ${n} 格`, `push ${n} tiles away`);
const pull = (n: number) => step('PULL', n, `向自身拉近 ${n} 格`, `pull ${n} tiles toward you`);
const draw = (n: number) => step('DRAW', n, `抽 ${n} 张牌`, `draw ${n}`);
const energy = (n: number) => step('GAIN_ENERGY', n, `获得 ${n} 点能量`, `gain ${n} energy`);
const move = step('MOVE', 4, '跃至 2–4 格外的空位', 'blink 2–4 tiles to an empty space');
const swap = step('SWAP', 1, '与目标易位', 'swap with the target');

function paint(tile: Tile, shape?: 'row' | 'cross'): SpellStep {
  const area = shape === 'row' ? ['整行','the row'] : shape === 'cross' ? ['目标及正交邻格','the target and orthogonal neighbors'] : ['目标格','the target tile'];
  return { effect: { kind: 'SET_TILE', amount: 0, tile, ...(shape && { shape }) },
    words: { zh: `将${area[0]}织为${tileNames[tile].zh}`, en: `paint ${area[1]} with ${tileNames[tile].en}` } };
}

function spell(id: string, zh: string, en: string, rarity: Rarity, cost: number, type: CardType,
  targeting: TargetRule, steps: SpellStep[], sigils: SigilId[] = []): Card {
  const rules = steps.map(s => s.words.en).join(', then ');
  return { id, ...registeredRange(id), name: { zh, en }, hero: 'elementalist', rarity, type, cost, targeting, sigils,
    effects: steps.map(s => s.effect), upgraded: false,
    description: { zh: steps.map(s => s.words.zh).join('，') + '。', en: rules[0].toUpperCase() + rules.slice(1) + '.' } };
}

export const elementalistCards = [
  spell('ember-stitch','烬线','Ember Stitch','starter',1,'attack','ANY_ENEMY',[hit(5),paint('FIRE')]),
  spell('rime-stitch','霜梭','Rime Shuttle','starter',1,'attack','ANY_ENEMY',[hit(4),paint('FROST')]),
  spell('copper-stitch','铜线引雷','Copper Thread','starter',1,'attack','ANY_ENEMY',[hit(3),paint('SHOCK')]),
  spell('silk-ward','经纬护幕','Silken Ward','starter',1,'skill','SELF',[guard(7)]),
  spell('spool-tug','牵丝','Spool Tug','starter',0,'skill','ANY_ENEMY',[pull(1)]),
  spell('shear-wind','剪风','Shearing Wind','starter',1,'attack','ANY_ENEMY',[hit(4),push(1)]),

  spell('moss-thread','毒苔经','Moss Warp','common',1,'attack','ANY_ENEMY',[hit(5),paint('POISON')]),
  spell('shuttle-hop','穿梭步','Shuttle Hop','common',0,'skill','EMPTY_TILE',[move,guard(2)]),
  spell('coal-veil','炭灰纱','Charcoal Veil','common',1,'skill','ANY_TILE',[guard(5),paint('FIRE')]),
  spell('ice-spindle','冰纺锤','Ice Spindle','common',1,'attack','ANY_ENEMY',[paint('FROST'),push(2)]),
  spell('ribbon-spark','流电绦','Ribbon Spark','common',1,'skill','ANY_TILE',[paint('SHOCK'),draw(1)]),
  spell('warp-tension','绷弦','Warp Tension','common',1,'attack','ANY_ENEMY',[pull(2),hit(6)]),
  spell('snow-hem','雪边','Snow Hem','common',1,'skill','SELF',[guard(8),paint('FROST')]),
  spell('red-skein','朱绞','Scarlet Skein','common',1,'attack','ROW',[rowHit(7)]),
  spell('shale-loom','页岩织机','Shale Loom','common',1,'skill','ANY_TILE',[paint('SPIKE'),guard(3)]),
  spell('loomstone','织机基石','Loomstone','common',1,'skill','SELF',[paint('RUNE_AMP'),guard(3)]),

  spell('sleet-line','横雨织','Sleet Weft','uncommon',2,'skill','ANY_TILE',[paint('FROST','row'),draw(1)]),
  spell('coal-trace','引火线','Coal Trace','uncommon',2,'attack','ROW',[rowHit(5),paint('FIRE','row')]),
  spell('voltaic-cross','雷纹结','Voltaic Knot','uncommon',2,'skill','ANY_TILE',[paint('SHOCK','cross')]),
  spell('spore-bloom','菌绣','Spore Embroidery','uncommon',1,'skill','ANY_TILE',[paint('POISON','cross')]),
  spell('amber-brocade','琥珀锦','Amber Brocade','uncommon',1,'skill','ANY_TILE',[paint('POISON'),paint('FIRE')]),
  spell('cold-weld','冷焊','Cold Weld','uncommon',2,'attack','ANY_ENEMY',[paint('FROST'),paint('SHOCK'),hit(5)]),
  spell('melt-knot','解霜结','Thaw Knot','uncommon',2,'attack','ANY_ENEMY',[paint('FROST'),paint('FIRE'),hit(5)]),
  spell('overcast','雷火交织','Thunderweave','uncommon',2,'attack','ANY_ENEMY',[paint('SHOCK'),paint('FIRE'),hit(4)]),
  spell('shuttle-reversal','翻绫','Reverse Twill','uncommon',1,'attack','ANY_ENEMY',[paint('POISON'),swap,hit(4)]),
  spell('leeward','避风织','Leeward Weave','uncommon',1,'skill','EMPTY_TILE',[move,paint('RUNE_AMP'),draw(1)]),
  spell('wick','烛芯','Candlewick','uncommon',0,'skill','ANY_TILE',[paint('FIRE')],['RETAIN']),
  spell('reed-flute','芦笛','Reed Flute','uncommon',1,'skill','SELF',[draw(2),guard(3)]),

  spell('storm-shroud','暴风锦','Storm Brocade','rare',3,'attack','ROW',[paint('FROST','row'),paint('SHOCK','row'),rowHit(6)]),
  spell('crown-fire','焚冠','Crown Fire','rare',2,'attack','ANY_ENEMY',[paint('FIRE','cross'),hit(9)]),
  spell('furnace-lace','熔炉花边','Furnace Lace','rare',2,'attack','ANY_ENEMY',[paint('POISON','cross'),paint('FIRE'),push(2)]),
  spell('void-eye','空梭眼','Eye of the Void','rare',2,'skill','EMPTY_TILE',[paint('CHASM'),draw(1)]),
  spell('silver-braid','银缕回纹','Silver Braid','rare',2,'attack','ANY_ENEMY',[hit(6),paint('FROST')],['ECHO']),
  spell('weavers-rest','停梭','The Weaver Rests','rare',2,'skill','SELF',[guard(12),energy(1),draw(1)]),
  { ...spell('glass-tide','琉璃潮','Glass Tide','rare',0,'attack','ROW',[
    { effect: { kind:'ROW_DAMAGE', amount:5, perEnergy:true }, words:{ zh:'花光能量，每点对该行敌人造成 5 点伤害', en:'spend all energy to deal 5 damage per energy to the enemy row' } },
    paint('SPIKE','row')]), xCost:true },
  spell('cloud-loom','云上机杼','Cloud Loom','rare',1,'skill','ANY_TILE',[paint('RUNE_AMP','cross'),draw(1)],['INNATE']),
];

export function elementalistStarterDeck(): Card[] {
  const ids = ['ember-stitch','ember-stitch','rime-stitch','rime-stitch','copper-stitch',
    'silk-ward','silk-ward','silk-ward','spool-tug','shear-wind'];
  return ids.map(id => copyCard(elementalistCards.find(card => card.id === id)!));
}
