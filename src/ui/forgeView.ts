import { canElevate, canFuse, canImprint, elevateCard, fuseCards, imprintCard } from '../engine/cards/fusion';
import { matchResonance,resonanceCatalog } from '../engine/cards/resonances';
import { sigilIds } from '../engine/cards/sigils';
import type { Card, Refinement, SigilId, TargetRule } from '../engine/cards/types';
import type { RunState } from '../engine/run/runState';
import { remainingRoomActions } from '../engine/run/roomChoices';
import { cardArt } from './cardArt';
import { printedCost, sigilList } from './handView';
import { escape, tr, type Lang } from './i18n';
import { cardRulesText,effectText,sigilHint,tacticalSummary } from './cardRules';
import { cardBody, resonanceTerm } from './resonanceView';
import { icon } from './runes';
import { rangeBadge, rangeLabel } from './spatialView';

import {forgeRadar} from './forgeRadar';
export {pickRadarPair,focusRadarPair} from './forgeRadar';

type ForgeMode = 'fuse'|'imprint'|'mythic';
interface ForgeModes { fuse:boolean; imprint:boolean; mythic?:boolean; mythicUsed?:boolean }
export interface ForgeChoice {
  mode:ForgeMode;
  base:number;
  catalyst:number;
  sigil:SigilId;
  refinement:Refinement;
}
export const defaultChoice = ():ForgeChoice => ({mode:'fuse',base:0,catalyst:1,sigil:'ECHO',refinement:'power'});

export function roomForgeModes(run:RunState):ForgeModes {
  const ancient=run.phase==='forge' && run.act>=2;
  const actions=remainingRoomActions(run);
  return {fuse:actions.includes('fuse'),imprint:actions.includes('imprint'),
    ...(ancient && {mythic:actions.includes('mythic'),mythicUsed:!!run.mythicUsed})};
}
export function roomChoice(run:RunState,choice:ForgeChoice):ForgeChoice {
  const modes=roomForgeModes(run);
  const available=(['fuse','imprint','mythic'] as const).filter(m=>modes[m]);
  return legalChoice(run.deck,{...choice,mode:available.includes(choice.mode)?choice.mode:available[0]??choice.mode});
}

function eligible(deck:readonly Card[],index:number,mode:ForgeMode):boolean {
  const card=deck[index];
  if(mode==='mythic') return canElevate(card);
  if(mode==='imprint') return sigilIds.some(id=>canImprint(card,id));
  return deck.some((other,j)=>j!==index && canFuse(card,other));
}

export function legalChoice(deck:readonly Card[],input:ForgeChoice):ForgeChoice {
  const base=deck[input.base] && eligible(deck,input.base,input.mode)?input.base:deck.findIndex((_,i)=>eligible(deck,i,input.mode));
  if(base<0) return {...input,base:-1,catalyst:-1};
  const card=deck[base];
  if(input.mode==='mythic') return {...input,base};
  if(input.mode==='imprint') {
    const allowed=sigilIds.filter(sigil=>canImprint(card,sigil));
    return {...input,base,sigil:allowed.includes(input.sigil)?input.sigil:allowed[0]};
  }
  const canUse=(i:number)=>!!deck[i] && i!==base && canFuse(card,deck[i]);
  return {...input,base,catalyst:canUse(input.catalyst)?input.catalyst:deck.findIndex((_,i)=>canUse(i))};
}
export function swapForgeChoice(deck:readonly Card[],input:ForgeChoice):ForgeChoice {
  if(input.mode!=='fuse') return input;
  const chosen=legalChoice(deck,input);
  return {...chosen,base:chosen.catalyst,catalyst:chosen.base};
}

const targetNames:Record<TargetRule,[string,string]>={
  SELF:['自身','self'],NONE:['自身','self'],ANY_ENEMY:['敌人','enemy'],ANY_CONSTRUCT:['友方机关','allied construct'],
  ANY_TILE:['格子','tile'],EMPTY_TILE:['空格','empty tile'],AFTERIMAGE_TILE:['空残影格','empty afterimage'],
  ROW:['攻击行或区域','attack row or area'],DIRECTION:['相邻方向','adjacent direction'],ADJACENT:['相邻格','adjacent tile'],
};
function orderPreview(base:Card,catalyst:Card,output:Card,other:Card,lang:Lang,swapped:boolean,relics:readonly string[]):string {
  const t=tr(lang),resonance=output.resonance && resonanceCatalog[output.resonance];
  const first=(c:Card)=>c.effects[0] && !c.effects[0].targeting?effectText(c,c.effects[0],lang):t('无','None');
  const final=cardRulesText(output,lang);
  const term=(kind:string,label:string,value:string,changed:boolean)=>`<dt>${label}</dt><dd data-forge-fact="${kind}"${changed?' data-different':''}>${value}</dd>`;
  return `<div data-forge-order="${swapped?'reverse':'current'}"><h4>${swapped?t('互换后','After swapping'):t('当前顺序','Current order')}</h4>
    <strong>${escape(base.name[lang])} → ${escape(catalyst.name[lang])}</strong><dl>
    ${term('range',t('主牌射程','Base range'),rangeBadge(output,lang,relics)+' · '+t(...targetNames[output.targeting]),rangeLabel(output,lang)!==rangeLabel(other,lang) || output.targeting!==other.targeting)}
    ${term('first',t('先手效果','Opening effect'),escape(first(output)),first(output)!==first(other))}
    ${term('final',t('最终结算','Final effects'),escape(final),final!==cardRulesText(other,lang))}
    ${term('sigil',base.sigils.length||catalyst.sigils.length?t('继承印记','Inherited sigils'):t('奖励印记','Bonus sigil'),output.sigils.map(id=>escape(sigilHint(id,lang))).join(' / '),output.sigils.join()!==other.sigils.join())}
    ${term('resonance',t('共鸣','Resonance'),resonance?`<b class="resonance-term">${escape(resonance.name[lang])}</b>`:t('无','None'),output.resonance!==other.resonance)}</dl>
    <p data-forge-tactic>${escape(tacticalSummary(output,lang))}</p></div>`;
}
function orderComparison(base:Card,catalyst:Card,output:Card,choice:ForgeChoice,lang:Lang,relics:readonly string[]):string {
  const reverse=fuseCards(catalyst,base,choice.refinement), t=tr(lang);
  const aim=rangeLabel(output,lang)===rangeLabel(reverse,lang) && output.targeting===reverse.targeting;
  const same=output.id===reverse.id;
  const note=same?t('两种顺序得到同一张成品。','Swapping produces the same card.'):aim?
    t('两种顺序瞄准相同。请比较先手、印记和后续目标。','Both orders aim alike. Compare the opening play, sigils and follow-up targets.'):
    t('互换会改变主牌的瞄准方式。','Swapping changes how you aim the card.');
  return `<p class="forge-order-note" data-order-note>${note}</p><div class="forge-compare">${orderPreview(base,catalyst,output,reverse,lang,false,relics)}${orderPreview(catalyst,base,reverse,output,lang,true,relics)}</div>`;
}
function refinementControls(base:Card,catalyst:Card,choice:ForgeChoice,lang:Lang):string {
  const t=tr(lang),discount=fuseCards(base,catalyst,'discount'),power=fuseCards(base,catalyst,'power');
  const changed=power.effects.find((e,i)=>e.amount!==discount.effects[i]?.amount || e.kind!==discount.effects[i]?.kind);
  const bonus=changed?effectText(power,changed,lang):'';
  return `<fieldset class="forge-refines"><legend>${t('精炼','Refinement')}</legend><button data-refinement="discount" aria-pressed="${choice.refinement==='discount'}">${t('减费调谐','Cost tuning')} <small>${printedCost(discount)} ${t('能量','Energy')}</small></button><button data-refinement="power" aria-pressed="${choice.refinement==='power'}">${t('强化数值','Amplify power')} <small>${printedCost(power)} ${t('能量','Energy')} · ${escape(bonus)}</small></button></fieldset>`;
}
export function forgeView(deck:readonly Card[],choice:ForgeChoice,lang:Lang,confirmLabel:string,modes:ForgeModes={fuse:true,imprint:true},relics:readonly string[]=[]):string {
  const t=tr(lang),c=legalChoice(deck,choice),base=deck[c.base],catalyst=deck[c.catalyst];
  const fuse=c.mode==='fuse',mythic=c.mode==='mythic',imprint=c.mode==='imprint';
  const output=base && modes[c.mode] ? (fuse?fuseCards(base,catalyst,c.refinement):mythic?elevateCard(base):imprintCard(base,c.sigil)) : undefined;
  const cardOptions=(selected:number,candidate:(card:Card,i:number)=>boolean,hint=false)=>deck.map((card,i)=>{
    const allowed=candidate(card,i),resonance=hint&&allowed&&base&&matchResonance(base,card);
    const badge=resonance?' · ✨ '+resonanceCatalog[resonance].name[lang]:'';
    return `<option value="${i}" ${selected===i?'selected':''} ${allowed?'':'disabled'}>${i+1}. ${escape(card.name[lang])} · ${printedCost(card)} · ${rangeLabel(card,lang)}${escape(badge)}</option>`;
  }).join('');
  const modeButton=(mode:ForgeMode,label:string)=>`<button data-forge-mode="${mode}" ${modes[mode]?'':'disabled'} aria-pressed="${c.mode===mode}">${label}</button>`;
  const materialSelect=fuse?`<label>${t('素材牌（副牌）','Catalyst')}<select data-forge-input="catalyst">${cardOptions(c.catalyst,(card,i)=>!!base && i!==c.base && canFuse(base,card),true)}</select></label>`:
    imprint?`<label>${t('印记','Sigil')}<select data-forge-input="sigil">${sigilIds.map(id=>`<option value="${id}" ${id===c.sigil?'selected':''} ${base && canImprint(base,id)?'':'disabled'}>${escape(sigilHint(id,lang))}</option>`).join('')}</select></label>`:'';
  const compare=fuse && output?orderComparison(base,catalyst,output,c,lang,relics):'';
  const notice=modes.mythic===undefined?'':`<p class="ancient-status">${modes.mythicUsed?t('本局传奇升华已使用。','Mythic elevation used this expedition.'):t('本局可升华一张融合牌，开放第三印记槽并强化共鸣。','Elevate one fused card per expedition to open its third sigil slot and amplify its resonance.')}${!modes.mythic && !modes.mythicUsed?' '+t('需要一张尚未升华的融合牌。','Requires a fused card that has yet to be elevated.'):''}</p>`;
  return `${fuse&&modes.fuse?forgeRadar(deck,c,lang):''}<div class="forge-workbench"><div class="forge-controls"><div class="tabs">${modeButton('fuse',t('融合卡牌','Fuse cards'))}${modeButton('imprint',t('铭刻印记','Imprint sigil'))}${modes.mythic!==undefined?modeButton('mythic',t('传奇升华','Mythic elevation')):''}</div>${notice}
    <p class="forge-instructions">${output?.resonance==='twinned' && fuse?t('同名牌合成双生极意，强化主牌的一组效果。','Matching cards create Twin Mastery and amplify a single set of base effects.'):fuse?t('主牌决定瞄准射程并先结算，副牌随后生效。','The base sets the aiming range and resolves first. The catalyst follows.'):imprint?t('为卡牌添加一枚印记。普通牌有两槽，传奇牌有三槽。','Add a sigil. Standard cards have two slots and mythic cards have three.'):t('选择已融合的卡牌，核对升华后的效果。','Choose a fused card and inspect its elevated effects.')}</p>
    <div class="forge-inputs"><label>${fuse?t('基础牌（主牌）','Base card'):t('选择卡牌','Select card')}<select data-forge-input="base">${cardOptions(c.base,(_,i)=>eligible(deck,i,c.mode))}</select></label>${materialSelect}</div>
    ${fuse?`<button data-forge-swap ${output?'':'disabled'}>⇄ ${t('互换主/副','Swap base / catalyst')}</button>`:''}
    ${fuse && output?refinementControls(base,catalyst,c,lang):''}</div>
    ${compare?`<section class="forge-review" tabindex="0" aria-label="${t('主副顺序对比','Compare both orders')}">${compare}</section>`:''}
    <div class="forge-result"><section class="forge-preview ${output?.mythic?'mythic-panel':''}" tabindex="0" aria-label="${t('成品预览','Result preview')}" aria-live="polite">${output?`<small>${icon('rune')}${t('成品预览','Result preview')}</small><div class="forge-output">${cardArt(output)}<span class="cost">${printedCost(output)}</span><strong data-forge-result>${escape(output.name[lang])}</strong>${rangeBadge(output,lang,relics)}</div>${resonanceTerm(output,lang,true)}${cardBody(output,lang)}${output.mythic?`<small>${t('传奇印记槽','Mythic sigil slots')} · ${output.sigils.length}/3</small>`:''}${sigilList(output,lang,true)}`:t('牌组中暂无可用组合。','No eligible combinations in this deck.')}</section>
    <button class="primary" data-forge-confirm ${output?'':'disabled'}>${mythic?t('确认传奇升华','Confirm elevation'):escape(confirmLabel)} ${icon('arrow')}</button></div></div>`;
}
