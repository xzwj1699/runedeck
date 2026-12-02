import type { Status, Text, Unit } from '../engine/types';
import { escape, type Lang } from './i18n';

type StatusRule={name:Text;description:Text;shape:string};
export const statusRules:Record<Status,StatusRule>={
  burn:{name:{zh:'灼烧',en:'Burn'},description:{zh:'回合开始时按层数受到无视格挡的火焰伤害，随后减少 1 层。',en:'At turn start, take piercing fire damage equal to stacks, then lose one stack.'},
    shape:'<path fill="currentColor" d="M9 1c1 5-2 5 0 8 1-1 2-2 2-4 6 6 3 11-3 11-5 0-7-4-4-8 0 2 1 3 2 3-2-5 3-6 3-10Z"/>'},
  chill:{name:{zh:'冰缓',en:'Chill'},description:{zh:'攻击降低 25%，移动额外消耗 1 能量。回合结束时减少 1 层。',en:'Attack deals 25% less damage and movement costs 1 extra Energy. Lose one stack at turn end.'},
    shape:'<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M8 1v14M2 4l12 8M2 12l12-8M5 3l3 2 3-2m-6 10 3-2 3 2"/>'},
  poison:{name:{zh:'中毒',en:'Poison'},description:{zh:'回合开始时按层数受到穿甲伤害，随后减少 1 层。',en:'At turn start, take piercing damage equal to stacks, then lose one stack.'},
    shape:'<path fill="currentColor" d="M8 1C7 5 2 8 2 11a6 5 0 0 0 12 0c0-4-4-7-6-10Z"/><path stroke="#29341d" stroke-width="1.5" fill="none" d="M5 10q-1 3 2 3"/>'},
  vulnerable:{name:{zh:'易伤',en:'Vulnerable'},description:{zh:'承受的攻击伤害提高 50%。回合结束时减少 1 层。',en:'Take 50% more attack damage. Lose one stack at turn end.'},
    shape:'<path fill="currentColor" d="m8 1 6 3-1 7-5 4-5-4-1-7Z"/><path fill="none" stroke="#33243f" stroke-width="1.7" d="m9 2-3 5 4 1-4 6"/>'},
};
export const statusKeys=Object.keys(statusRules) as Status[];
export function statusText(unit:Unit,lang:Lang):string {
  return statusKeys.filter(k=>(unit.status?.[k]??0)>0).map(k=>statusRules[k].name[lang]+' '+unit.status![k]).join(' · ');
}
export function statusMarks(unit:Unit,lang:Lang):string {
  const icons=statusKeys.filter(k=>(unit.status?.[k]??0)>0).map(k=>{
    const rule=statusRules[k],value=unit.status![k]!;
    return `<span data-status="${k}" data-stacks="${value}" title="${escape(rule.name[lang]+' '+value+' · '+rule.description[lang])}"><svg viewBox="0 0 16 16" focusable="false">${rule.shape}</svg><b>${value}</b></span>`;
  });
  return icons.length?`<span class="unit-statuses" aria-hidden="true">${icons.join('')}</span>`:'';
}
