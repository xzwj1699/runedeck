// The central die describes the action that earned each medal. The ribbon and metal indicate its state.
const dies:Record<string,string|undefined>={
  trailhead:'m9 22 4-6-1-5 4-3 3 4-1 6-5 4zm8 1 3-3m0-10 3 2',
  spoils:'M6 14l3-4h12l4 4v9H6zm0 2h19m-12-5v11m4-11v11m-3-7h4v4h-4z',
  wall:'M17 7h8v5h-8zm-1 7h9v5h-9zm2 7h7v4h-7zM5 13l5 1-2-4 6 6-6 6 2-5-6 1',
  impact:'m4 12 6 1-2-5m-3 13 6-2-1 5m16-12-5 2 2-5m2 12-5-2 1 5m-6-13 2 4 4 1-4 2-2 4-1-5-4-1 4-2z',
  shatter:'m13 6 4 2-2 7-7 4-2-5zm7 2 5 6-7 4 1-5zm-4 13 6-2 1 6-6 1z',
  spectrum:'m16 5 9 8-3 9-9 4-7-9zM16 5l2 11 7-3M18 16l-5 10 1-12-8 3m8-3 2-9',
  alloy:'m5 17 8-10 5 4-9 11zm7 3 8-10 6 4-8 10zm-6-7 1-4m14 12 4 1',
  'two-marks':'m5 16 7-10 6 10-6 8zm10 0 6-8 6 8-6 8z',
  overclock:'m16 5-8 12h6l-1 8 11-14h-7zm-8 6-2 4m15 7 3-4',
  workshop:'M5 21h7v4H5zm1-1v-7l4-2 3 4-2 3m4 4h10v3H15zm2-1v-8l5-2 3 3-1 4m-8-8V6l4-2 3 3',
  bastion:'M6 9l10-4 10 4-2 11-8 6-8-6zm5 3 5-2 5 2-1 6-4 3-4-3z',
  opening:'m5 21 5-10 4-4 6 2 3 7-6 5-8 2m1-8 5-1 3-4m-1 12 8 2',
  elite:'m5 12 4-6 3 4 8-1 5-4 1 8-4 5-2 6-8 1-4-6zm4 2 5 2m4-1 5-3m-8 10h4',
  purse:'m10 7 3 1 3-3 3 3 4-1-4 6q11 12-2 12T12 13zm1 6 9-1m-5 3 4 2-3 5-3-2z',
  kiln:'M6 23 8 12l4-2 1-5h6v5l4 2 3 11zm7-2q-4-3 1-8l1 3 3-4q5 6 1 9z',
  sanctum:'M4 12 16 5l12 7zm3 3h18m-16 0v8m6-8v8m6-8v8M5 25h22',
  victory:'m8 8 5 4 3-7 3 7 6-4-2 10H10zm3 14h11m-14 3h17',
  riftfall:'m6 11 8-6-4 10 7-2-4 13 12-15-8 2 5-8m-17 14 4-2m12 6 4-3',
  trinity:'m16 5 4 7-4 6-4-6zm-7 9 4 7-4 5-4-5zm14 0 4 7-4 5-4-5z',
  'daily-laurel':'M8 6q-8 14 10 20M5 13l4 2-1-4m-1 8 5 1-1-4m12-10q8 14-10 20m13-13-4 2 1-4m1 8-5 1 1-4m-5-6 2-3 2 3 3 1-2 2 1 3-4-2-3 2 1-3-2-2z',
  summit:'M3 24 12 9l3 5 4-9 11 19zm7-9 3 2 2-2m2-4 3 3 2-2',
};

export function achievementArt(id:string,unlocked:boolean):string {
  const mark=dies[id];
  if(!mark) return '';
  const metal=unlocked?'#e8c585':'#a3aba1',enamel=unlocked?'#3e6254':'#343d38';
  return `<svg class="achievement-art" data-achievement-art="${id}" viewBox="0 0 40 46" aria-hidden="true" focusable="false"><path d="m9 24 11 2-3 18-5-6-7 1zm12 1 9-1 5 15-7-1-5 6z" fill="${unlocked?'#924f41':'#515653'}" stroke="#242820"/><path d="m20 2 11 4 6 8v12l-7 8-10 3-11-4-6-9V13l7-8Z" fill="${enamel}" stroke="${metal}" stroke-width="2"/><path d="m20 5 9 3 5 7v10l-6 7-8 2-9-3-5-7v-9l6-7z" fill="none" stroke="${metal}" opacity=".52"/><path transform="translate(4 3)" d="${mark}" stroke="${metal}" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" fill="none"/></svg>`;
}
