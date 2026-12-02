import type { Card } from '../engine/cards/types';
import type { CombatState } from '../engine/combat/state';
import type { RunState } from '../engine/run/runState';
import { cardName,printedCost,sigilList } from './handView';
import { cardBody,resonanceTerm } from './resonanceView';
import { rangeBadge } from './spatialView';
import { tr,type Lang } from './i18n';
import { icon } from './runes';

export function pileRows(cards:readonly Card[],lang:Lang,relics:readonly string[]=[]):string {
  const t=tr(lang);
  return cards.map(c=>`<div class="${c.mythic?'mythic-panel':''}"><strong>${cardName(c,lang)}</strong><small>${rangeBadge(c,lang,relics)} ${cardBody(c,lang)}${resonanceTerm(c,lang,true)}${sigilList(c,lang,true)}</small><b>${printedCost(c)}</b></div>`).join('') || t('暂无卡牌','No cards');
}

export function pileDialog(panel:'draw'|'discard'|'deck',lang:Lang,run?:RunState,combat?:CombatState):string {
  if (!combat && !run) return '';
  const t = tr(lang);
  const groups = {draw:t('抽牌堆','Draw pile'),discard:t('弃牌堆','Discard pile'),deck:t('整副牌组','Full deck')};
  const cards = panel === 'deck' ? run?.deck??(combat?[...combat.hand,...combat.drawPile,...combat.discardPile]:[]) : panel === 'draw' ? combat?.drawPile??[] : combat?.discardPile??[];
  return `<dialog class="pile-dialog" aria-labelledby="pile-title"><div class="section-head"><h2 id="pile-title">${icon('deck')}${t('牌组','Deck')}</h2><button data-close aria-label="${t('关闭','Close')}">${icon('close')}</button></div>${combat ? `<div class="tabs">${Object.entries(groups).map(([id,label])=>`<button data-pile="${id}" aria-pressed="${id===panel}">${label}</button>`).join('')}</div>` : ''}${panel === 'draw' || panel === 'discard' ? '<p class="pile-rule">' + t('每张牌每回合最多从弃牌堆回洗一次。','Each physical card can reshuffle from discard once per turn.') + '</p>' : ''}<div class="pile-list">${pileRows(cards,lang,run?.relics)}</div></dialog>`;
}
