import { beltCapacity,charmCatalog } from '../engine/charms/catalog';
import { charmArt,charmScarcity } from './charmBelt';
import { towerEntry,towerEnding } from './towerView';
import { keyChoice, riftGate } from './riftView';
import { difficulty } from '../engine/run/challenges';
import { rangeBadge, rangeLabel } from './spatialView';
import { cardArt } from './cardArt';
import { canImprint } from '../engine/cards/fusion';
import { canUpgrade } from '../engine/cards/upgrade';
import { sigils } from '../engine/cards/sigils';
import { canChooseEvent, eventCatalog } from '../engine/run/events';
import { canEnterRift, type RunState } from '../engine/run/runState';
import type { Card } from '../engine/cards/types';
import { relicCatalog } from '../engine/relics/catalog';
import { forgeView, roomForgeModes, type ForgeChoice } from './forgeView';
import { cardRulesText } from './cardRules';
import { cardBody,resonanceTerm } from './resonanceView';
import { printedCost, cardName, sigilList } from './handView';
import { escape, tr, type Lang } from './i18n';
import { actName, roomLabel } from './mapView';
import { icon } from './runes';
import './roomLayout.css';

const deckSelect = (deck: Card[], lang: Lang, key: string, allowed: (c: Card)=>boolean = () => true) => {
  const first = deck.findIndex(allowed);
  return `<select data-service="${escape(key)}" aria-label="${tr(lang)('选择卡牌','Select card')}">${deck.map((c,i)=>`<option value="${i}" ${allowed(c) ? '' : 'disabled'} ${i===first ? 'selected' : ''}>${i+1}. ${escape(c.name[lang])} · ${rangeLabel(c,lang)}</option>`).join('')}</select>`;
};
export function roomView(run: RunState,lang: Lang,choice: ForgeChoice, riftReward:number|null=null): string {
  const t = tr(lang), leave = `<button data-leave>${t('返回星图','Return to map')} ${icon('map')}</button>`;
  const n = run.map.find(node => node.id === run.nodeId);
  const trueEnding=run.phase==='victory' && run.act===4;
  const towerFinished=run.tower && (run.phase==='victory' || run.phase==='defeat');
  const title = towerFinished ? (run.tower?.retired?t('星塔退隐','Tower retirement'):t('攀塔落幕','Tower run ended')) : trueEnding ? t('真结局 · 裂隙归寂','True ending · Riftfall') : run.phase === 'forge' ? roomLabel('forge',run.act,lang) : run.phase === 'reward' ? t('战利品','Battle rewards') : run.phase === 'victory' ? t('三幕凯旋','Expedition complete') : run.phase === 'defeat' ? t('远征落幕','Expedition ended') : n ? roomLabel(n.type,run.act,lang) : '';
  const beltFull=(run.belt?.length??0)>=beltCapacity(run.relics);
  let body = '';
  if (run.phase === 'victory' || run.phase === 'defeat') {
    body = `${trueEnding?`<p class="ending-seal">✦ ${t('三把秘钥已完成使命。裂隙主宰败退，你的图鉴已留下「裂隙归寂」徽章。','The Rift Sovereign has fallen. The Riftfall badge now marks your codex.')}</p>`:''}<p>${towerFinished?towerEnding(run,lang):t('抵达第','Reached Act ')+run.act+t('幕','')+' · '+t('已踏足','Rooms visited')+' '+run.visited.length}</p>${towerEntry(run,lang)}<button data-home class="primary">${t('返回主界面','Main menu')}</button>`;
  } else if (run.phase === 'event') {
    const e = run.eventId && eventCatalog.get(run.eventId);
    if (e) body = `<h2>${escape(e.name[lang])}</h2><p>${escape(e.story[lang])}</p><div class="room-options">${e.choices.map((c,i)=>`<button data-event="${i}" ${canChooseEvent(run,e.id,i)?'':'disabled'}><strong>${escape(c.label[lang])}</strong><small>${escape(c.description[lang])}</small>${c.outcome.charm?`<small data-event-charm="${c.outcome.charm}">${escape(charmCatalog.get(c.outcome.charm)!.description[lang])}</small>`:''}</button>`).join('')}</div>`;
  } else if (run.phase === 'shop') {
    body = `<div class="wares">${(run.shop?.offers ?? []).map(o => {
      const stone=o.charm && charmCatalog.get(o.charm);
      const relic = o.relic && relicCatalog.get(o.relic);
      const name = stone?.name[lang] ?? o.card?.name[lang] ?? (relic && relic.name[lang]) ?? (o.sigil ? t('铭刻','Imprint') + ' · ' + sigils[o.sigil].name[lang] : t('移除卡牌','Remove a card'));
      const description = stone?.description[lang] ?? (o.card && cardRulesText(o.card,lang)) ?? (relic && relic.description[lang]) ?? (o.sigil ? sigils[o.sigil].description[lang] : t('从永久牌组移除一张牌。','Remove one card from the permanent deck.'));
      const service = o.kind === 'imprint' || o.kind === 'remove';
      const valid = (card: Card) => !o.sigil || canImprint(card,o.sigil);
      return `<article ${stone?'class="charm-offer"':''}>${stone?charmArt(stone.id)+'<small>'+charmScarcity(stone.id,lang)+'</small>':''}${o.card ? cardArt(o.card)+rangeBadge(o.card,lang)+resonanceTerm(o.card,lang,true) : ''}<h3>${escape(name)}</h3><p>${escape(description)}</p>${service ? deckSelect(run.deck,lang,o.id,valid) : ''}<button data-buy="${escape(o.id)}"${stone?' data-buy-charm="'+stone.id+'"':''} ${(stone && beltFull) || o.sold || run.gold < o.price || (o.kind === 'remove' && run.deck.length <= 1) || (service && !run.deck.some(valid)) ? 'disabled' : ''}>${o.sold ? t('售罄','Sold') : t('购买','Buy') + ' · ◈ ' + o.price}</button></article>`;
    }).join('')}</div>${leave}`;
  } else if (run.phase === 'treasure' || run.phase === 'reward') {
    const r = run.reward;
    const relic = r?.relic && relicCatalog.get(r.relic);
    body = `<div class="loot-extras"><p>◈ ${r?.gold ?? 0} ${t('金币','gold')} ${relic ? ' · ' + escape(relic.name[lang]) + ' — ' + escape(relic.description[lang]) : ''}</p>`;
    if(r?.charm){
      const stone=charmCatalog.get(r.charm)!;
      body+=`<section class="charm-offer" data-reward-charm="${stone.id}"><strong>${charmArt(stone.id)}${escape(stone.name[lang])}</strong> <small>${charmScarcity(stone.id,lang)}</small><p>${escape(stone.description[lang])}</p><button data-claim-charm ${beltFull?'disabled':''}>${t('额外领取符石','Claim bonus charm')}</button><small> ${t('在选牌或离开前领取。','Collect before choosing a card or leaving.')}</small></section>`;
    }
    body += (run.phase==='treasure' ? keyChoice(run,'blue',lang) : keyChoice(run,'red',lang))+'</div>';
    body += canEnterRift(run) ? riftGate(run,lang,riftReward) : run.phase === 'treasure' ? `<button class="primary" data-leave>${t('领取宝藏','Claim treasure')}</button>` : `<div class="room-options">${r?.cards.map((c,i)=>`<button data-reward="${i}">${cardArt(c)}${rangeBadge(c,lang)}<strong>${cardName(c,lang)} · ${printedCost(c)}</strong><small>${cardBody(c,lang)}</small>${resonanceTerm(c,lang,true)}${sigilList(c,lang)}</button>`).join('') ?? ''}</div><button data-reward="skip">${t('跳过选牌','Skip card')}</button>`;
  } else if (run.phase === 'campfire' || run.phase === 'forge') {
    const camp = run.phase === 'campfire';
    if (camp) body += `<div class="camp-services"><div class="camp-options"><button data-rest>${t('休息','Rest') + ' · +' + Math.min(run.maxHp - run.hp,Math.ceil(run.maxHp*difficulty(run.ascension ?? 0).restFraction)) + ' HP'}</button><div>${deckSelect(run.deck,lang,'upgrade',canUpgrade)}<button data-upgrade ${!run.deck.some(canUpgrade)?'disabled':''}>${t('升级所选牌','Upgrade card')}</button></div></div>${keyChoice(run,'gold',lang)}</div>`;
    const modes = roomForgeModes(run);
    if (modes.fuse || modes.imprint || modes.mythic!==undefined) body += forgeView(run.deck,choice,lang,t('确认锻造','Confirm craft'),modes,run.relics);
    body += leave;
  }
  const compact=['reward','treasure','event','shop','campfire','forge'].includes(run.phase);
  return `<div class="encounter-head"><div><p class="act-line"><span></span>${actName(run.act,lang)}${n ? ' · ' + t('第','Floor ') + (n.row+1) + t('层','') : ''}</p><h1>${title}</h1></div></div><section class="panel room"${compact?` data-room-layout="${run.phase}"`:''}><div class="room-content">${body}</div></section>`;
}
