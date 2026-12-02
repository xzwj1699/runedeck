import { resonanceCatalog, resonances } from '../engine/cards/resonances';
import { tileNames } from '../engine/elements';
import type { Text } from '../engine/types';
import type { Card, EffectStep } from '../engine/cards/types';
import type { Profile } from '../engine/meta/profile';
import { cardArt } from './cardArt';
import { escape, tr, type Lang } from './i18n';
import { sigils } from '../engine/cards/sigils';
import { rangeBadge } from './spatialView';

export function resonanceTerm(card:Card, lang:Lang, showEffect=false):string {
  const entry=card.resonance && resonanceCatalog[card.resonance];
  if(!entry) return '';
  const t=tr(lang),name=escape(entry.name[lang]);
  const effect=escape(entry.description[lang]+(card.mythic?' '+entry.mythic[lang]:''));
  return `<span class="resonance-term" data-resonance="${entry.id}" title="${effect}">✦ ${t('共鸣','Resonance')} · ${name}</span>${showEffect?`<span class="resonance-effect">${effect}</span>`:''}`;
}

const effectNames:Record<EffectStep['kind'],Text> = {
  DAMAGE:{zh:'伤害',en:'Damage'}, BLOCK:{zh:'格挡',en:'Block'}, ROW_DAMAGE:{zh:'范围伤害',en:'Area damage'},
  BLOCK_SLAM:{zh:'格挡加伤',en:'Block + damage'}, COUNTER:{zh:'反击',en:'Counter'}, DRAW:{zh:'抽牌',en:'Draw'},
  MOVE:{zh:'移动',en:'Move'}, PUSH:{zh:'击退',en:'Push'}, PULL:{zh:'牵引',en:'Pull'}, SWAP:{zh:'易位',en:'Swap'},
  AFTERIMAGE:{zh:'留影',en:'Place afterimage'}, REWIND:{zh:'回溯',en:'Rewind'},
  GAIN_STEP:{zh:'战术步',en:'Steps'}, GAIN_ENERGY:{zh:'能量',en:'Energy'}, SET_TILE:{zh:'地形',en:'Terrain'},
  SUMMON:{zh:'机关耐久',en:'Construct HP'}, OVERCHARGE:{zh:'充能',en:'Charge'}, DETONATE_CONSTRUCTS:{zh:'引爆',en:'Detonate'},
};
export function fusedValues(card:Card,lang:Lang):string {
  if(!card.fusedFrom) return '';
  const t=tr(lang);
  const steps=card.effects.map(e=>{
    if(e.kind==='SET_TILE' && e.tile) return tileNames[e.tile][lang];
    const label=effectNames[e.kind][lang];
    if(e.kind==='MOVE' || e.kind==='SWAP' || e.kind==='AFTERIMAGE' || e.kind==='REWIND') return label;
    return label+' '+e.amount+(e.perEnergy?' × X':'');
  });
  return `<span class="forge-values">${t('基础效果','Base effects')} · ${escape(steps.join(' → '))}</span>`;
}

export function resonanceHall(profile:Profile,lang:Lang):string {
  const t=tr(lang),discovered=new Set(profile.discovered);
  const count=resonances.filter(r=>discovered.has('resonance:'+r.id)).length;
  const cards=profile.mythicHall;
  return `<section class="resonance-library"><h3>${t('融合共鸣谱','Resonance recipes')} <small>${count} / ${resonances.length} ${t('已发现','discovered')}</small></h3>
    <div class="codex-entries">${resonances.map(entry=>{
      const seen=discovered.has('resonance:'+entry.id);
      return `<details data-recipe="${entry.id}"><summary><span class="discovery-dot ${seen?'seen':''}" aria-hidden="true"></span><strong>${escape(entry.name[lang])}</strong><small>${seen?t('已发现','Discovered'):t('未发现','Undiscovered')}</small></summary><dl class="recipe-facts"><dt>${t('配方','Recipe')}</dt><dd>${escape(entry.recipe[lang])}</dd><dt>${t('共鸣','Resonance')}</dt><dd>${escape(entry.description[lang])}</dd><dt>${t('传奇','Mythic')}</dt><dd>${escape(entry.mythic[lang])}</dd></dl></details>`;
    }).join('')}</div>
    <h3>${t('神牌名人堂','Mythic hall')} <small>${cards.length} ${t('张收藏','collected')}</small></h3>
    ${cards.length?`<div class="hall-cards">${cards.map(card=>`<article class="mythic-panel" data-hall-card="${escape(card.id)}">${cardArt(card)}<h4>${escape(card.name[lang])}</h4><small>${card.xCost?'X · ':''}${card.cost} ${t('能量','Energy')} · ${rangeBadge(card,lang)}</small>${resonanceTerm(card,lang,true)}${fusedValues(card,lang)}<p>${escape(card.description[lang])}</p><small>${t('印记','Sigils')} ${card.sigils.length}/3 · ${card.sigils.map(id=>escape(sigils[id].name[lang])).join(' / ')}</small></article>`).join('')}</div>`:`<p class="ledger-empty">${t('在第二幕或第三幕的远古熔炉升华一张融合牌，即可将它收入收藏。','Elevate a fused card at an Ancient Forge in Act II or III to add it to your collection.')}</p>`}</section>`;
}
