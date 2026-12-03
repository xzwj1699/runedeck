import type { Card } from '../engine/cards/types';
import { cardRange, meleeReach, rangeDescription, rangeNames } from '../engine/cards/range';
import { freeStepCost, freeStepTargets, type FreeStepPreview,type StepReach } from '../engine/combat/freeStep';
import { getHero, type CombatState } from '../engine/combat/state';
import { tileNames } from '../engine/elements';
import { samePos, step, unitAt, WIDTH } from '../engine/grid';
import type { Direction, Pos } from '../engine/types';
import { coord } from './intentView';
import { escape, tr, type Lang } from './i18n';

export const stepKeys = {w:'up',a:'left',s:'down',d:'right'} as const;
const directionLabels:Record<Direction,{zh:string;en:string;arrow:string}>={
  up:{zh:'上',en:'Up',arrow:'↑'},down:{zh:'下',en:'Down',arrow:'↓'},
  left:{zh:'左',en:'Left',arrow:'←'},right:{zh:'右',en:'Right',arrow:'→'},
};
export const indexOfPos = (p:Pos) => p.x+p.y*WIDTH;
export function rangeLabel(card:Card,lang:Lang):string {
  const type=cardRange(card);
  const t=tr(lang);
  const text=type==='MELEE'?t('贴身1','Melee 1'):type==='REACH_2'?t('中距2','Reach 2'):type==='HERO_ROW' ? (card.linePierce?t('同行穿透','Row · pierce'):t('同行首敌','Row · first')) : rangeNames[type][lang];
  const lob=type==='RANGED_2_4' && card.lob ? t(' · 越障',' · lob') : '';
  return text+lob;
}
export function rangeBadge(card:Card,lang:Lang,relics:readonly string[]=[]):string {
  if(cardRange(card)==='MELEE' && meleeReach(relics)>1) {
    const t=tr(lang),label=t('贴身1→2','Melee 1→2');
    return `<span class="range-badge extended" data-range="MELEE" title="${t('长柄符文使贴身射程延长至 2 格，保留背刺。','Longhaft Rune extends melee range to 2 tiles and preserves backstab.')}">${label}</span>`;
  }
  return `<span class="range-badge" data-range="${cardRange(card)}" title="${escape(rangeDescription(card)[lang])}">${escape(rangeLabel(card,lang))}</span>`;
}
export function stepControlView(state:CombatState,lang:Lang):string {
  const t=tr(lang),hero=getHero(state);
  const available=freeStepTargets(state);
  const cost=freeStepCost(state);
  return `<div class="step-strip"><strong>${t('步移','Step')} <b data-step-budget>${state.custom?.includes('endless-steps')?'∞':state.freeSteps+'/'+state.maxFreeSteps}</b></strong><small>${cost ? t('冰缓 · ','Chill · ')+cost+t(' 能量',' Energy') : t('不耗能','0 Energy')}</small><span class="step-choice"><button data-undo-approach aria-keyshortcuts="Z Backspace" ${state.approachUndo?'':'disabled'} title="${t('撤销刚才的青格步移（Z）','Undo the teal step (Z)')}">${t('撤步','Undo step')} <kbd>Z</kbd></button><button data-direct-aim disabled aria-pressed="false" title="${t('切换青格上的步移与直接施法','Switch between stepping and aiming the card at an overlapping tile')}">${t('施法瞄准','Aim card')}</button></span><div>${Object.entries(stepKeys).map(([key,direction])=>{
    const target=step(hero.pos,direction),d=directionLabels[direction];
    return `<button data-step-direction="${direction}" ${available.some(p=>samePos(p,target))?'':'disabled'} aria-label="${t('步移向','Step ')}${d[lang]} ${key.toUpperCase()}">${d.arrow}<kbd>${key.toUpperCase()}</kbd></button>`;
  }).join('')}</div></div>`;
}
export function stepSummary(state:CombatState,preview:FreeStepPreview,lang:Lang):string {
  const t=tr(lang);
  const parts=[
    t('步移','Step')+' '+coord(preview.from)+'→'+coord(preview.destination),
    tileNames[preview.terrain][lang],
    t('落点','Land')+' '+coord(preview.landing),
    t('步移费用','Step cost')+' '+preview.cost+t(' 能量',' Energy'),
    t('剩余步数','Steps left')+' '+(state.custom?.includes('endless-steps')?'∞':preview.remaining),
  ];
  const avoided=preview.threatsBefore.filter(id=>!preview.threatsAfter.includes(id));
  const names=(ids:string[])=>ids.map(id=>state.units.find(u=>u.id===id)?.name[lang]??id).join(' / ');
  if(avoided.length) parts.push(t('可避开意图','Evade intent')+' · '+names(avoided));
  parts.push(preview.threatsAfter.length?t('落点受到威胁','Threatened on landing')+' · '+names(preview.threatsAfter):t('落点无敌方意图覆盖','No enemy intent covers the landing tile'));
  return parts.join(' · ');
}
export function outOfRangeText(state:CombatState,pos:Pos,lang:Lang,card?:Card):string {
  const hero=getHero(state),t=tr(lang);
  const distance=Math.abs(hero.pos.x-pos.x)+Math.abs(hero.pos.y-pos.y);
  if(card?.range==='HERO_ROW'){
    if(hero.pos.y!==pos.y) return t('不在同一横行','Not in the same row');
    if(!card.linePierce){
      const dir=Math.sign(pos.x-hero.pos.x);
      for(let x=hero.pos.x+dir;x!==pos.x;x+=dir){
        const blocker=unitAt(state,{x,y:hero.pos.y});
        if(blocker?.kind==='enemy') return t(`被 ${coord(blocker.pos)} 的${blocker.name.zh}阻挡视线`,`Blocked by ${blocker.name.en} at ${coord(blocker.pos)}`);
      }
    }
  }
  if(card?.range==='RANGED_2_4' && !card.lob && distance>=2 && distance<=4){
    return t('路径被中间单位阻挡','Path blocked by intervening units');
  }
  return t('超出射程（当前距离 '+distance+'）','Out of range (current distance '+distance+')');
}

export function approachReadout(options:readonly StepReach[],aim:{kind:'step'|'cast'|'outside';pos:Pos}|undefined,lang:Lang):string {
  const routes=options.flatMap(({step,targets})=>{
    if(aim?.kind==='step' && !samePos(step,aim.pos)) return [];
    const hits=aim?.kind==='outside'?targets.filter(p=>samePos(p,aim.pos)):targets;
    return hits.length?[coord(step)+' → '+hits.map(coord).join(', ')]:[];
  });
  if(!routes.length) return '';
  return tr(lang)('步移格 → 可命中目标','Step → reachable foe')+' · '+routes.join(' / ');
}
