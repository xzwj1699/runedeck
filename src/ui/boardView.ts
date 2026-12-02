import { HEIGHT, WIDTH, unitAt } from '../engine/grid';
import type { CombatState } from '../engine/combat/state';
import type { Pos, Unit } from '../engine/types';
import { escape, tr, type Lang } from './i18n';
import { icon, tokenArt } from './runes';

export const coord = (p: Pos): string => String.fromCharCode(65 + p.x) + (p.y + 1);
const arrow = { left: '←', right: '→', up: '↑', down: '↓' };

export function intentText(u: Unit, lang: Lang): string {
  const t = tr(lang), intent = u.intent;
  if (!intent) return '';
  if (intent.kind === 'guard') return intent.name[lang] + ' +' + intent.amount + ' ' + t('格挡', 'block');
  return intent.name[lang] + ' ' + arrow[intent.direction] + ' · ' + intent.amount + ' ' + t('伤害', 'damage') + ' · ' + intent.range + ' ' + t('格', 'tiles');
}
export function boardView(state: CombatState, lang: Lang): string {
  const t = tr(lang);
  const cells = Array.from({ length: WIDTH * HEIGHT }, (_, index) => {
    const pos = { x: index % WIDTH, y: Math.floor(index / WIDTH) };
    const unit = unitAt(state, pos);
    const intent = unit?.intent;
    const label = coord(pos) + ' ' + (unit ? unit.name[lang] + ' ' + unit.hp + '/' + unit.maxHp + ' ' + intentText(unit, lang) : t('空地', 'Empty'));
    return `<button type="button" class="tile ${unit?.kind ?? ''}" data-cell="${index}" aria-label="${escape(label)}" title="${escape(label)}">
      <span class="coordinate">${coord(pos)}</span>
      ${unit ? `<span class="piece" data-unit="${escape(unit.id)}" data-hp="${unit.hp}">${tokenArt(unit.templateId, unit.kind === 'hero')}<b class="unit-hp">${unit.hp}</b></span>` : '<span class="etch">✧</span>'}
      ${intent ? `<span class="intent-marker">${intent.kind === 'guard' ? '◇' : arrow[intent.direction]} ${intent.amount}</span>` : ''}
    </button>`;
  });
  return `<div class="arena"><span class="arena-corner l"></span><span class="arena-corner r"></span><div class="grid" role="group" aria-label="${t('战术棋盘','Tactical board')}">${cells.join('')}</div></div>`;
}

export function enemiesView(state: CombatState, lang: Lang): string {
  const t = tr(lang);
  return `<section class="panel intents"><h3>${icon('target')}${t('敌方意图', 'Enemy intents')}</h3>${state.units.filter(u => u.kind === 'enemy' && u.hp > 0).map(u => `
    <div class="enemy-row"><span class="enemy-avatar">${tokenArt(u.templateId, false)}</span><div><strong>${escape(u.name[lang])}</strong><small>${escape(intentText(u, lang))}</small></div><span class="pos-tag">${coord(u.pos)}</span></div>`).join('')}</section>`;
}
