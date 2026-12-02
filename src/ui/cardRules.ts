import { constructCatalog } from '../engine/combat/constructs';
import { forceBonus,frostRamBonus } from '../engine/cards/pushBonus';
import { resonanceCatalog } from '../engine/cards/resonances';
import { sigils } from '../engine/cards/sigils';
import type { Card,EffectStep,SigilId } from '../engine/cards/types';
import { tileNames } from '../engine/terrain';
import type { Text } from '../engine/types';
import { tr,type Lang } from './i18n';

const words=(zh:string,en:string):Text=>({zh,en});
const sigilHints:Record<SigilId,Text>={
  PIERCE:words('无视格挡','bypass Block'), FORCE:words('击退 +1 格','+1 push tile'),
  SPLASH:words('邻敌受半伤','half damage to adjacent enemies'), ECHO:words('每回合首次重演，攻击与格挡取 60%','first Echo each turn repeats at 60% attack and Block'),
  REFUND:words('碰撞或反应返 1 能量','regain 1 Energy on impact or reaction'), SWIFT:words('打出后抽 1 张','draw 1 after play'),
  RETAIN:words('回合结束留手','keep in hand at turn end'), LEECH:words('击杀非召唤敌人回 3 生命','heal 3 on a non-summoned kill'),
  INNATE:words('开场优先抽取','draw first in the opening hand'), IGNITE:words('点燃目标格，通常施加 2 层灼烧','ignite the tile, normally applying 2 Burn'),
  CHILL:words('冻结目标格，施加 1 层冰缓','freeze the tile and apply 1 Chill'), VOLT:words('导电连锁 3 伤','conduct a 3-damage shock'),
};
export function sigilHint(id:SigilId,lang:Lang):string {
  return lang==='zh' ? sigils[id].name.zh+'（'+sigilHints[id].zh+'）' : sigils[id].name.en+' ('+sigilHints[id].en+')';
}

interface StepPrint {card:Card;step:EffectStep;lang:Lang;value:string}
type Writer=(s:StepPrint)=>string;
const phrase=(s:StepPrint,zh:string,en:string)=>tr(s.lang)(zh,en);
function quantity(step:EffectStep,bonus=0):string {
  if(!step.perEnergy) return String(step.amount+bonus);
  return step.amount+' × X'+(bonus?' + '+bonus:'');
}
function hit(s:StepPrint,value:string):string {
  const piercing=s.card.sigils.includes('PIERCE');
  return phrase(s,'造成 '+value+' 点'+(piercing?'穿甲':'')+'伤害','deal '+value+(piercing?' piercing':'')+' damage');
}
function areaHit(s:StepPrint):string {
  const {step,card}=s,range=step.range??card.range;
  const scope=range==='AROUND_HERO'?words('正交邻格的敌人','enemies adjacent to you'):
    range==='HERO_ROW' && !(step.targeting?step.linePierce:card.linePierce)?words('同行首敌','the first enemy in the row'):words('该行所有敌人','all enemies in the target row');
  return phrase(s,'对'+scope.zh+hit(s,s.value),hit(s,s.value)+' to '+scope.en);
}
function paint(s:StepPrint):string {
  const tile=s.step.tile && tileNames[s.step.tile];
  const shape=s.step.shape==='cross'?words('目标格及正交邻格','the target cross'):s.step.shape==='row'?words('目标整行','the target row'):words('目标格','the target tile');
  return phrase(s,'将'+shape.zh+'涂为'+(tile?.zh??'地形'),'paint '+shape.en+' '+(tile?.en??'terrain'));
}
function pushLength(card:Card,step:EffectStep):string {
  return quantity(step,forceBonus(card.sigils)+frostRamBonus(card.resonance,card.mythic));
}
const steps:Record<EffectStep['kind'],Writer>={
  DAMAGE:s=>hit(s,s.value), ROW_DAMAGE:areaHit,
  BLOCK_SLAM:s=>hit(s,phrase(s,'（当前格挡 + '+s.value+'）','(current Block + '+s.value+')')),
  BLOCK:s=>phrase(s,'获得 '+s.value+' 格挡','gain '+s.value+' Block'),
  COUNTER:s=>phrase(s,'下回合前每次被敌人直接攻击扣血时反击 '+s.value+' 点','retaliate for '+s.value+' after each damaging enemy strike until your next turn'),
  DRAW:s=>phrase(s,'抽 '+s.value+' 张牌','draw '+s.value),
  GAIN_ENERGY:s=>phrase(s,'获得 '+s.value+' 能量','gain '+s.value+' Energy'),
  GAIN_STEP:s=>phrase(s,'获得 '+s.value+' 次步移','gain '+s.value+' tactical steps'),
  PUSH:s=>phrase(s,'向外推 '+pushLength(s.card,s.step)+' 格'+(s.step.domino?'，相撞时连锁击退':''),
    'push '+pushLength(s.card,s.step)+' tiles away'+(s.step.domino?' with a domino push on impact':'')),
  PULL:s=>phrase(s,'向自身拉近 '+s.value+' 格','pull '+s.value+' tiles toward you'),
  MOVE:s=>phrase(s,'移至合法目标空格','move to the targeted empty tile'),
  SWAP:s=>phrase(s,'与目标换位','swap with the target'),
  AFTERIMAGE:s=>phrase(s,'在脚下留影','place an afterimage at your position'),
  REWIND:s=>phrase(s,'消耗目标残影并回溯至该格','rewind to the targeted afterimage and consume it'),
  SET_TILE:paint,
  SUMMON:s=>{
    const def=s.step.construct && constructCatalog[s.step.construct];
    const hp=quantity(s.step,def?.hp??0);
    return phrase(s,'召唤 '+hp+' 生命的'+(def?.name.zh??'机关'),'summon '+(def?.name.en??'a construct')+' with '+hp+' HP');
  },
  OVERCHARGE:s=>phrase(s,'使目标机关增加 '+s.value+' 层过载','give the target construct '+s.value+' charge'),
  DETONATE_CONSTRUCTS:s=>phrase(s,'引爆所有友方机关，对各自邻敌造成 '+s.value+' 基础伤害，每层过载 +2，爆裂核心额外 +6',
    'detonate all allied constructs against adjacent enemies for '+s.value+' base damage, +2 per charge and +6 for Blast Cores'),
};

export function effectText(card:Card,step:EffectStep,lang:Lang):string {
  const text=steps[step.kind]({card,step,lang,value:quantity(step)});
  const direct=step.kind==='DAMAGE' || step.kind==='ROW_DAMAGE' || step.kind==='BLOCK_SLAM';
  if(!direct || !card.sigils.includes('SPLASH'))return text;
  const fixed=!step.perEnergy && step.kind!=='BLOCK_SLAM' && !['aegis-edge','colossus'].includes(card.resonance??'');
  const half=Math.floor(step.amount/2);
  return text+tr(lang)(fixed?'（邻敌溅射，牌面 '+half+' 点）':'（邻敌溅射本次威力的一半，向下取整）',
    fixed?' (splash to adjacent enemies, '+half+' printed damage)':' (splash half this hit’s power, rounded down)');
}

function fallbackPush(card:Card,lang:Lang):string|undefined {
  if(!forceBonus(card.sigils) || card.effects.some(e=>e.kind==='PUSH') || ['SELF','NONE','EMPTY_TILE','AFTERIMAGE_TILE'].includes(card.targeting)) return;
  const distance=1+frostRamBonus(card.resonance,card.mythic);
  return tr(lang)('若主目标为其他单位，向外推 '+distance+' 格','if the original target is another unit, push it '+distance+(distance===1?' tile away':' tiles away'));
}

export function cardRulesText(card:Card,lang:Lang):string {
  if(!card.fusedFrom && !card.sigils.length)return card.description[lang];
  const boundary=card.effects.findIndex(step=>step.targeting!==undefined);
  const parts=card.effects.map((step,index)=>{
    const text=effectText(card,step,lang);
    if(index!==boundary || step.targeting==='SELF' || step.targeting==='NONE')return text;
    return tr(lang)('若有合法副目标，'+text,'with a legal catalyst target, '+text);
  });
  for(const id of card.sigils) {
    const effect=id==='FORCE'?fallbackPush(card,lang):['IGNITE','CHILL','VOLT'].includes(id)?sigilHints[id][lang]:undefined;
    if(effect)parts.push(effect);
  }
  if(card.sigils.includes('ECHO') || card.resonance==='colossus')
    parts.push(tr(lang)('若为本回合首次回响，再结算一次，攻击与格挡取 60%','on the first Echo this turn, repeat the sequence at 60% attack and Block'));
  for(const id of card.sigils)if(id==='SWIFT' || id==='REFUND' || id==='LEECH')parts.push(sigilHints[id][lang]);
  const text=parts.join(' → ');
  return (lang==='en'?text.charAt(0).toUpperCase()+text.slice(1):text)+(lang==='zh'?'。':'.');
}

function tacticalStep(card:Card,stage:EffectStep[],lang:Lang):string {
  const t=tr(lang);
  // One tactical purpose per material. The complete ordered sequence is printed in the final-effects row.
  const step=stage.find(e=>e.kind==='PUSH' || e.kind==='PULL')??stage[0];
  if(!step)return t('保留主牌瞄准','keep the base aim');
  if(step.kind==='PUSH')return t('推 '+pushLength(card,step)+' 格争取碰撞','push '+pushLength(card,step)+' tiles for a possible impact');
  if(step.kind==='PULL')return t('拉近 '+quantity(step)+' 格接敌','pull '+quantity(step)+' tiles to bring the target closer');
  return steps[step.kind]({card,step,lang,value:quantity(step)});
}

/** The catalyst acquires a legal target after the base resolves. A moved enemy may leave its reach. */
export function tacticalSummary(output:Card,lang:Lang):string {
  const t=tr(lang),boundary=output.effects.findIndex(e=>e.targeting!==undefined);
  const first=boundary<0?output.effects:output.effects.slice(0,boundary);
  const lead=tacticalStep(output,first,lang);
  if(output.resonance==='twinned')return t('双生仅结算一组效果，'+lead+'。','Twin Mastery resolves one sequence to '+lead+'.');
  if(boundary<0)return lead+(lang==='zh'?'。':'.');
  const remaining=output.effects.slice(boundary);
  const follow=tacticalStep(output,remaining.filter(e=>e.targeting),lang);
  const self=output.effects[boundary].targeting==='SELF' || output.effects[boundary].targeting==='NONE';
  return t('先'+lead+'，'+(self?'再':'若有合法副目标，再')+follow+'。',
    'First '+lead+', then '+follow+(self?'':' if the catalyst has a legal target')+'.');
}


export function activeResonance(card:Card):Text|undefined {
  if(!card.resonance)return;
  const rule=resonanceCatalog[card.resonance];
  return card.mythic?rule.mythic:rule.description;
}
