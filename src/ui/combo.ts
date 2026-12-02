import type { CombatEvent } from '../engine/types';
import type { Lang } from './i18n';

const breaks=new Set(['shell-break','crucible-overload','loom-overload','cut-laser','anchor-break','chrono-recoil','rift-lock']);
export function comboHit(event:CombatEvent):boolean {
  return ['collision','backstab','reaction','resonance'].includes(event.kind) ||
    (event.kind==='afterimage' && event.detail==='strike') ||
    (event.kind==='boss' && breaks.has(event.detail??''));
}

/** Resolve the count from the committed log so rewinding or resuming a turn needs no separate counter. */
export function comboBeats(log:readonly CombatEvent[],freshCount:number):number[] {
  if(!freshCount) return [];
  const start=Math.max(0,log.length-freshCount);
  let streak=0;
  for(let i=start-1;i>=0 && log[i].kind!=='turn';i--) if(comboHit(log[i])) streak++;
  const beats:number[]=[];
  for(const event of log.slice(start)){
    if(event.kind==='turn') streak=0;
    else if(comboHit(event)) beats.push(++streak);
  }
  return beats;
}

let timer:number|undefined;
export function clearCombo():void {
  window.clearTimeout(timer);
  document.querySelector('[data-combo-count]')?.remove();
}

const label=(count:string,lang:Lang)=>(lang==='zh'?'连击 · ':'')+'COMBO ×'+count;
export function translateCombo(lang:Lang):void {
  const badge=document.querySelector<HTMLElement>('[data-combo-count]');
  if(badge?.dataset.comboCount) badge.textContent=label(badge.dataset.comboCount,lang);
}

export function announceCombo(count:number,lang:Lang,reduced:boolean):void {
  clearCombo();
  const badge=document.createElement('div');
  badge.className='combo-callout'+(reduced?' still':'');
  badge.dataset.comboCount=String(count);
  badge.setAttribute('role','status');
  badge.textContent=label(String(count),lang);
  (document.querySelector('dialog[open]')??document.body).append(badge);
  timer=window.setTimeout(clearCombo,1900);
}
