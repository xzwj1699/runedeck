import { effect as e, inscribe } from './library';
import { copyCard, type EffectStep } from './types';
import type { Tile } from '../types';

const image=()=>e('AFTERIMAGE',1);
const rewind=()=>e('REWIND',1);
const terrain=(tile:Tile,shape?:'cross'|'row'):EffectStep=>({kind:'SET_TILE',amount:0,tile,...(shape && {shape})});
const strike=(n:number)=>e('DAMAGE',n);
const guard=(n:number)=>e('BLOCK',n);

export const chronobladeCards=inscribe('chronoblade',[
  ['split-second-cut','折时斩','Split-second Cut',1,'attack','ANY_ENEMY','starter',
    '对两格内的敌人造成 6 点伤害。','Deal 6 damage to an enemy within two tiles.',strike(6)],
  ['inscribe-moment','复写式','Inscribe the Moment',1,'skill','SELF','starter',
    '在脚下留下残影，获得 5 格挡。','Leave an afterimage on your tile and gain 5 Block.',image(),guard(5)],
  ['needle-blink','穿隙步','Needle Blink',0,'skill','EMPTY_TILE','starter',
    '留下残影，跃至距离 2–4 的空格。','Leave an afterimage, then blink to an empty tile 2–4 steps away.',image(),e('MOVE',4)],
  ['rewind-guard','回身诀','Rewind Guard',0,'skill','AFTERIMAGE_TILE','starter',
    '回到两格内未被占据的残影，获得 4 格挡。','Rewind to an unoccupied afterimage within two tiles and gain 4 Block.',rewind(),guard(4)],
  ['pendulum-edge','摆锤切','Pendulum Edge',1,'attack','ANY_ENEMY','starter',
    '造成 5 点伤害，击退 1 格。','Deal 5 damage and push the target one tile.',strike(5),e('PUSH',1)],
  ['swift-parry','错拍格挡','Offbeat Parry',1,'skill','SELF','starter',
    '获得 7 格挡与 1 次战术步。','Gain 7 Block and one tactical step.',guard(7),e('GAIN_STEP',1)],
  ['minute-needle','分针投刃','Minute Needle',1,'attack','ANY_ENEMY','starter',
    '向距离 2–4 的敌人直射，造成 7 点伤害。','Fire a direct shot for 7 damage at range 2–4.',strike(7)],

  ['reverse-thread','倒拨时针','Reverse Thread',1,'attack','ANY_ENEMY','common',
    '将同行首个敌人拉近 1 格，再造成 5 点伤害。','Pull the first enemy in the row one tile closer, then deal 5 damage.',e('PULL',1),strike(5)],
  ['sundial-cut','日晷横切','Sundial Cut',1,'attack','ROW','common',
    '对同行所有敌人造成 6 点伤害。','Deal 6 damage to every enemy in your row.',e('ROW_DAMAGE',6)],
  ['bell-strike','钟舌重击','Bell Strike',1,'attack','ANY_ENEMY','common',
    '造成 3 加当前格挡值的伤害。','Deal 3 damage plus your current Block.',e('BLOCK_SLAM',3)],
  ['mirrored-debt','镜中易位','Mirror Exchange',1,'attack','ANY_ENEMY','common',
    '留下残影，再与目标易位并造成 5 点伤害。','Leave an afterimage, swap with the target, then deal 5 damage.',image(),e('SWAP',1),strike(5)],
  ['sand-flurry','沙环连刃','Sandwheel Flurry',1,'attack','ROW','common',
    '对正交邻近的所有敌人造成 7 点伤害，随后留下残影。','Deal 7 damage to all adjacent enemies, then leave an afterimage.',e('ROW_DAMAGE',7),image()],
  ['ember-epoch','烬时飞刃','Ember Epoch',1,'attack','ANY_ENEMY','common',
    '抛射造成 6 点伤害，将目标格化为火焰。','Lob a blade for 6 damage and set the target tile on fire.',strike(6),terrain('FIRE')],
  ['frost-hand','霜刻','Frost Hand',1,'attack','ANY_ENEMY','common',
    '抛射造成 4 点伤害，将目标格化为冰霜。','Lob a blade for 4 damage and frost the target tile.',strike(4),terrain('FROST')],
  ['storm-dial','雷纹表盘','Storm Dial',1,'skill','ANY_TILE','common',
    '将目标格化为导电铜网，获得 4 格挡。','Lay a conduit at the target and gain 4 Block.',terrain('SHOCK'),guard(4)],
  ['verdigris-edge','铜锈刃','Verdigris Edge',1,'attack','ANY_ENEMY','common',
    '将目标格化为毒沼，再造成 5 点伤害。','Lay poison beneath the target, then deal 5 damage.',terrain('POISON'),strike(5)],
  ['wind-hour','风摆','Wind the Hour',1,'skill','ANY_ENEMY','common',
    '将目标推远 2 格，抽 1 张牌。','Push the target two tiles and draw one card.',e('PUSH',2),e('DRAW',1)],
  ['glass-sentinel','玻璃哨钟','Glass Sentinel',1,'construct','EMPTY_TILE','common',
    '在两格内架设符文炮台，原地留下残影。','Assemble a rune turret within two tiles and leave an afterimage on your own tile.',
    {kind:'SUMMON',amount:0,construct:'turret'},image()],
  ['dial-winder','游丝上弦','Wind the Hairspring',1,'skill','ANY_CONSTRUCT','common',
    '为目标机关充能 1 层，获得 4 格挡。','Give a construct 1 Charge and gain 4 Block.',e('OVERCHARGE',1),guard(4)],

  ['second-hand','秒针落影','Second Hand',0,'skill','SELF','uncommon',
    '留下残影，抽 1 张牌。','Leave an afterimage and draw a card.',image(),e('DRAW',1)],
  ['sunset-recall','暮光回溯','Sunset Recall',1,'skill','AFTERIMAGE_TILE','uncommon',
    '回到距离 2–4 的空闲残影，抽 2 张牌。','Rewind to an unoccupied afterimage 2–4 tiles away and draw two cards.',rewind(),e('DRAW',2)],
  ['dead-reckoning','测位尺','Dead Reckoning',1,'skill','SELF','uncommon',
    '抽 2 张牌，获得 1 次战术步。','Draw two cards and gain one tactical step.',e('DRAW',2),e('GAIN_STEP',1)],
  ['banked-second','封存一瞬','Banked Second',1,'skill','SELF','uncommon',
    '获得 4 格挡并返还 1 能量。','Gain 4 Block and refund 1 Energy.',guard(4),e('GAIN_ENERGY',1)],
  ['iron-hour','铁钟反架','Iron Hour',1,'skill','SELF','uncommon',
    '获得 6 格挡与 7 反击。','Gain 6 Block and 7 retaliation.',guard(6),e('COUNTER',7)],
  ['occluded-minute','隐时式','Occluded Minute',1,'skill','SELF','uncommon',
    '留下残影，获得 2 次战术步。','Leave an afterimage and gain two tactical steps.',image(),e('GAIN_STEP',2)],
  ['refracted-needle','折光三针','Refracted Needles',2,'attack','ANY_ENEMY','uncommon',
    '直射三枚飞针，每次造成 5 点伤害。','Fire three direct shots for 5 damage each.',strike(5),strike(5),strike(5)],
  ['turnstile','逆摆','Turnstile',1,'attack','ANY_ENEMY','uncommon',
    '将目标拉近 2 格，造成 6 点伤害并获得 1 次战术步。','Pull the target two tiles closer, deal 6 damage and gain a tactical step.',
    e('PULL',2),strike(6),e('GAIN_STEP',1)],
  ['sundown-pulse','暮针落阵','Sundown Pins',2,'skill','ANY_TILE','uncommon',
    '将目标及正交邻格化为尖刺，获得 8 格挡。','Raise spikes on the target and its four neighbors, then gain 8 Block.',terrain('SPIKE','cross'),guard(8)],
  ['clockwork-wake','霜砂座钟','Frostglass Clock',1,'construct','EMPTY_TILE','uncommon',
    '架设寒霜信标，获得 3 格挡。','Build a frost beacon and gain 3 Block.',{kind:'SUMMON',amount:0,construct:'frost-beacon'},guard(3)],

  ['cleft-hour','裂时长线','Cleft Hour',2,'attack','ROW','rare',
    '对同行所有敌人造成 10 点伤害，再击退所选敌人 2 格。','Deal 10 damage along your row, then push the chosen enemy two tiles.',
    e('ROW_DAMAGE',10),e('PUSH',2)],
  ['orbit-lock','轨道反扣','Orbit Lock',2,'skill','ANY_ENEMY','rare',
    '与敌人易位，获得 10 格挡与 7 反击。','Swap with an enemy, then gain 10 Block and 7 retaliation.',e('SWAP',1),guard(10),e('COUNTER',7)],
  ['century-guard','百刻封身','Century Guard',2,'power','SELF','rare',
    '获得 15 格挡，留下残影并抽 1 张牌。','Gain 15 Block, leave an afterimage and draw a card.',guard(15),image(),e('DRAW',1)],
  ['hollow-noon','无影正午','Hollow Noon',1,'power','SELF','rare',
    '在脚下刻下增幅阵并留下残影，抽 1 张牌。','Inscribe an Amplifier and an afterimage on your tile, then draw a card.',terrain('RUNE_AMP'),image(),e('DRAW',1)],
  ['rift-lance','裂隙穿刺','Rift Lance',2,'attack','ANY_ENEMY','rare',
    '对同行首个敌人造成 14 点伤害并击退 2 格。','Deal 14 damage to the first enemy in the row and push it two tiles.',strike(14),e('PUSH',2)],
  ['midnight-return','子夜归刃','Midnight Return',2,'attack','AFTERIMAGE_TILE','rare',
    '回到距离 2–4 的空闲残影，对落点同行敌人造成 11 点伤害。','Rewind to an unoccupied afterimage 2–4 tiles away and deal 11 damage to enemies in its row.',
    rewind(),e('ROW_DAMAGE',11)],
  ['receding-sun','落日追刃','Chase the Setting Sun',2,'attack','ANY_ENEMY','rare',
    '造成 12 点伤害，将目标格化为火焰，获得 1 次战术步。','Deal 12 damage, ignite the target tile and gain one tactical step.',strike(12),terrain('FIRE'),e('GAIN_STEP',1)],
]);

export function chronobladeStarterDeck() {
  const ids=['split-second-cut','split-second-cut','split-second-cut','inscribe-moment','inscribe-moment','swift-parry',
    'needle-blink','rewind-guard','pendulum-edge','minute-needle'];
  return ids.map(id=>copyCard(chronobladeCards.find(c=>c.id===id)!));
}
