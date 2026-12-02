import type { Card, CardType } from '../engine/cards/types';
import { cardCrest } from './cardCrests';
import { cardEmblems, type CardEmblem } from './cardEmblems';
import { cardBorder, cardFrameTier } from './cardFrames';

interface Ink { paper:string; shadow:string; edge:string; light:string }
const inks: Record<Card['hero'], Ink> = {
  vanguard:{paper:'#3b372c',shadow:'#24251f',edge:'#ac855c',light:'#ead2a1'},
  elementalist:{paper:'#303a40',shadow:'#22282f',edge:'#80a9b3',light:'#c8e3da'},
  artificer:{paper:'#40372e',shadow:'#292a26',edge:'#bd9464',light:'#e8cca0'},
  chronoblade:{paper:'#343043',shadow:'#211f31',edge:'#a194b5',light:'#b8e5d8'},
  neutral:{paper:'#393540',shadow:'#292630',edge:'#a497b8',light:'#dfd4e7'},
};
const symbols: Record<CardType,string> = {
  attack:'<path d="m59 56 6-9 20-28 10-9-3 15-21 26-6 4Z"/><path class="cut" d="m66 48 23-30M57 46l15 10m-17 1 7 4"/>',
  skill:'<path d="M75 12 95 21l-3 17q-3 15-17 22-15-8-17-22l-3-17Z"/><path class="cut" d="m75 19 13 6-2 12q-3 8-11 15-9-7-12-15l-1-12Z M75 21v28"/>',
  power:'<path d="m75 7 5 17 15-8-8 16 15 4-17 6 6 15-14-8-8 14-2-17-17 3 11-13-13-8 18-1Z"/><path class="cut" d="m76 24 7 12-10 10-7-11Z"/>',
  construct:'<path d="m68 14 12-1 2 7 7 3 6-3 5 9-5 5 1 7 5 3-5 10-8-2-6 3-1 6-12 1-2-7-7-3-6 3-5-9 6-5-1-7-5-4 5-10 7 2 6-3Z"/><circle class="cut" cx="75" cy="37" r="11"/><path class="cut" d="m75 30 5 7-5 7-5-7Z"/>',
  status:'<path d="m76 8 17 15-3 19-19 18-14-17 2-20Z"/><path class="cut" d="m77 13-7 17 9 4-10 19m-9-30 11 6"/>',
  curse:'<path d="M54 27q9-9 22-9 15 1 23 10-9 14-23 15-13-1-22-16Z"/><path class="cut" d="m77 22 4 8-5 7-3-8Z"/><path d="m64 44 4 7-4 7-4-7Zm20-1 3 5-3 6-3-5Z"/>',
};
function hash(id:string):number {
  let value=2166136261;
  for(const char of id) value=Math.imul(value ^ char.charCodeAt(0),16777619);
  return value>>>0;
}


function tacticSeal(emblem:CardEmblem,role:'primary'|'secondary',ink:Ink):string {
  const pose=role==='primary'?'translate(89 34)':'translate(132 34) scale(.48)';
  const variant=emblem.variant?' data-tactic-variant="'+emblem.variant+'"':'';
  return `<g data-tactic="${emblem.kind}" data-tactic-role="${role}"${variant} transform="${pose}" color="${emblem.color}" fill="currentColor" style="--cut:${ink.shadow}">${emblem.shape}</g>`;
}

/** Repeated cards in a hand use self-contained geometry without shared SVG IDs. */
export function cardArt(card:Card):string {
  const seed=hash(card.id);
  const [primary,secondary]=cardEmblems(card);
  const tier=cardFrameTier(card);
  const ink=tier==='mythic'?{paper:'#181711',shadow:'#080908',edge:'#ad8742',light:'#ffe3a2'}:inks[card.hero];
  const stars=Array.from({length:12},(_,i)=>{
    const n=hash(seed+'-'+i);
    return `<circle cx="${5+n%139}" cy="${5+(n>>>12)%58}" r="${n%4===0?1.1:.6}"/>`;
  }).join('');
  const typeSeal=symbols[card.type].replaceAll('class="cut"',`fill="none" stroke="${ink.shadow}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`);
  const typePose=primary?'translate(51 52) scale(.23) translate(-76 -34)':'translate(13 0)';
  return `<svg class="card-art${tier==='mythic'?' mythic-art':tier==='fused'?' foil':''}" data-card-frame="${tier}" viewBox="0 0 150 68" aria-hidden="true" focusable="false"><rect x="1" y="1" width="148" height="66" rx="2" fill="${ink.paper}"/><path fill="${ink.shadow}" opacity=".65" d="M0 47 28 26l10 6 17-17 21 23 21-17 12 8 18-16 23 23v32H0Z"/>
    <g fill="${ink.light}" opacity=".55">${stars}</g>${cardCrest(card.hero,ink.edge,ink.shadow,ink.light)}
    <g fill="none" stroke="${ink.edge}" opacity=".55"><circle cx="89" cy="34" r="27"/><circle cx="89" cy="34" r="24.5" stroke-dasharray="${3+seed%5} 4"/><path d="M54 34h6m58 0h4"/></g>
    ${primary?tacticSeal(primary,'primary',ink):''}${secondary?tacticSeal(secondary,'secondary',ink):''}
    <g data-card-type="${card.type}" fill="${ink.light}" transform="${typePose}">${typeSeal}</g>${cardBorder(tier)}</svg>`;
}
