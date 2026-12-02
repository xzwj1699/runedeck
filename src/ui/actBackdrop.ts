import './actBackdrop.css';

const repeat=(n:number,make:(index:number)=>string)=>Array.from({length:n},(_,i)=>make(i)).join('');
const stars=(n:number,width:number,height:number,salt:number)=>repeat(n,i=>{
  const x=(i*97+salt*13)%width,y=(i*i*11+salt*7)%height;
  return `<circle cx="${x}" cy="${y}" r="${i%5===0?1.3:.7}"/>`;
});
const pillar=(x:number,width:number,top:number)=>`<g transform="translate(${x} ${top})"><path fill="#363d35" d="M0 0h${width}v7l-4 4v60l6 5v8H-2v-8l6-5V11l-4-4Z"/><path fill="#606253" d="M3 3h${width-7}l-4 4H6Zm3 10h4v56l-4 4Z"/><path fill="none" stroke="#77735c" d="m13 23 3 7-3 7-3-7Z"/></g>`;
const gallery=`<path fill="#343e36" d="M0 66 73 44l39 9 68-26 64 22 70-14 64 20 88-22 76 14 56-21 122 40v46H0Z"/>
  <g fill="#495349">${repeat(10,i=>`<path d="M${80+i*60} 87V38q12-25 30 0v49h-6V42q-9-17-18 0v45Z"/>`)}</g>
  <path fill="#f0dba4" opacity=".13" d="M220 0h55L187 106h-94Zm70 0h16l-85 106h-35Z"/>
  <g>${pillar(30,35,15)}${pillar(143,23,36)}${pillar(536,29,22)}${pillar(665,38,8)}</g>
  <path fill="#272e28" d="m0 87 58-8 37 10 59-7 51 11 91-10 48 7 54-9 59 11 43-6 86 11 77-12 67 7v28H0Z"/>
  <g fill="#d3bd91" data-scene-motion="dust">${stars(27,706,85,2)}</g>
  <g stroke="#938a70" fill="none"><path d="m0 100 75-9 41 6 63-7m290 10 29-7 48 6m29-2 54-9 91 8"/></g>`;
const crucible=`<path fill="#3c3740" d="M0 77 90 32l51 18 88-20 63 29 61-9 35 9 66-23 55 22 61-31 150 47v41H0Z"/>
  <g fill="#503e36" stroke="#86624b"><path d="M55 77V44h11v33m16-3V23h13v51m10 0V37h10v39m430-5V30h16v43m20-3V14h14v58"/><path d="M30 77h137v18H30zm460-7h125v16H490z"/></g>
  <path fill="#775147" d="m180 80 32-6 53 7 20-3 72 4 66-12 76 7-13 24H138Z"/>
  <path fill="#c17649" d="m0 95 89-8 59 9 63-11 83 3 30-6 57 5-48 5-61-1-50 15-79-6L48 113H0Z"/>
  <g data-scene-motion="magma" fill="none" stroke="#efb16d" stroke-width="2"><path d="m47 98 42-6 51 7 70-9 63 1m94-5 43-6 41 2"/></g>
  <path fill="#332e2a" d="m306 80 10-45 17-8 6-20h19l8 19 18 9 13 48-32-5-12 4-23-5Z"/><path fill="#8e5c41" d="m325 40 14-8h20l13 8-8 7h-32Z"/>
  <path fill="#f0a456" d="M338 68V52q12-16 23 0v16Z"/><path fill="none" stroke="#593c2c" stroke-width="3" d="M342 48v22m8-26v26m8-23v23"/>
  <g fill="#f9c37b" data-scene-motion="embers">${repeat(15,i=>`<path transform="translate(${125+(i*47)%400} ${14+(i*19)%59})" d="m0-2 1.2 2-1.2 2-1-2Z"/>`)}</g>
  <path fill="#292a28" d="m0 103 45-9 38 7 46 1 31 8 69-8 26 6 44-8 82 6 46-6 70 5 72-11 86 5 65-5v26H0Z"/>`;
const sanctuary=`<g fill="#c9d7d3">${stars(54,720,81,3)}</g>
  <path fill="#3a4552" d="m0 76 73-23 60 8 68-30 52 18 84-29 60 16 69-10 36 19 80-15 49 17 89 13v47H0Z"/>
  <g fill="#303940" stroke="#707b79"><path d="M45 86V54l12-22 12 22v35m-23-35h22m412 30V46l14-24 14 24v46m-26-44h24m109 32V58l10-17 10 17v26"/><path d="M105 89V69q28-40 56 0v20h-7V70q-21-28-41 0v19Z"/></g>
  <g transform="translate(351 50)" fill="none"><circle r="33" stroke="#d4c294"/><ellipse rx="49" ry="17" transform="rotate(-21)" stroke="#aeaaa6"/>
  <g data-scene-motion="orrery" stroke="#b7cdcd"><ellipse rx="13" ry="32" transform="rotate(-22)"/><path d="m0-34 28 51h-56Z" opacity=".6"/><circle cx="0" cy="-33" r="3" fill="#e0cda3"/></g><circle r="8" fill="#a3bebe" stroke="#e9d5a8"/></g>
  <path fill="#464852" d="M343 87h15l4 12h-24Z"/><path fill="#242b33" d="m0 95 142-9 38 5 79-9 50 8 83-3 69 6 72-7 67 7 120-8v29H0Z"/>
  <g data-scene-motion="constellation" stroke="#c5b692" fill="#f6ddae"><path fill="none" stroke-width=".7" d="m100 20 29 8 21-17 34 8m375 6 28-14 22 15 22-8"/><circle cx="100" cy="20" r="1.5"/><circle cx="150" cy="11" r="2"/><circle cx="587" cy="11" r="2"/></g>`;
const origin=`<g fill="#cfb2de">${stars(40,720,86,9)}</g>
  <path fill="#45374c" d="m0 44 89-19 77 8 47-15 78 3-82 24-98 13L0 88Zm720-7-98-17-91 9-72-16-61 5 94 23 77 12 74 7 77 23Z"/>
  <g fill="#4b475c" stroke="#82718b"><path d="m96 60 55-11 25 14-56 9Zm105-28 37-9 22 5-34 13Zm274 13 45-13 26 9-44 15Zm111 20 46-14 31 11-53 11Z"/><path d="m120 72 4 15 52-24m326-7 4 11 40-26" fill="#34303f"/></g>
  <path fill="#725382" opacity=".65" d="m382 2-26 37 14 7-17 17 3 12-31 31 11-29-6-9 16-22-8-9Z"/>
  <g data-scene-motion="fracture"><path fill="#d3a9d6" d="m381 1-29 39 12 6-18 18 5 8-27 34 17-36-5-6 18-20-12-4Z"/><path fill="none" stroke="#f5dfef" d="m375 10-29 30 13 4-19 21 5 6-12 22"/><path fill="none" stroke="#a98ebc" d="m351 35-13-2-16 10m30 10 16 6 19-9"/></g>
  <g data-scene-motion="shards" fill="#9d8bae" stroke="#c7b2c9" stroke-width=".75"><path d="m278 35 8-13 6 7-4 10Zm105 29 9-13 7 11-8 8Zm-83-46 9-9 5 4-5 10Zm120 20 5-9 7 4-5 10Z"/></g>
  <path fill="#292532" d="m0 92 91-18 67 8 77-15 72 17-42 10 63 12 45-18 45 4 74-20 68 9 49-8 111 9v35H0Z"/>`;
const scenes=[
  {id:'gallery',sky:'#526050',art:gallery},{id:'crucible',sky:'#67463c',art:crucible},
  {id:'sanctum',sky:'#2c374b',art:sanctuary},{id:'rift',sky:'#302638',art:origin},
] as const;

/** Flat, data-free scenery also serves replay boards. Only small groups move under CSS motion preferences. */
export function actBackdrop(act:number):string {
  const scene=scenes[act-1]??scenes[0],n=scenes.indexOf(scene)+1;
  return `<svg class="act-backdrop" data-act-backdrop="${n}" data-scene="${scene.id}" viewBox="0 0 720 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><rect width="720" height="110" fill="${scene.sky}"/>${scene.art}</svg>`;
}
