import { beltCapacity,charmCatalog,type CharmId } from '../engine/charms/catalog';
import { escape,tr,type Lang } from './i18n';
import './charmBelt.css';

// Each engraving sits inside the same cut-stone silhouette, including in the shop and on a reward.
const strokes:Record<CharmId,string>={
  'tidal-stone':'M3 14q4-6 8-2t9-3m-17 9q4-5 8-2t9-3',
  'blink-stone':'m3 9 5-4 4 4-5 5Zm8 6 5-5 5 4-4 5Z',
  'fire-flask':'M12 3c3 5-3 8 1 10l3-5q8 10-3 12Q3 21 6 13l3-5q-1 5 2 5Z',
  'frost-flask':'M12 3v18M4 7l16 10M4 17 20 7M8 5l4 3 4-3m-8 14 4-3 4 3',
  'storm-net':'m13 3-8 10h6l-1 7 9-12h-7Z',
  'venom-flask':'M12 3Q8 9 6 12q-5 9 6 9t6-9Z M8 15q0 3 3 3',
  'echo-stone':'M4 12q5-7 10-8M5 16q8-1 13-10M10 19q6-1 11-8',
  'energy-stone':'m12 3 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z',
  'insight-stone':'M2 12q10-13 20 0-10 13-20 0Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  'aegis-stone':'m12 3 8 3-1 9-7 6-7-6-1-9Zm0 4v10',
  'sunder-stone':'m12 3 8 4-2 9-6 5-7-6-1-8Zm2 1-5 8 5 1-5 7',
  'stride-stone':'m4 18 6-7-1-5 6-2 1 8-7 7Zm12-3 4-4',
  'forge-stone':'m4 10 8-6 6 4-4 5-4-2-5 9-2-2 5-8Z',
  'overclock-stone':'m8 4 3-1 2 3 4-1 3 4-2 3 2 3-2 4-4-1-2 3-4-2v-3l-4-2 1-4 3-1Zm2 7 3-2 2 3-3 2Z',
  'afterimage-stone':'m5 5 7-2-3 8-5 5 2-8Zm7 6 8-6-3 10-7 6Z',
  'healing-dew':'M12 3q9 9 7 14-2 5-7 4-7 0-7-6 0-4 7-12Zm0 7v7m-3-3h6',
  'melt-stone':'m4 9 6-5-1 10-6 1Zm12-4q-5 7-3 11 3 6 7 1 2-4-4-12Z',
  'hook-stone':'M17 4 8 16q-3 5-5-1l1-4m12-7 4 3',
  'spike-stone':'m2 18 4-10 3 7 4-12 3 12 5-6-2 10Z',
  'purify-stone':'m12 3 3 6 5 1-4 4 1 6-5-3-5 3 1-6-4-4 5-1Z',
};
export function charmArt(id:CharmId):string{
  return `<svg class="charm-art" data-charm-art="${id}" viewBox="0 0 28 28" aria-hidden="true" focusable="false"><path fill="#2c3431" stroke="currentColor" d="m8 2 13 1 5 8-2 12-12 3-9-7 1-11Z"/><path transform="translate(2 2)" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" d="${strokes[id]}"/></svg>`;
}
export function charmScarcity(id:CharmId,lang:Lang):string{
  const rarity=charmCatalog.get(id)!.rarity,t=tr(lang);
  return rarity==='rare'?t('稀有','Rare'):rarity==='uncommon'?t('罕见','Uncommon'):t('普通','Common');
}
export function beltView(belt:readonly CharmId[]|undefined,relics:readonly string[]|undefined,lang:Lang,battle:boolean):string{
  const t=tr(lang),items=belt??[],cap=beltCapacity(relics??[]);
  const slots=Array.from({length:cap},(_,i)=>{
    const id=items[i],charm=id && charmCatalog.get(id),number=i+1;
    if(!charm) return `<div class="charm-pocket empty"><button type="button" data-charm-slot="${i}" disabled aria-label="${t('空槽','Empty slot')} ${number}"><i>◇</i><small>${t('空槽','Empty')}</small></button></div>`;
    const name=escape(charm.name[lang]),detail=escape(charm.description[lang]);
    const label=escape(t('槽位 ','Slot ')+number+' · '+charm.name[lang]+' · '+charmScarcity(id,lang)+' · '+charm.description[lang]);
    const content=charmArt(id)+'<span>'+name+'</span>';
    const attrs=`data-charm-slot="${i}" data-charm-id="${id}" data-charm-rarity="${charm.rarity}" aria-label="${label}"`;
    const control=battle?`<button type="button" ${attrs} aria-pressed="false" title="${label}">${content}</button>`:
      `<details><summary ${attrs}>${content}</summary><p>${detail}</p></details>`;
    return `<div class="charm-pocket">${control}<button type="button" class="discard-charm" data-charm-discard="${i}" aria-label="${t('弃置','Discard')} ${name}" title="${t('弃置','Discard')} ${name}">×</button></div>`;
  }).join('');
  return `<section class="charm-belt" data-charm-belt data-charm-mode="idle" aria-label="${t('战术符石腰带','Tactical charm belt')}"><div class="belt-label"><b>${t('符石腰带','Charm belt')}</b><span data-belt-count>${items.length}/${cap}</span>${battle?'<kbd>C</kbd><small>F1–F3 '+t('速选','quick aim')+'</small>':''}</div><div class="charm-slots" style="--slots:${cap}">${slots}</div>
    ${!battle && items.length>=cap?`<small data-belt-full>${t('腰带已满。弃置一枚符石可腾出槽位。','Belt full. Discard a charm to free a slot.')}</small>`:''}${battle?'<div data-charm-detail role="status" hidden></div>':''}</section>`;
}
