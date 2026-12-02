import { rangeBadge, rangeLabel } from './spatialView';
import { cardArt } from './cardArt';
import { canFuse, canImprint, fuseCards, imprintCard } from '../engine/cards/fusion';
import { sigilIds, sigils } from '../engine/cards/sigils';
import type { Card, SigilId } from '../engine/cards/types';
import { escape, tr, type Lang } from './i18n';
import { icon } from './runes';
import { printedCost, sigilList } from './handView';

export interface ForgeChoice {
  mode: 'fuse' | 'imprint';
  base: number;
  catalyst: number;
  sigil: SigilId;
}
export const defaultChoice = (): ForgeChoice => ({mode:'fuse', base:0, catalyst:1, sigil:'ECHO'});

/** On changing the base, keep the previous catalyst or imprint when it remains legal. */
export function legalChoice(deck: readonly Card[], input: ForgeChoice): ForgeChoice {
  const choices = deck.map((card,index) => ({card,index}));
  const baseOptions = choices.filter(({card,index}) => input.mode === 'fuse'
    ? choices.some(other => index !== other.index && canFuse(card,other.card))
    : sigilIds.some(sigil => canImprint(card,sigil)));
  const base = baseOptions.find(entry => entry.index === input.base) ?? baseOptions[0];
  if (!base) return {...input,base:-1,catalyst:-1};
  if (input.mode === 'imprint') {
    const allowed = sigilIds.filter(sigil => canImprint(base.card,sigil));
    return {...input,base:base.index,sigil:allowed.includes(input.sigil) ? input.sigil : allowed[0]};
  }
  const allowed = choices.filter(other => other.index !== base.index && canFuse(base.card,other.card));
  return {...input,base:base.index,catalyst:(allowed.find(entry => entry.index === input.catalyst) ?? allowed[0]).index};
}
export function forgeView(deck: readonly Card[], choice: ForgeChoice, lang: Lang, confirmLabel: string, modes = {fuse:true,imprint:true}): string {
  const t = tr(lang);
  const c = legalChoice(deck, choice);
  const base = deck[c.base];
  const fuse = c.mode === 'fuse';
  const output = base ? (fuse ? fuseCards(base, deck[c.catalyst]) : imprintCard(base,c.sigil)) : undefined;
  const cardOptions = (selected: number, candidate: (card: Card,index: number) => boolean) => deck.map((card,i) =>
    `<option value="${i}" ${selected === i ? 'selected' : ''} ${candidate(card,i) ? '' : 'disabled'}>${i+1}. ${escape(card.name[lang])} · ${printedCost(card)} · ${rangeLabel(card,lang)}</option>`).join('');
  const baseSelect = cardOptions(c.base,(card,i) => fuse ? deck.some((other,j) => i !== j && canFuse(card,other)) : sigilIds.some(id => canImprint(card,id)));
  const secondSelect = fuse ? cardOptions(c.catalyst,(card,i) => !!base && c.base !== i && canFuse(base,card)) :
    sigilIds.map(id => `<option value="${id}" ${id === c.sigil ? 'selected' : ''} ${base && canImprint(base,id) ? '' : 'disabled'}>${sigils[id].name[lang]}</option>`).join('');
  return `<div class="forge-workbench"><div class="tabs"><button data-forge-mode="fuse" ${modes.fuse ? '' : 'disabled'} aria-pressed="${fuse}">${t('融合卡牌','Fuse cards')}</button><button data-forge-mode="imprint" ${modes.imprint ? '' : 'disabled'} aria-pressed="${!fuse}">${t('铭刻印记','Imprint sigil')}</button></div>
    <p class="forge-instructions">${fuse ? t('基础牌决定目标。素材牌的效果随后结算，两张牌合为一张。','The base sets the target. The catalyst resolves second. Both cards become one.') : t('为卡牌添加一个印记。每张牌最多容纳两枚不同印记。','Add a sigil to a card. Each card can hold two different sigils.')}</p>
    <div class="forge-inputs"><label>${t('基础牌','Base card')}<select data-forge-input="base">${baseSelect}</select></label>
    <label>${fuse ? t('素材牌','Catalyst') : t('印记','Sigil')}<select data-forge-input="${fuse ? 'catalyst' : 'sigil'}">${secondSelect}</select></label></div>
    <div class="forge-preview" aria-live="polite">${output ? `<small>${icon('rune')}${t('成品预览','Result preview')}</small><div class="forge-output">${cardArt(output)}<span class="cost">${printedCost(output)}</span><strong data-forge-result>${escape(output.name[lang])}</strong>${rangeBadge(output,lang)}</div><p>${escape(output.description[lang])}</p>${sigilList(output,lang,true)}` : t('牌组中暂无可用组合。','No eligible combinations in this deck.')}</div>
    <button class="primary" data-forge-confirm ${output ? '' : 'disabled'}>${escape(confirmLabel)} ${icon('arrow')}</button></div>`;
}
