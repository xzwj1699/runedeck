import { constructCatalog, constructKind } from '../engine/combat/constructs';
import { affixes, attackPower, barbDamage, intentDescription, intentTiles } from '../engine/combat/enemies/intentGeometry';
import type { CombatState } from '../engine/combat/state';
import { HEIGHT, WIDTH } from '../engine/grid';
import type { Intent, Pos, Unit } from '../engine/types';
import { escape, tr, type Lang } from './i18n';

export const coord = (p: Pos): string => String.fromCharCode(65 + p.x) + (p.y + 1);
const arrows = { left: '←', right: '→', up: '↑', down: '↓' };
export function intentBadge(state: CombatState,unit: Unit): string {
  const intent=unit.intent;
  if (!intent) return '';
  const power=attackPower(state,unit,intent);
  if (['line','charge','push','sweep'].includes(intent.kind)) return arrows[intent.direction] + ' ' + power;
  const marks: Partial<Record<Intent['kind'],string>> = {
    guard:'◇', paint:'✎', buff:'↑', summon:'♟', flood:'≈', shift:'⤨', mirror:'◈', pillar:'▥', area:'✹',
  };
  return (marks[intent.kind] ?? '✦') + (['guard','buff','area'].includes(intent.kind) ? ' '+(intent.kind === 'area' ? power : intent.amount) : '');
}
export function rankText(unit: Unit, lang: Lang): string {
  if (unit.boss) {
    const phase = tr(lang)('首领 · 阶段 ','Boss · Phase ') + (unit.phase === 2 ? 'II' : 'I');
    return unit.affix === 'barbed' ? phase + ' · ' + affixes.barbed.name[lang] + ' ' + barbDamage(unit) : phase;
  }
  return unit.affix ? tr(lang)('精英 · ','Elite · ') + affixes[unit.affix].name[lang] : '';
}
export function intentBrief(state: CombatState, unit: Unit, lang: Lang): string {
  const desc = intentDescription(state, unit)[lang];
  const tiles = intentTiles(state, unit);
  return desc + (tiles.length ? ' · ' + tiles.map(coord).join(', ') : '');
}
export function inspectIntent(state: CombatState,unit: Unit,lang: Lang): {tiles: number[],summary:string} {
  const construct = constructKind(unit);
  if (construct) {
    const charge = tr(lang)('过载','Charge') + ' ' + (unit.charge ?? 0);
    return {tiles:[],summary:[unit.name[lang],coord(unit.pos),unit.hp+'/'+unit.maxHp+' HP',charge,constructCatalog[construct].description[lang]].join(' · ')};
  }
  const tiles = intentTiles(state,unit);
  const parts = [unit.name[lang],rankText(unit,lang)];
  if (unit.affix) parts.push(affixes[unit.affix].description[lang]);
  parts.push(unit.intent?.name[lang] ?? '',intentDescription(state,unit)[lang]);
  if (tiles.length) parts.push(tr(lang)('影响格 ','Tiles ') + tiles.map(coord).join(', '));
  return { tiles:tiles.map(p=>p.y*WIDTH+p.x), summary:parts.filter(Boolean).join(' · ') };
}
export function paintIntent(root: HTMLElement,state:CombatState,unitId:string|undefined,lang:Lang): void {
  const enemy = state.units.find(u=>u.id===unitId && u.hp>0);
  const inspection = enemy ? inspectIntent(state,enemy,lang) : undefined;
  root.querySelectorAll<HTMLElement>('[data-cell]').forEach(el=>{
    el.classList.toggle('threatened',inspection?.tiles.includes(Number(el.dataset.cell)) ?? false);
  });
  root.querySelectorAll<HTMLButtonElement>('.enemy-row').forEach(row=>row.setAttribute('aria-pressed',String(!!enemy && row.dataset.inspect===enemy.id)));
  const readout=root.querySelector<HTMLElement>('.threat-readout');
  if(readout){readout.hidden=!inspection;readout.textContent=inspection?.summary ?? '';}
}
export function rankBadge(u:Unit,lang:Lang):string {
  const label=rankText(u,lang);
  return label ? `<small class="rank-badge">${escape(label)}</small>` : '';
}
export function nextBoardFocus(index:number,key:string): number {
  const x=index%WIDTH,y=Math.floor(index/WIDTH);
  if(key==='arrowleft') return y*WIDTH+Math.max(0,x-1);
  if(key==='arrowright') return y*WIDTH+Math.min(WIDTH-1,x+1);
  if(key==='arrowup') return Math.max(0,y-1)*WIDTH+x;
  if(key==='arrowdown') return Math.min(HEIGHT-1,y+1)*WIDTH+x;
  return index;
}
