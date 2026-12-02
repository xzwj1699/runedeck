import type { Reaction } from '../engine/types';

type Impact = 'wall'|'unit'|Reaction;
interface ImpactArt { ink:string; accent:string; body:string; debris:string }

const arc=(count:number,body:string)=>Array.from({length:count},(_,i)=>
  `<g transform="rotate(${Math.round(360*i/count)})">${body}</g>`).join('');

const impacts:Record<Impact,ImpactArt>={
  wall:{ink:'#edb585',accent:'#fff0bd',
    body:'<path d="M-10-19h14v9h-14Zm16 0h11v9H6ZM-7-8h12V3H-7Zm14 0h14V2H7ZM-2 5h13v9H-2Zm15 0h11v9H13Z" fill="#a57c5e"/><path d="m-25-8 14 5-9 5 11 2-6 9 18-15-11-3 9-8-16 4Z" fill="var(--glint)"/>',
    debris:'<path d="m-12-19-5-9 7 4Zm-10 4-13-6 8 1Zm1 19-14 9 6-8Zm12 12-5 12-1-7Zm25-30 8-9-1 6Z"/>'},
  unit:{ink:'#f49d8e',accent:'#ffe4b8',
    body:'<path d="M-8-14q-24 3-15 21l7 5M9-13q22 5 14 23l-6 4" fill="none" stroke-width="4"/><path d="m0-17 4 10 8-3-3 8 7 2-9 3 3 8-9-5-4 10-2-11-8 1 5-7-8-5 11 1Z" fill="var(--glint)"/>',
    debris:'<path d="m-19-15-8-7m4 22-12-2m14 15-8 6m46-35 8-7m-2 21 12-2m-13 14 9 6" stroke-width="2"/>'},
  MELT:{ink:'#ffb48e',accent:'#ccedef',
    body:'<path d="M-19 10q-13-12-3-22 1 7 5 7-3-13 4-17 4 10 6 16 8 16-12 16Z" fill="#f6a266"/><path d="m3 6 5-25 8 2 7 11-9 10Z" fill="var(--glint)"/><path d="m9-17 4 8 6 2" fill="none" stroke="#5b95ab"/><ellipse cx="1" cy="14" rx="24" ry="4" fill="#85c1c4"/>',
    debris:'<g fill="none" stroke="var(--glint)" stroke-width="2.5"><path d="M-9 0c9-9-10-12-1-22m10 20c13-11-9-17 3-29m8 30c11-7-3-13 5-21"/></g>'},
  SUPERCONDUCT:{ink:'#96d9ff',accent:'#eee8ff',
    body:'<path d="m-25-9 5-8 7 9-4 17-7-3Zm39 8 6-14 7 9-3 14-6 4Z" fill="var(--ink)"/><path d="m-18-1 8-9-3 11L0-5l-4 11L9-2l-3 7 13-8" fill="none" stroke="var(--glint)" stroke-width="3"/>',
    debris:'<g fill="none" stroke-width="1.5"><path d="m-29 1-7 4 4-10m19-13 4-9 2 8 8-5M15 18l-6 8-3-7-5 6m27-16 7-4-2 7"/></g>'},
  DETONATE:{ink:'#babf7a',accent:'#ffd18a',
    body:'<path d="M-21 8q-13-9-2-17 0-14 14-12 9-11 18-1 15-3 15 10 11 6 3 16-3 11-17 8-17 8-31-4Z" fill="#83965d"/><path d="m0-15 6 10 7-4-3 12 10 1-13 5-7 8-3-10-12-2 9-5-2-11Z" fill="var(--glint)"/>',
    debris:'<g fill="none" stroke-width="2"><circle cx="-23" cy="-17" r="5"/><circle cx="12" cy="-25" r="3"/><circle cx="26" cy="12" r="6"/><circle cx="-16" cy="23" r="3"/></g>'},
  OVERLOAD:{ink:'#eea1a1',accent:'#ffdf87',
    body:`<circle r="9" fill="#ffbd73"/>${arc(4,'<path d="m-3-7-4-9 7 1-1-12 8 18-7-1 2 7Z" fill="var(--glint)"/>')}`,
    debris:arc(4,'<path d="m-2-24 5-5 2 5-2-12-7 8Z"/><path fill="none" d="m9-17 8-7"/>')},
  SHATTER:{ink:'#9cdce8',accent:'#edfaff',
    body:'<path d="m-13-7 6-13 8 3-7 16Zm22-13 11 14-17 7 1-11ZM-1 9l10-6 9 8-11 8Zm-8-4 6 12-11 5-6-11Z" fill="var(--ink)"/><path d="m-8-17 1 10m21-7-7 9m1 12 5 4m-21 3-2 4" stroke="var(--glint)" fill="none"/>',
    debris:arc(6,'<path d="m-2-21 1-10 4 4-2 8Zm9 2 3-5 1 3Z" fill="var(--glint)"/>')},
};

export function impactArt(id:string|undefined):string {
  if (!id || !Object.hasOwn(impacts,id)) return '';
  const art=impacts[id as Impact];
  return `<svg class="impact-art" data-impact-vfx="${id}" viewBox="-40 -40 80 80" style="--ink:${art.ink};--glint:${art.accent}" fill="var(--ink)" stroke="var(--ink)" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false"><g class="impact-hit">${art.body}</g><g class="impact-fragments">${art.debris}</g></svg>`;
}
