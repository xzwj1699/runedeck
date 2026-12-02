import type { Card, CardType } from '../engine/cards/types';
import type { Tile } from '../engine/types';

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
const elementMotifs: Partial<Record<Tile,{color:string;shape:string}>> = {
  FIRE:{color:'#e9a276',shape:'<path d="M77 8q6 12 0 21l9-7q16 21 1 32-12 10-24 0-12-12 2-28l1 9q10-12 11-27Z"/><path class="cut" d="M77 35q-10 11-5 16 7 6 10-2Z"/>'},
  FROST:{color:'#add9da',shape:'<path d="m76 6 6 19 15-5-10 13 13 8-18-1-4 21-6-17-14 5 9-13-14-8 18 1Z"/><path class="cut" d="m76 20 5 15-5 12-5-13Z"/>'},
  SHOCK:{color:'#e3ca80',shape:'<path d="m79 7-21 30h15l-6 24 29-38H80l9-16Z"/><path class="cut" d="m80 16-13 17h11l-4 15 15-21H77Z"/>'},
  POISON:{color:'#b3c783',shape:'<path d="M78 8q7 12 13 23 11 23-11 27-24 2-21-17 2-10 19-33Z"/><path class="cut" d="M69 40q0 11 11 10m1-23 5 9"/>'},
  RUNE_AMP:{color:'#d9b7d2',shape:'<path d="M76 7 97 34 76 61 54 34Z"/><path class="cut" d="m76 15 15 19-15 19-15-19Zm0 0v38M61 34h30"/>'},
  SPIKE:{color:'#d8b7a2',shape:'<path d="m54 47 8-25 5 18 13-31 5 30 12-17-4 29-17 7Z"/>'},
  CHASM:{color:'#b8aad0',shape:'<path d="m56 16 23 6 17-10-12 20 10 8-28 20 8-21-16-5 14-7Z"/>'},
};
const temporalMotifs:Partial<Record<Card['effects'][number]['kind'],{color:string;shape:string}>>={
  REWIND:{color:'#d4bee9',shape:'<path d="M61 19q21-20 36 6 4 14-6 24-12 12-26 3l4-6q13 7 19-4 7-11-2-19-9-8-18-1l9 3-21 6 1-21Z"/><path class="cut" d="M78 29v9l-7 5"/>'},
  AFTERIMAGE:{color:'#b0e7d6',shape:'<path opacity=".45" d="m47 54 5-18 13-13-2 10-10 16Zm12-6 8-22 13-12-3 15-10 15Z"/><path d="m69 52 7-22 20-19-4 20-13 18-6 6Z"/><path class="cut" d="m76 46 14-22"/>'},
};
const seal: Record<Card['hero'],string> = {
  vanguard:'<path d="m21 41 8-18 8 18-8-5Z"/>',
  elementalist:'<path d="m29 22 6 13-6 9-6-9Z"/><circle cx="21" cy="27" r="2"/><circle cx="37" cy="28" r="2"/>',
  artificer:'<path d="m29 22 9 6v11l-9 5-9-5V28Z"/><circle cx="29" cy="33" r="4"/>',
  chronoblade:'<path d="M20 22h17l-1 4-6 7 6 7 1 4H20l1-4 6-7-6-7Zm3 4h11m-11 14h11"/>',
  neutral:'<path d="m29 23 10 10-10 10-9-10Z"/>',
};
function hash(id:string):number {
  let value=2166136261;
  for(const char of id) value=Math.imul(value ^ char.charCodeAt(0),16777619);
  return value>>>0;
}

/** All geometry is local to this SVG. Repeated cards can share a hand without SVG id collisions. */
export function cardArt(card:Card):string {
  const seed=hash(card.id);
  const element=card.effects.find(effect=>effect.tile && elementMotifs[effect.tile])?.tile;
  const temporal=card.effects.find(e=>e.kind==='REWIND' || e.kind==='AFTERIMAGE')?.kind;
  const motif=(element && elementMotifs[element]) || (temporal && temporalMotifs[temporal]);
  const ink=card.mythic?{paper:'#161511',shadow:'#080908',edge:'#ad8742',light:'#ffe3a2'}:inks[card.hero];
  const light=motif?.color ?? ink.light;
  const fused=card.rarity==='fused';
  const stars=Array.from({length:12},(_,i)=>{
    const n=hash(seed+'-'+i);
    return `<circle cx="${5+n%139}" cy="${5+(n>>>12)%58}" r="${n%4===0?1.1:.6}"/>`;
  }).join('');
  const rays=Array.from({length:9},(_,i)=>`<path transform="rotate(${i*40+seed%28} 76 34)" d="m76 5 1 3-1 3-1-3Z"/>`).join('');
  const foil=card.mythic ? `<g fill="none" stroke="#d3ab62"><path stroke-width="2" d="M2 16 16 2h118l14 14v36l-14 14H16L2 52Z"/><path d="m5 22 15-16h29m53 0h29l13 14m0 27-13 16h-29m-53 0H20L5 46"/><path d="m110 29 7 5-7 5-7-5Zm11 0 7 5-7 5-7-5Z"/></g>` : fused ? `<path fill="none" stroke="#d8ba80" d="m1 17 14-14h117l17 14v34l-14 14H17L1 50Z"/><path fill="none" stroke="#9cc8bc" d="M4 22 20 6h28m56 56h23l18-18"/><path fill="none" stroke="#dba3b5" d="M5 43 23 61h19m66-54h22l15 15"/>` : '';
  const stamp=motif ? `<g transform="translate(93 34) scale(.29) translate(-76 -34)">${symbols[card.type]}</g>` : '';
  const main=motif?.shape ?? symbols[card.type];
  // Stroke-only incisions keep the silhouettes readable at hand-card size.
  const engrave=(shape:string)=>shape.replaceAll('class="cut"',`fill="none" stroke="${ink.shadow}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`);
  return `<svg class="card-art${card.mythic?' mythic-art':fused?' foil':''}" viewBox="0 0 150 68" aria-hidden="true" focusable="false"><rect x="1" y="1" width="148" height="66" rx="2" fill="${ink.paper}"/><path fill="${ink.shadow}" opacity=".6" d="M0 47 28 26l10 6 17-17 21 23 21-17 12 8 18-16 23 23v32H0Z"/>
    <g fill="${light}" opacity=".58">${stars}</g><g fill="none" stroke="${ink.edge}" opacity=".55"><circle cx="76" cy="34" r="27"/><circle cx="76" cy="34" r="23" stroke-dasharray="${3+seed%5} 4"/><path d="M5 34h13m22 0h8m57 0h19l12-10m-12 10 12 10"/><g opacity=".8">${seal[card.hero]}</g></g>
    <g fill="${light}">${rays}<g transform="rotate(${(seed%11)-5} 76 34)">${engrave(main)}</g>${engrave(stamp)}</g>${foil}</svg>`;
}
