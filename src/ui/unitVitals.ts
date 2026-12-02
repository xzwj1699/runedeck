import type { Unit } from '../engine/types';
import { tr,type Lang } from './i18n';
import './unitVitals.css';

export interface VitalForecast {cell:number;hp:number;afterHp:number;block:number;afterBlock:number;maxHp:number;lethal:boolean}
const percent=(value:number,scale:number)=>100*Math.max(0,Math.min(value,scale))/Math.max(1,scale);
function meter(kind:'hp'|'block',value:number,max:number,lang:Lang):string{
  const name=kind==='hp'?tr(lang)('生命','HP'):tr(lang)('格挡','Block');
  return `<span class="vital-row vital-${kind}" ${!value && kind==='block'?'data-empty':''}><span class="vital-track" data-${kind}-bar data-current="${value}" data-max="${max}" title="${name} ${value}"><i style="width:${percent(value,max)}%"></i></span><b>${kind==='block'?'◇':''}${value}</b></span>`;
}
export function unitVitals(unit:Unit,lang:Lang):string{
  return `<span class="unit-vitals" aria-hidden="true">${meter('block',unit.block,Math.max(unit.maxHp,unit.block),lang)}${meter('hp',unit.hp,unit.maxHp,lang)}</span>`;
}

export function vitalStripe(kind:'hp'|'block',before:number,after:number,scale:number):string{
  if (before===after) return '';
  const start=percent(Math.min(before,after),scale),end=percent(Math.max(before,after),scale);
  return `<i class="vital-stripe ${after<before?'loss':'gain'}" data-vital-stripe="${kind}" data-before="${before}" data-after="${after}" style="left:${start}%;width:${end-start}%"></i>`;
}
export function paintVitals(root:HTMLElement,changes:readonly VitalForecast[]=[]):void{
  for(const old of root.querySelectorAll<HTMLElement>('[data-vital-stripe]')){
    const track=old.parentElement;
    const fill=track?.querySelector<HTMLElement>('i:first-child');
    if(track && fill) {
      track.dataset.max=track.dataset.actualMax??track.dataset.max!;
      delete track.dataset.actualMax;
      fill.style.width=percent(Number(track.dataset.current),Number(track.dataset.max))+'%';
    }
    old.remove();
  }
  root.querySelectorAll('[data-lethal-preview]').forEach(el=>el.removeAttribute('data-lethal-preview'));
  for(const change of changes){
    const cell=root.querySelector<HTMLElement>(`[data-cell="${change.cell}"]`);
    if(!cell) continue;
    if(change.lethal) cell.setAttribute('data-lethal-preview','');
    const bars=[['hp',change.hp,change.afterHp],['block',change.block,change.afterBlock]] as const;
    for(const [kind,a,b] of bars){
      if(a===b) continue;
      const track=cell.querySelector<HTMLElement>(`[data-${kind}-bar]`);
      if(!track) continue;
      const scale=kind==='hp'?change.maxHp:Math.max(change.maxHp,a,b);
      track.dataset.actualMax=track.dataset.max;
      track.dataset.max=String(scale);
      const fill=track.querySelector<HTMLElement>('i');
      if(fill) fill.style.width=percent(a,scale)+'%';
      track.insertAdjacentHTML('beforeend',vitalStripe(kind,a,b,scale));
    }
  }
}
