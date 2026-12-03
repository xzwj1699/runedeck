import { actBackdrop } from './actBackdrop';
import { afterimageAt } from './afterimageView';
import { bossBoard } from './bossBoard';
import { polarityName } from './bossView';
import { tileAt, tileNames } from '../engine/elements';
import { HEIGHT, WIDTH, samePos,unitAt } from '../engine/grid';
import type { Pos } from '../engine/types';
import type { CombatState } from '../engine/combat/state';
import { statusMarks,statusText } from './statusRules';
import { unitVitals } from './unitVitals';
export { statusText } from './statusRules';
import { escape, tr, type Lang } from './i18n';
import { terrainHelp } from './terrainHelp';
import { icon, tokenArt } from './runes';
import { eliteBadge } from './eliteBadge';
import './eliteBadge.css';

import { coord, inspectIntent, intentBadge, intentBrief, rankBadge } from './intentView';
export { coord } from './intentView';

export interface RangeGuide {range:Pos[];approach:Pos[]}
export function boardView(state: CombatState, lang: Lang, act=1,guide?:RangeGuide): string {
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
    const inReach=guide?.range.some(p=>samePos(p,pos)),approach=guide?.approach.some(p=>samePos(p,pos));
    const guideLabel=(inReach?t(' · 贴身射程',' · Melee range'):'')+(approach?t(' · 步移后可命中',' · Step here to reach the enemy'):'');
    const terrainName = tileNames[terrain][lang];
    const label = coord(pos) + ' ' + terrainName + ' ' + mark + ' ' + (unit ? unit.name[lang] + (unit.polarity?' '+polarityName(unit.polarity,lang):'') + ' ' + t('生命 ','HP ') + unit.hp + '/' + unit.maxHp + ' ' + t('格挡 ','Block ') + unit.block + ' ' + (unit.kind !== 'hero' ? inspectIntent(state,unit,lang).summary : '') + ' ' + statusText(unit,lang) : t('空地', 'Empty'));
    return `<button type="button" class="tile ${unit?.kind ?? ''}" data-cell="${index}" ${shadow?'data-afterimage-cell="'+shadow.number+'"':''} ${attrs} ${inReach?'data-tutorial-range':''} ${approach?'data-tutorial-approach':''} ${mark || unit?.polarity ? 'data-square-law="'+escape([mark,unit?.polarity ? polarityName(unit.polarity,lang):''].filter(Boolean).join(' · '))+'"':''} ${unit && unit.kind !== 'hero' ? `data-inspect="${escape(unit.id)}"` : ''} data-terrain="${terrain}" aria-label="${escape(label+guideLabel)}" title="${escape(label+guideLabel)} · ${escape(terrainHelp[terrain][lang])}">
      ${shadow?.markup??''}${glyphs ? '<span class="boss-cell-symbol" aria-hidden="true">'+glyphs+'</span>' : ''}<span class="coordinate">${coord(pos)}${mark ? ' ✧' : ''}${unit ? eliteBadge(unit,lang) : ''}</span>
      ${unit ? `<span class="piece" data-unit="${escape(unit.id)}" data-hp="${unit.hp}" ${unit.polarity?'data-polarity="'+unit.polarity+'"':''}>${tokenArt(unit.templateId, unit.kind === 'hero')}${unitVitals(unit,lang)}</span>` : shadow?'':'<span class="etch">✧</span>'}
      ${unit?.kind === 'construct' ? `<span class="construct-charge">ϟ ${unit.charge ?? 0}</span>` : ''}
      ${unit ? statusMarks(unit,lang) : ''}
      ${terrain !== 'NORMAL' ? `<span class="ground-label"><i>${symbols[terrain]}</i><span>${terrainName}</span></span>` : ''}
      ${intent ? `<span class="intent-marker">${intentBadge(state,unit!)}</span>` : ''}
    </button>`;
  });
  return `<div class="arena" data-act="${act}">${actBackdrop(act)}<span class="arena-corner l"></span><span class="arena-corner r"></span><div class="grid" role="group" aria-label="${t('战术棋盘','Tactical board')}">${cells.join('')}${board.overlay}</div></div>${boss || state.afterimages?.length ? `<div class="square-law" data-square-readout role="status" aria-live="polite"></div>` : ''}`;
}

export function enemiesView(state: CombatState, lang: Lang): string {
  const t = tr(lang);
  return `<section class="panel intents"><h3>${icon('target')}${t('敌方意图', 'Enemy intents')}</h3>${state.units.filter(u => u.kind === 'enemy' && u.hp > 0).map(u => `
    <button type="button" class="enemy-row" data-inspect="${escape(u.id)}" aria-pressed="false" aria-label="${escape(inspectIntent(state,u,lang).summary)}" title="${escape(inspectIntent(state,u,lang).summary)}"><span class="enemy-avatar">${tokenArt(u.templateId, false)}</span><span><strong>${escape(u.name[lang])}</strong>${rankBadge(u,lang)}<small>${u.intent ? escape(u.intent.name[lang]) + ' ' + intentBadge(state,u) : ''}</small>${u.intent ? `<small class="intent-brief">${escape(intentBrief(state,u,lang))}</small>` : ''}${statusText(u,lang) ? `<small class="status-line">${statusText(u,lang)}</small>` : ''}</span><span class="pos-tag">${coord(u.pos)}</span></button>`).join('')}</section>`;
}
