import { getHero,type CombatState } from '../engine/combat/state';
import { chainAllowsCrossing } from '../engine/combat/bosses/chain';
import { inRange } from '../engine/cards/range';
import type { Card } from '../engine/cards/types';
import type { CombatEvent,Pos } from '../engine/types';
import { unitAt,samePos } from '../engine/grid';
import { coord } from './intentView';
import { escape, tr, type Lang } from './i18n';
import { tokenArt } from './runes';

export function afterimageRule(lang:Lang):string {
  return tr(lang)('最多保留两枚残影，跨回合留场。打出直击牌时，每枚影格按首段基础伤害复刻一击，独立计算射程、阻挡和背刺，即使落空也会消耗。用回溯牌可消耗空格上的残影，返回该格并触发地形。','Keep up to two afterimages across turns. On a direct attack, each image repeats the first hit from its own tile using base damage, range, line of sight and backstab. A miss also spends the image. Rewind consumes an unoccupied image and triggers the terrain where you land.');
}

export function afterimagePanel(state:CombatState,lang:Lang):string {
  const t=tr(lang),images=state.afterimages??[];
  const hourglass=state.relics.includes('refracting-hourglass');
  if(!state.afterimages && !state.units.some(u=>u.kind==='hero' && u.templateId==='chronoblade') && !hourglass &&
    !state.hand.some(c=>c.effects.some(e=>e.kind==='AFTERIMAGE'||e.kind==='REWIND'))) return '';
  const relic=hourglass ? t('折光沙漏','Refracting Hourglass')+' · '+(state.hourglassTurn===state.turn?t('本回合已留影','spent this turn'):t('本回合首次主动移动留影','ready on your first voluntary move')) : '';
  let start=state.log.length-1;
  while(start>=0 && !['play','free-step','turn'].includes(state.log[start].kind)) start--;
  const events=start>=0 && state.log[start].kind!=='turn'?state.log.slice(start):[];
  const last=events.flatMap(e=>{const result=afterimageForecast(state,e,lang);return result?[result.summary]:[];});
  return `<details class="afterimage-panel" data-afterimage-panel><summary><strong>${t('时间残影','Afterimages')}</strong><b>${images.length}/2</b> <span>${images.map(coord).join(' → ') || t('暂无残影','No active images')}</span></summary><p>${afterimageRule(lang)}</p>${relic?'<p>'+relic+'</p>':''}</details>${last.length?`<p class="afterimage-result" data-afterimage-result role="status">${escape(last.join(' · '))}</p>`:''}`;
}

export function afterimageAt(state:CombatState,pos:Pos,lang:Lang) {
  const index=state.afterimages?.findIndex(p=>samePos(pos,p))??-1;
  if(index<0) return;
  const t=tr(lang),number=index+1;
  const roles=unitAt(state,pos) ? t('可复刻 · 已占据，无法回溯','Ready to repeat · occupied, rewind unavailable') : t('可复刻或回溯','Ready to repeat or rewind');
  const label=t('时间残影 ','Afterimage ')+number+' · '+roles;
  const markup=`<span class="afterimage-piece" aria-hidden="true">${tokenArt('chronoblade',true)}<i>◴ ${number}</i></span>`;
  return {number,label,markup};
}

const line = (from:Pos,to:Pos,kind:string) =>
  `<line class="afterimage-path ${kind}" data-afterimage-path="${kind}" x1="${from.x*100+50}" y1="${from.y*100+50}" x2="${to.x*100+50}" y2="${to.y*100+50}" marker-end="url(#afterimage-tip)"/>`;

export function afterimageForecast(state:CombatState,e:CombatEvent,lang:Lang) {
  if(e.kind!=='afterimage') return;
  const t=tr(lang),from=e.from && coord(e.from),to=e.to && coord(e.to);
  if(e.detail==='place' && e.to) return {at:e.to,badge:t('◴ 留影','◴ Place'),summary:t('留影','Place afterimage')+' '+to};
  if(e.detail==='replace' && e.from) return {at:e.from,badge:t('◴ 替换','◴ Replace'),summary:t('替换最旧残影','Replace oldest afterimage')+' '+from};
  if(!e.from || !e.to) return;
  const path=line(e.from,e.to,e.detail==='rewind'?'rewind':e.detail==='miss'?'miss':'strike');
  if(e.detail==='rewind') return {at:e.to,badge:t('◴ 回溯','◴ Rewind'),summary:t('回溯','Rewind')+' '+from+'→'+to,path};
  if(e.detail==='strike'){
    const target=state.units.find(u=>u.id===e.targetId);
    const hp=-(e.amount??0),rear=e.backstab?' · '+t('背刺 +30%','Backstab +30%'):'';
    return {at:e.to,badge:t('◴ 复刻','◴ Repeat')+' '+hp+' HP',
      summary:t('残影复刻','Afterimage repeat')+' '+from+'→'+to+' · '+(target?target.name[lang]+' ':'')+t('生命 ','HP ')+hp+rear,path};
  }
  if(e.detail==='miss'){
    const reasons={'no-target':t('没有存活目标','No live target'),range:t('超出影格射程','Outside the image’s range'),blocked:t('影格射线受阻','Line of sight blocked')};
    const reason=e.reason?' · '+reasons[e.reason]:'';
    return {at:e.from,badge:t('◴ 落空','◴ Miss'),summary:t('残影复刻落空','Afterimage repeat misses')+' '+from+'→'+to+reason,path};
  }
}

export function imageList(list:Pos[],lang:Lang):string {
  return tr(lang)('剩余残影','Afterimages left')+' '+(list.length?list.map(coord).join(' → '):'0');
}

export function rewindUnavailable(state:CombatState,lang:Lang,card:Card):string {
  const t=tr(lang);
  if(!state.afterimages?.length) return t('尚未留下残影','No afterimage placed yet');
  const hero=getHero(state);
  return state.afterimages.map(p=>{
    const occupant=unitAt(state,p);
    const hint=occupant ? t('已被占据','Occupied')+' · '+occupant.name[lang] :
      !chainAllowsCrossing(state,hero.pos,p) ? t('铁链封行','Row shackled') :
      inRange(state,hero,card,p) ? t('可回溯','Available for rewind') : t('射程外或视线受阻','Out of range or obstructed');
    return coord(p)+' · '+hint;
  }).join(' / ');
}
