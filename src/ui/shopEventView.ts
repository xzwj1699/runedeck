import { beltCapacity,charmCatalog } from '../engine/charms/catalog';
import { charmArt,charmScarcity } from './charmBelt';
import { runEndingView } from './runEndingView';
import { keyChoice, riftGate } from './riftView';
import { rangeBadge } from './spatialView';
import { cardArt } from './cardArt';
import {serviceEligible,servicePicker,shopService} from './servicePreviews';
import { canUpgrade } from '../engine/cards/upgrade';
import { sigils } from '../engine/cards/sigils';
import { canChooseEvent, eventCatalog } from '../engine/run/events';
import { campHealing,canEnterRift, type RunState } from '../engine/run/runState';
import { relicCatalog } from '../engine/relics/catalog';
import { forgeView, roomForgeModes, type ForgeChoice } from './forgeView';
import { cardRulesText } from './cardRules';
import { cardBody,resonanceTerm } from './resonanceView';
import { printedCost, cardName, sigilList } from './handView';
import { escape, tr, type Lang } from './i18n';
import { actName, roomLabel } from './mapView';
import { icon } from './runes';
import './roomLayout.css';

function campRestButton(run:RunState,lang:Lang):string {
  const t=tr(lang),hp=campHealing(run);
  return hp ? `<button data-rest>${t('休息','Rest')} · +${hp} HP</button>` :
    `<button data-rest disabled>${t('休息（生命已满）','Rest (HP full)')}</button>`;
}

export function roomView(run: RunState,lang: Lang,choice: ForgeChoice, riftReward:number|null=null): string {
  const t = tr(lang), leave = `<button data-leave>${t('返回星图','Return to map')} ${icon('map')}</button>`;
  const n = run.map.find(node => node.id === run.nodeId);
  const trueEnding=run.phase==='victory' && run.act===4;
  const towerFinished=run.tower && (run.phase==='victory' || run.phase==='defeat');
  const title = towerFinished ? (run.tower?.retired?t('星塔退隐','Tower retirement'):t('攀塔落幕','Tower run ended')) : trueEnding ? t('真结局 · 裂隙归寂','True ending · Riftfall') : run.phase === 'forge' ? roomLabel('forge',run.act,lang) : run.phase === 'reward' ? t('战利品','Battle rewards') : run.phase === 'victory' ? t('三幕凯旋','Expedition complete') : run.phase === 'defeat' ? t('远征落幕','Expedition ended') : n ? roomLabel(n.type,run.act,lang) : '';
  const beltFull=(run.belt?.length??0)>=beltCapacity(run.relics);
  let body = '';
  if (run.phase === 'victory' || run.phase === 'defeat') {
    body = runEndingView(run,lang);
  } else if (run.phase === 'event') {
    const e = run.eventId && eventCatalog.get(run.eventId);
    if (e) body = `<h2>${escape(e.name[lang])}</h2><p>${escape(e.story[lang])}</p><div class="room-options">${e.choices.map((c,i)=>`<button data-event="${i}" ${canChooseEvent(run,e.id,i)?'':'disabled'}><strong>${escape(c.label[lang])}</strong><small>${escape(c.description[lang])}</small>${c.outcome.charm?`<small data-event-charm="${c.outcome.charm}">${escape(charmCatalog.get(c.outcome.charm)!.description[lang])}</small>`:''}</button>`).join('')}</div>`;
  } else if (run.phase === 'shop') {
    body = `<div class="wares">${(run.shop?.offers ?? []).map(o => {
      const stone=o.charm && charmCatalog.get(o.charm);
      const relic = o.relic && relicCatalog.get(o.relic);
      const name = stone?.name[lang] ?? o.card?.name[lang] ?? (relic && relic.name[lang]) ?? (o.sigil ? t('铭刻','Imprint') + ' · ' + sigils[o.sigil].name[lang] : t('移除卡牌','Remove a card'));
      const description = stone?.description[lang] ?? (o.card && cardRulesText(o.card,lang)) ?? (relic && relic.description[lang]) ?? (o.sigil ? sigils[o.sigil].description[lang] : t('从永久牌组移除一张牌。','Remove one card from the permanent deck.'));
      const service = shopService(o);
      return `<article ${stone?'class="charm-offer"':''}>${stone?charmArt(stone.id)+'<small>'+charmScarcity(stone.id,lang)+'</small>':''}${o.card ? cardArt(o.card)+rangeBadge(o.card,lang)+resonanceTerm(o.card,lang,true) : ''}<h3>${escape(name)}</h3><p>${escape(description)}</p>${service ? servicePicker(run,service,o.id,lang,o.sold) : ''}<button data-buy="${escape(o.id)}"${stone?' data-buy-charm="'+stone.id+'"':''} ${(stone && beltFull) || o.sold || run.gold < o.price || (o.kind === 'remove' && run.deck.length <= 1) || (service && !run.deck.some(card=>serviceEligible(run,service,card))) ? 'disabled' : ''}>${o.sold ? t('售罄','Sold') : t('购买','Buy') + ' · ◈ ' + o.price}</button></article>`;
    }).join('')}${leave}</div>`;
  } else if (run.phase === 'treasure' || run.phase === 'reward') {
    const r = run.reward;
    const relic = r?.relic && relicCatalog.get(r.relic);
    body = `<div class="loot-extras"><p>◈ ${r?.gold ?? 0} ${t('金币','gold')} ${relic ? ' · ' + escape(relic.name[lang]) + ' — ' + escape(relic.description[lang]) : ''}</p>`;
    if(r?.charm){
      const stone=charmCatalog.get(r.charm)!;
      body+=`<section class="charm-offer" data-reward-charm="${stone.id}"><strong>${charmArt(stone.id)}${escape(stone.name[lang])}</strong> <small>${charmScarcity(stone.id,lang)}</small><p>${escape(stone.description[lang])}</p><button data-claim-charm ${beltFull?'disabled':''}>${t('额外领取符石','Claim bonus charm')}</button><small> ${beltFull?t('腰带已满。可先弃置一枚腾格；直接结算会放弃此符石。','Belt full. Discard a charm to free a slot, or finish to leave this one behind.'):t('选牌或跳过时，此符石会自动收入腰带。','Choosing or skipping a card automatically stows this charm.')}</small></section>`;
    }
    body += (run.phase==='treasure' ? keyChoice(run,'blue',lang) : keyChoice(run,'red',lang))+'</div>';
    body += canEnterRift(run) ? riftGate(run,lang,riftReward) : run.phase === 'treasure' ? `<button class="primary" data-leave>${t('领取宝藏','Claim treasure')}</button>` : `<div class="room-options">${r?.cards.map((c,i)=>`<button data-reward="${i}">${cardArt(c)}${rangeBadge(c,lang)}<strong>${cardName(c,lang)} · ${printedCost(c)}</strong><small>${cardBody(c,lang)}</small>${resonanceTerm(c,lang,true)}${sigilList(c,lang)}</button>`).join('') ?? ''}</div><button data-reward="skip">${t('跳过选牌','Skip card')}</button>`;
  } else if (run.phase === 'campfire' || run.phase === 'forge') {
    const camp = run.phase === 'campfire';
    if (camp) body += `<div class="camp-services"><div class="camp-options">${campRestButton(run,lang)}<div class="camp-upgrade">${servicePicker(run,{kind:'upgrade'},'upgrade',lang)}<button data-upgrade ${!run.deck.some(canUpgrade)?'disabled':''}>${t('升级所选牌','Upgrade card')}</button></div></div>${keyChoice(run,'gold',lang)}</div>`;
    const modes = roomForgeModes(run);
    if (modes.fuse || modes.imprint || modes.mythic!==undefined) body += forgeView(run.deck,choice,lang,t('确认锻造','Confirm craft'),modes,run.relics);
    body += leave;
  }
  const compact=['reward','treasure','event','shop','campfire','forge'].includes(run.phase);
  return `<div class="encounter-head"><div><p class="act-line"><span></span>${actName(run.act,lang)}${n ? ' · ' + t('第','Floor ') + (n.row+1) + t('层','') : ''}</p><h1>${title}</h1></div></div><section class="panel room"${compact?` data-room-layout="${run.phase}"`:''}><div class="room-content">${body}</div></section>`;
}
