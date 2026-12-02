import { actBackdrop } from './actBackdrop';
import { afterimageAt } from './afterimageView';
import { bossBoard } from './bossBoard';
import { polarityName } from './bossView';
import { tileAt, tileNames } from '../engine/elements';
import { HEIGHT, WIDTH, unitAt } from '../engine/grid';
import type { CombatState } from '../engine/combat/state';
import type { Unit } from '../engine/types';
import { escape, tr, type Lang } from './i18n';
import { terrainHelp } from './terrainHelp';
import { icon, tokenArt } from './runes';

import { coord, inspectIntent, intentBadge, rankBadge } from './intentView';
export { coord } from './intentView';

export function statusText(unit: Unit, lang: Lang): string {
  const t = tr(lang);
  const names = { burn: t('灼烧','Burn'), chill: t('冰缓','Chill'), poison:t('中毒','Poison'), vulnerable:t('易伤','Vulnerable') };
  return (['burn','chill','poison','vulnerable'] as const).filter(k => (unit.status?.[k] ?? 0) > 0)
    .map(k => names[k] + ' ' + unit.status?.[k]).join(' · ');
}
export function boardView(state: CombatState, lang: Lang, act=1): string {
  const t = tr(lang);
  const boss=state.units.find(u=>u.boss && u.hp>0);
  const board=bossBoard(state,boss,lang);
  const cells = Array.from({ length: WIDTH * HEIGHT }, (_, index) => {
    const pos = { x: index % WIDTH, y: Math.floor(index / WIDTH) };
    const unit = unitAt(state, pos);
    const intent = unit?.intent;
    const terrain = tileAt(state, pos);
    const symbols = { NORMAL: '·', FIRE: '♨', FROST: '❄', SHOCK: 'ϟ', POISON: '♧', SPIKE: '▲', RUNE_AMP: '✦', CHASM: '◈' };
    const marks=board.marks.get(index)??[];
    const shadow=afterimageAt(state,pos,lang);
    const mark=[...marks.map(m=>m.label),shadow?.label].filter(Boolean).join(' · ');
    const attrs=marks.map(m=>'data-'+m.attr+'-cell').join(' ');
    const glyphs=marks.filter(m=>m.glyph).map(m=>'<i class="mark-'+m.attr+'">'+m.glyph+'</i>').join('');
    const terrainName = tileNames[terrain][lang];
    const label = coord(pos) + ' ' + terrainName + ' ' + mark + ' ' + (unit ? unit.name[lang] + (unit.polarity?' '+polarityName(unit.polarity,lang):'') + ' ' + unit.hp + '/' + unit.maxHp + ' ' + (unit.kind !== 'hero' ? inspectIntent(state,unit,lang).summary : '') + ' ' + statusText(unit,lang) : t('空地', 'Empty'));
    return `<button type="button" class="tile ${unit?.kind ?? ''}" data-cell="${index}" ${shadow?'data-afterimage-cell="'+shadow.number+'"':''} ${attrs} ${mark || unit?.polarity ? 'data-square-law="'+escape([mark,unit?.polarity ? polarityName(unit.polarity,lang):''].filter(Boolean).join(' · '))+'"':''} ${unit && unit.kind !== 'hero' ? `data-inspect="${escape(unit.id)}"` : ''} data-terrain="${terrain}" aria-label="${escape(label)}" title="${escape(label)} · ${escape(terrainHelp[terrain][lang])}">
      ${shadow?.markup??''}${glyphs ? '<span class="boss-cell-symbol" aria-hidden="true">'+glyphs+'</span>' : ''}<span class="coordinate">${coord(pos)}${mark ? ' ✧' : ''}</span>
      ${unit ? `<span class="piece" data-unit="${escape(unit.id)}" data-hp="${unit.hp}" ${unit.polarity?'data-polarity="'+unit.polarity+'"':''}>${tokenArt(unit.templateId, unit.kind === 'hero')}<b class="unit-hp">${unit.hp}</b></span>` : shadow?'':'<span class="etch">✧</span>'}
      ${unit?.kind === 'construct' ? `<span class="construct-charge">ϟ ${unit.charge ?? 0}</span>` : ''}
      ${unit?.status && statusText(unit, lang) ? `<span class="status-mark" aria-hidden="true">✥</span>` : ''}
      ${terrain !== 'NORMAL' ? `<span class="ground-label"><i>${symbols[terrain]}</i><span>${terrainName}</span></span>` : ''}
      ${intent ? `<span class="intent-marker">${intentBadge(state,unit!)}</span>` : ''}
    </button>`;
  });
  return `<div class="arena" data-act="${act}">${actBackdrop(act)}<span class="arena-corner l"></span><span class="arena-corner r"></span><div class="grid" role="group" aria-label="${t('战术棋盘','Tactical board')}">${cells.join('')}${board.overlay}</div></div>${boss || state.afterimages?.length ? `<div class="square-law" data-square-readout role="status" aria-live="polite"></div>` : ''}`;
}

export function enemiesView(state: CombatState, lang: Lang): string {
  const t = tr(lang);
  return `<section class="panel intents"><h3>${icon('target')}${t('敌方意图', 'Enemy intents')}</h3>${state.units.filter(u => u.kind === 'enemy' && u.hp > 0).map(u => `
    <button type="button" class="enemy-row" data-inspect="${escape(u.id)}" aria-pressed="false" aria-label="${escape(inspectIntent(state,u,lang).summary)}" title="${escape(inspectIntent(state,u,lang).summary)}"><span class="enemy-avatar">${tokenArt(u.templateId, false)}</span><span><strong>${escape(u.name[lang])}</strong>${rankBadge(u,lang)}<small>${u.intent ? escape(u.intent.name[lang]) + ' ' + intentBadge(state,u) : ''}</small>${statusText(u,lang) ? `<small class="status-line">${statusText(u,lang)}</small>` : ''}</span><span class="pos-tag">${coord(u.pos)}</span></button>`).join('')}</section>`;
}
