import type { Card } from '../engine/cards/types';

const spokes=(count:number,shape:string)=>Array.from({length:count},(_,i)=>
  `<g transform="rotate(${i*360/count})">${shape}</g>`).join('');

// Every crest uses the ink, enamel and highlight of the printed card. The silhouettes also work in gold foil.
const shoulder='<path fill="var(--edge)" d="m-5-9-20-8 4 9 13 5-11-2 5 7 10 1-7 1 6 5 6-4Z"/><path d="m-20-12 12 6m-8 3 8 2" fill="none"/>';
const blade='<path fill="var(--edge)" d="m-11 14 1-23 3-11 3 10-3 23-2 4Z"/><path d="m-7-14-2 24m-5 2 11 2" fill="none"/>';
const ribbons='<path fill="var(--edge)" d="M-2-25C9-21 13-11 9-1l-5 5C8-9 4-12 1-16c2 9-3 14-8 14 4-6 7-12 5-23Z"/><path d="M0-21q8 10 6 17" fill="none"/>';
const needle='<path fill="var(--edge)" d="M-25 14q7-3 13-16l-1-11-5 6 2-12 6-4 1 17q-2 15-13 24Z"/><path fill="none" d="m-18 10 7-11"/>';
const crests:Record<Card['hero'],string>={
  vanguard:`${shoulder}<g transform="scale(-1 1)">${shoulder}</g>
    <g transform="rotate(-34)">${blade}</g><g transform="scale(-1 1) rotate(-34)">${blade}</g>
    <path fill="var(--dark)" stroke-width="1.7" d="m0-19 13 5-1 15q-1 11-12 18Q-11 12-12 1l-1-15Z"/>
    <path fill="var(--edge)" d="m0-15 9 4-1 13-8 12-7-12-2-13Z"/><path fill="var(--dark)" d="m0-10 5 5-3 2-2 12-2-12-3-2Z"/>
    <path d="m-7-11 1 11 3 5m9-16L5 0 3 4" fill="none"/>`,
  elementalist:`${spokes(3,ribbons)}<circle r="7" fill="var(--dark)"/>
    <path fill="var(--edge)" d="m0-5 4 6-4 4-4-4Z"/>
    <g fill="none" stroke-width=".75">${spokes(3,'<path d="M-7-21q-8 3-13 13m-1 4 1-4 3 1"/><circle cx="-5" cy="-21" r="1"/>')}</g>`,
  artificer:`${spokes(12,'<path fill="var(--edge)" d="m-3-15-1-5 3-2 4 1 1 5Z"/>')}
    <circle r="17" fill="var(--edge)"/><circle r="13.5" fill="var(--dark)"/>
    ${spokes(3,'<path fill="var(--edge)" d="m-2-12 3-1 3 8-4 4-1-6Z"/><circle cx="0" cy="-10" r="1.2" fill="var(--dark)"/>')}
    <path fill="var(--edge)" d="m-5-2 5-4 5 3v5l-5 5-5-3Z"/><circle r="2" fill="var(--dark)"/>
    <path fill="none" d="m-22 11 6 10 9 1m29-35-5-9-8-1" stroke-width="1.5"/>`,
  chronoblade:`${needle}<g transform="rotate(180)">${needle}</g>
    <path fill="none" stroke-dasharray="3 3" d="M-14 14q4 9 18 8m9-37q-5-9-16-6"/>
    <path fill="var(--dark)" d="M-9-16H9C9-6 3-4 2 0c1 5 7 6 7 16H-9c0-10 6-12 7-16-1-4-7-6-7-16Z"/>
    <path fill="var(--edge)" d="M-6-11H6L0-3Zm0 23 6-8 6 8Z"/><path fill="none" stroke-width="2" d="M-11-17h22m-22 34h22"/>
    <path fill="none" d="m-4 1 3-3m1 1v6"/>`,
  neutral:'<path fill="var(--edge)" d="m0-14 11 14-11 14-11-14Z"/><path fill="var(--dark)" d="m0-8 6 8-6 8-6-8Z"/>',
};

export function cardCrest(school:Card['hero'],edge:string,dark:string,light:string):string {
  return `<g data-crest="${school}" transform="translate(36 34)" style="--edge:${edge};--dark:${dark}" stroke="${light}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${crests[school]}</g>`;
}
