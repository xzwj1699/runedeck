import type { Affix, Unit } from '../engine/types';
import { affixes } from '../engine/combat/enemies/intentGeometry';
import { tr, type Lang } from './i18n';

const marks:Record<Affix,string>={
  armored:'<path d="m9 8 3-1 3 1v2q0 2-3 4-3-2-3-4Z"/>',
  barbed:'<path d="m9 12 6-5m-4 4-1-2m3 0v-2m-1 4 2 1"/>',
  volatile:'<path d="m12 7 .6 2.1L15 8l-1.4 2.4 2 1-2.6.3-.5 2.3-1-2.1-2.4.5 1.5-2-1.4-1.8 2.1.6Z"/>',
};

/** The shield under the crown shows the affix even with monochrome rendering. */
export function eliteBadge(unit:Unit,lang:Lang):string {
  if(unit.kind!=='enemy' || unit.boss || !unit.affix) return '';
  const name=tr(lang)('精英','Elite')+' · '+affixes[unit.affix].name[lang];
  return `<span class="elite-badge" data-elite-badge="${unit.affix}" aria-hidden="true" title="${name}"><svg viewBox="0 0 24 17" aria-hidden="true"><path fill="#3c3024" stroke="#ecc780" stroke-width="1.2" d="m2 3 6 2 4-4 4 4 6-2-3 9-7 4-7-4Z"/><path fill="none" stroke="#ffe1a1" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2" d="m5 5 3 2 4-3 4 3 3-2"/><g stroke="#ffda86" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round">${marks[unit.affix]}</g></svg></span>`;
}
