import type {Card,EffectStep} from '../engine/cards/types';
import type {ConstructKind,Tile} from '../engine/types';

type Kind=EffectStep['kind'];
interface Engraving {color:string;shape:string}
export interface CardEmblem extends Engraving {kind:Kind;variant?:string}

const path=(d:string)=>'<path d="'+d+'"/>';
const line=(d:string,width=2,color='currentColor')=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"/>';
const cut=(d:string)=>line(d,2,'var(--cut)');
const glyph=(color:string,solid:string,score='',outline=''):Engraving=>({
  color,shape:path(solid)+(score?cut(score):'')+(outline?line(outline):''),
});

// Coordinates are local to the central seal, with broad silhouettes for the compact hand.
const tactics:Record<Kind,Engraving>={
  DAMAGE:glyph('#efd29a','M-17 19l3-10L5-14l14-8-6 16L-7 14l-7 2Z','m-10 9 21-22','m-18 4 14 12m-17 2 6 5'),
  BLOCK:glyph('#abd1bd','M0-22 19-15l-2 18Q14 15 0 23-15 15-17 3l-2-18Z','m0-15 12 5-1 12q-2 8-11 14Z'),
  PUSH:glyph('#efb77b','M-21-8h17v-9L14 0-4 17V8h-17l5-8Z M17-13l5 5v18l-5 4Z','m-12 0 12 0','M-24-15l9 2m-9 27 9-2'),
  PULL:glyph('#e2ca9a','M-20-17q8 1 15 12l8 13q5 8 10 0l3-9-6 4 6-18 7 14-3 1q-2 18-12 18-7 0-13-10l-8-14q-4-6-9-7Z','m6-11-2 7','M-18-20q5-4 8 1'),
  SWAP:glyph('#c0d6c5','M-22-8q14-18 30-8v-6l13 13L4-4l2-6q-13-7-28 6Z M22 8Q8 26-8 16v6L-21 9l17-5-2 6q13 7 28-6Z','m-6-14 6 0m-1 28 5-1'),
  MOVE:glyph('#9cd7c5','M-4-21l13 4-7 13 4 8 13 2q4 1 2 6L11 17l-20-1-8-8 11-12Z','m-2-6 7 3m-10 3 7 3m-15 9 9 3 13 0','M-23-8l12-1m-14 8 11-1m-9 22 11-2'),
  GAIN_STEP:glyph('#b3d8b1','M-18 3q-3-9 2-16 6-6 10 0 2 5-4 15Z M-17 8l8-2 1 8-6 3Z M4-5q-1-9 6-15 6-3 9 3 0 7-8 13Z M4 0l7-1 1 7-7 3Z','','m2 15 8-2-2 7'),
  BLOCK_SLAM:glyph('#e8bc85','M-7-21l16 6-3 17q-3 12-15 18Q-20 11-19-5l1-12Z M14-16l6-4-2 10 7-1-9 10 6 8-9-4-3 9V1Z','m-1-7-4 14-5 6m0-25-2 13'),
  ROW_DAMAGE:glyph('#f0b783','M-23 10Q-5 9 22-17 16 1-7 13l-13 5Z','','M-22-12h11v13h-11Zm17 0H6v13H-5Zm17 0h10V1H12Z'),
  DRAW:glyph('#dfca96','m-22-10 11-5 8 24-11 6Zm13-7 12-2 4 27-12 2Z M6-17l17 3-5 29L1 12Z','m7 13 2-4-1 5m1-18 6-3 3 7-6 3Z','m9 14-4 7m-8-9-1 6'),
  GAIN_ENERGY:glyph('#f1d278','M3-23-13 4h12l-5 19L17-7H4l7-16Z','m3-10-8 12h6','m-18-4-4-4m23-11 2-5m11 26 6 2m-24 11-3 6'),
  COUNTER:glyph('#dec294','M-9-19 7-14 4 0q-3 10-12 16-12-7-14-18l-1-11Z M21 11q4-22-12-25l1-7-12 10 12 9-1-7q11 3 9 20Z','m-18-8 7 13 5-4','m6 18 5-2'),
  SUMMON:glyph('#dcbe90','M-19 9 0 0l19 9-19 10Z M-19 12 0 22l19-10v4L0 26l-19-10Z','m-9 8 9-5 9 5-9 5Z','M0-24v17m-7-7 7 7 7-7'),
  OVERCHARGE:glyph('#ebc978','M-17-11l6 2 6-5 1-7H6l1 8 6 3 6-2 5 9-6 5-1 7 4 5-7 7-6-4-8 2-3 5-9-4 1-7-5-5-6-1 1-10 7-2Z','M4-12-8 3h8l-2 10L9-4H2Z'),
  DETONATE_CONSTRUCTS:glyph('#efa17c','M-1-23l6 13 10-8-2 13 12 3-13 7 6 13-14-7-9 12-1-14-16 4 10-13-11-7 15-1Z','m0-8 7 11-7 7-7-10Z','m17-13 4-4m-42 34 5-4'),
  AFTERIMAGE:glyph('#aee4d5','M-23 16l3-13 13-17-3 15-10 15Z M-12 17l6-19 15-18-5 20-12 15Z M2 20 8 1l16-19-4 20-12 16Z','m9 11 9-15'),
  REWIND:glyph('#d7c6e8','M-17-10Q-3-29 14-15q18 16 2 33Q2 29-13 15l5-5q13 11 21-3 7-14-9-20-8-3-14 6l8 2-18 8V-18Z','','M2-7v11l-7 4'),
  SET_TILE:glyph('#c6c4a4','M-22 3 0-11 22 3 0 17Z','m-12 3 12-7 12 7-12 8Z'),
};

const terrains:Record<Tile,Engraving>={
  NORMAL:tactics.SET_TILE,
  FIRE:glyph('#edaa7a','M2-24q8 12 0 24l11-8q17 19 1 29-12 7-25-1-14-10-4-28l3 10q10-11 14-26Z','m1 27-7 10q1 7 7 6'),
  FROST:glyph('#b5e2e5','M0-24 5-9l12-9-3 14 12 4-14 6 5 13-12-6-5 13-5-15-12 7 4-15-13-5 14-4-5-13 13 8Z','M0-12 5 0 0 10-5 0Z'),
  SHOCK:glyph('#e7cc81','m7-24-25 28h14l-7 21 29-34H4l10-15Z','m1-12-12 13h7'),
  POISON:glyph('#bbd38e','M2-24Q20 0 17 12q-4 14-20 11-24-4-12-25Z','M-9 7q0 9 9 9m1-18 4 6'),
  SPIKE:glyph('#ddb9a5','m-23 14 6-25 6 17L1-24 8 7l11-16-4 25-16 7Z','m-2-13 0 21'),
  RUNE_AMP:glyph('#dbb9d5','M0-25 22 0 0 24-22 0Z','M0-16 14 0 0 16-14 0Zm0 0v32M-14 0h28'),
  CHASM:glyph('#c3b3db','m-22-17 22 6 23-10L9-1l10 8-31 18 11-20-19-6 13-8Z','m-5 12 14-14'),
};

const deployment:Record<ConstructKind,Engraving>={
  turret:glyph('#dbbf90','M-15 5h20l5-9 14-2-1-7-18 1-4-6-13 2-4 9Z M-10 8l-5 9h27l-5-9Z','m-9-5 8-2m12-3 10-1'),
  'frost-beacon':glyph('#b7dedf','M0-21 11-7 5 7h-10l-7-14Z M-7 10H7l7 8h-28Z','M0-15v17m-8-9 8 4 7-4','m-20-8 5 3m31-5 5-4'),
  'shock-coil':glyph('#e0cc87','M-2-21h5L5 9h-7Z M-10 12h20l5 7h-30Z','','M-10-13q10-5 20 0-1 5-20 6-5 4 18 6 6 5-17 7'),
  'explosive-core':glyph('#eab286','M-13-8-3-16l14 2 8 12-3 14-11 7-14-2-8-12Z','m-7-4 8-5 8 5v8l-8 5-8-5Z','M5-15q0-9 11-7m2 3 4 1'),
  'shield-pillar':glyph('#c1d8b6','M0-21 12-15 14 4 0 15-14 4l2-19Z M-12 13l12 7 12-7 4 6-16 6-16-6Z','m0-12 7 3-1 10-6 6Z'),
};
const crossSweep=glyph('#e7bb91','M-20 6Q0 13 18-14 17 6 0 14l-12 2Z','','M-7-20H7v12h13V6H7v14H-7V6h-13V-8h13Z');

function emblem(card:Card,e:EffectStep):CardEmblem {
  if(e.kind==='SUMMON' && e.construct) return {kind:e.kind,variant:e.construct,...deployment[e.construct]};
  if(e.kind==='SET_TILE' && e.tile) return {kind:e.kind,variant:e.tile,...terrains[e.tile]};
  if(e.kind==='ROW_DAMAGE' && (e.range??card.range)==='AROUND_HERO') return {kind:e.kind,variant:'cross',...crossSweep};
  return {kind:e.kind,...tactics[e.kind]};
}

// A push attack carries a push seal even when its opening step deals damage.
const priority:Record<Kind,number>={DAMAGE:1,BLOCK:1,DRAW:2,GAIN_ENERGY:2,GAIN_STEP:2,
  PUSH:3,PULL:3,SWAP:3,MOVE:3,BLOCK_SLAM:3,ROW_DAMAGE:3,COUNTER:3,SUMMON:3,OVERCHARGE:3,DETONATE_CONSTRUCTS:3,
  REWIND:3,AFTERIMAGE:3,SET_TILE:3};

export function cardEmblems(card:Card):CardEmblem[] {
  if(card.type==='status'||card.type==='curse') return [];
  const ranked=(steps:EffectStep[])=>steps.filter(e=>e.kind!=='DRAW'||e.amount>0)
    .sort((a,b)=>priority[b.kind]-priority[a.kind]).map(e=>emblem(card,e));
  const boundary=card.effects.findIndex(e=>e.targeting!==undefined);
  const base=ranked(boundary<0?card.effects:card.effects.slice(0,boundary));
  const catalyst=boundary<0?[]:ranked(card.effects.slice(boundary));
  const primary=base[0]??catalyst[0];
  if(!primary) return [];
  const detail=[...catalyst,...base].find(e=>e.kind!==primary.kind||e.variant!==primary.variant);
  return detail?[primary,detail]:[primary];
}
