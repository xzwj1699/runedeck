import { enemyCarvings } from './portraits/enemies';

const icons = {
  brand: '<path d="m12 1 9 10-9 12L3 11Z M7 11l5-6 5 6-5 7Z M12 5v13M3 11h18"/>',
  deck: '<path d="m3 7 9-4 9 4-9 4Zm0 5 9 4 9-4M3 17l9 4 9-4"/>',
  sword: '<path d="m5 19 2-2m0-3 3 3M8 15 18 4l3-1-1 4L10 17M4 20l1 1"/>',
  shield: '<path d="m12 3 8 3v6q0 5-8 9-8-4-8-9V6Z M12 7v9"/>',
  spark: '<path d="m13 2-9 12h7l-1 8 10-13h-7Z"/>',
  heart: '<path d="M12 20 4 12C-2 4 7 0 12 7c5-7 14-3 8 5Z"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
  map: '<path d="m2 5 7-2 7 3 6-2v15l-6 2-7-3-7 2Z M9 3v15m7-12v15"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  rune: '<path d="m12 2 8 10-8 10-8-10Z M12 2v20M4 12h16"/>',
  book: '<path d="M3 4q5-2 9 2 4-4 9-2v15q-5-2-9 2-4-4-9-2z M12 6v15"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
};
export function icon(key: keyof typeof icons): string {
  return '<svg viewBox="0 0 24 24" class="icon" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[key] + '</svg>';
}
const figures = {
  monolith: '<path fill="#635946" d="m4 53 5-19 9-2 6-17 11-10 13 6 7 17 11 6 3 18-9 7-16-5-12 6-13-9Z"/><path fill="#a09470" d="m18 32 11-14 2-9 12 5 4 10-10 13-4-8-9 12Z"/><path fill="#39433b" d="m27 22 18-4-4 12-10 3Z"/><path fill="#e7c784" d="m29 26 6-2-1 4-4 2Zm10-4 4-1-2 4-3 1Z"/><path fill="none" stroke="#b5ab85" stroke-width="2" d="m11 40 9 2-3 8m33-18 8 5-4 8m-21-8 6 5-5 10"/>',
  twin: '<path fill="#594741" d="m8 54 2-22 12-15 12 11 7-10 14-4 9 17-1 21-13 5-11-9-12 9Z"/><path fill="#c87e4b" d="m9 35 10-19-1-10 13 11 3 21-11 9Z"/><path fill="#dbc19c" d="m16 34 6-10 6 8-4 7Z"/><path fill="#819eaa" d="m39 28 12-14 9-7-1 13 7 16-12 11-12-3Z"/><path fill="#c6e1d9" d="m47 31 7-9 6 11-7 7Z"/><path stroke="#d2a575" fill="none" stroke-width="3" d="M23 46q16 9 30-2"/>',
  astral: '<path fill="#514a65" d="m7 55 16-17 6-19 12-8 11 14-3 12 17 18-20-4-10 10-8-10Z"/><path fill="#9e94b4" d="m21 39 7-18 11-9 6 12-8 6-3 12Z"/><path fill="#242738" d="m31 23 6-5 6 5-3 9-7-1Z"/><path fill="#d5ca88" d="m36 24 6-2-3 5Zm-18-9 3-7 3 7-3 5Zm33-7 3-6 2 6-2 6Zm10 15 3-5 2 6-2 4Z"/><path stroke="#d2ba83" fill="none" d="m18 15 19-6 16-1 10 16-14 14M23 37 15 21"/>',
  pillar: '<path fill="#514f47" d="m17 57 2-12 4-24-3-3 2-7 14-4 16 4 1 7-5 4 3 25 5 7-2 4Z"/><path fill="#a09274" d="m24 12 12-3 11 3-8 4-13-1Zm3 9 8 2-3 24-8 2Z"/><path fill="#c7ad7b" d="m39 25 4 7-4 8-4-7Z"/>',
  mirror: '<path fill="#7a716d" d="m12 54 16-7 12-1 18 8-20 5Z"/><path fill="#c9b78d" d="M34 5 50 27 35 51 20 28Z"/><path fill="#607f8d" d="M34 12 45 28 35 43 25 28Z"/><path fill="#adc8c2" d="m33 14 5 7-9 14-4-7Z"/>',
  chronoblade:'<path fill="#6a6589" opacity=".65" d="m3 51 12-15 6-11 14-11 13 8-1 13 12 10-20-3-13 11-6-5Z"/><path fill="#393347" d="m13 55 8-17 11-12 15 4 12 12 4 12-16-4-13 9-12-8Z"/><path fill="#9184a7" d="m22 39 9-11 10 6-9 6-8 13-7-4Zm15-4 9-2 12 13-14-4Z"/><path fill="#c4b79c" d="m29 18 6-10 10 4 3 9-6 11-10-4Z"/><path fill="#494052" d="m25 21 6-13 10-4 10 9-2 6-11-4-9 11Z"/><path fill="#8fe5d4" d="m33 21 11-2-5 4-6 1Z"/><path fill="#c5e8da" d="m6 11 20 25 1 6-6-4L6 14Zm43 28L65 9l1 5-10 24-10 9Z"/><path stroke="#d6b97d" stroke-width="2.5" d="m17 38 8-6m24 3 8 4m-24 1 7 10m-9-9 8-2m-6 12 8-2"/><path fill="#8ad1bd" d="m32 41 7-2-2 5 4 4-8 2 3-5Z"/>',
  elementalist:'<path fill="#434957" d="m13 56 9-18 9-7 12 1 10 10 8 13-17-1-9 7-9-7Z"/><path fill="#81a4ad" d="m21 40 10-12 9 3-9 11 5 12-17-3Z"/><path fill="#cdb38f" d="m29 19 6-9 10 8-2 12-7 5-8-8Z"/><path fill="#434751" d="m25 23 8-14 9-4 6 10-5 5-8-5-7 12Z"/><path stroke="#b6d0ce" stroke-width="2.4" d="m46 54 10-39"/><path fill="#a2d9d4" d="m53 14 5-9 5 8-6 7Z"/><path fill="#e9af81" d="m10 26 4-9 4 7-4 7Z"/><circle cx="48" cy="7" r="2" fill="#cece8a"/>',
  artificer:'<path fill="#715541" d="m12 53 6-15 12-9 14 2 13 9 6 16-18-2-9 7-11-7Z"/><path fill="#b0986b" d="m19 38 10-6 7 8-9 10-10-2Z"/><path fill="#b28462" d="m27 19 5-11 11 3 6 9-5 11-8 4-8-7Z"/><path fill="#494340" d="m24 21 3-10 11-5 10 8 2 7Z"/><path fill="none" stroke="#e0bd7e" stroke-width="3" d="M28 21h17m-16 1 3 5 5-5m1-1 2 5 5-5"/><path fill="#929791" d="m44 43 8-13 2-8 9-4-1 6-5 3 1 5-9 15Z"/><path fill="#c1a57c" d="m24 46 18-9 3 5-17 11Z"/>',
  turret:'<path fill="#60665c" d="m12 54 8-13h24l10 13-8 4-12-3-14 3Z"/><path fill="#9c9979" d="m25 41 1-13 15-5 7 14-9 8Z"/><path fill="#c3b794" d="m22 23 9-9 18 2 3 5 14-3 2 7-18 5-8 6-17-4Z"/><path fill="#576965" d="m30 21 11-3 5 5-4 6-11-1Z"/><circle cx="37" cy="24" r="3" fill="#b4d0a6"/>',
  beacon:'<path fill="#526564" d="m15 53 7-9h28l9 9-19 6Z"/><path fill="#8dada9" d="m27 45 3-15 13-1 3 16-10 5Z"/><path fill="#a7d7d4" d="m35 4 12 17-5 12-9 4-8-10Z"/><path fill="#72a3af" d="m35 4 1 22 11-5-5 12-9 4Z"/><path fill="none" stroke="#b1d4cf" d="m12 17 5 3m37-4 6-3m-11 28 5 4"/>',
  coil:'<path fill="#62685b" d="m14 52 7-8h28l9 9-21 6Z"/><path fill="#b79a63" d="m31 44 2-28h7l2 29-6 4Z"/><g fill="none" stroke="#dfb371" stroke-width="3"><ellipse cx="36" cy="38" rx="14" ry="4"/><ellipse cx="36" cy="30" rx="12" ry="4"/><ellipse cx="36" cy="22" rx="9" ry="3"/></g><path fill="#b9d5af" d="m37 4-7 11h6l-2 7 10-13h-6Z"/>',
  core:'<path fill="#5b5043" d="m16 53 5-11h30l6 12-21 3Z"/><path fill="#ac7654" d="m17 29 8-11 20-4 12 13-3 17-19 9-15-9Z"/><path fill="#d7a36b" d="m25 29 10-10 15 5-3 11-12 6Z"/><path fill="none" stroke="#5e6054" stroke-width="3" d="m20 27 12 18 19 2M33 18l13 20 7-8"/><path fill="#f3c887" d="m46 12 5-8-1 7 9-2-7 6Z"/>',
  shield:'<path fill="#576a61" d="m18 56 6-9 2-24 17-4 5 24 8 10-17 6Z"/><path fill="#b3b39a" d="m16 18 18-9 22 9-3 21-17 11-16-11Z"/><path fill="#638881" d="m22 22 13-7 14 6-2 14-12 9-10-9Z"/><path fill="#b5ccab" d="m35 18 3 9 7 3-8 3-3 8-2-9-6-4 7-2Z"/>',
  hero: '<path fill="#282f31" d="m14 56 6-19 12-11 17 2 9 16 5 13-18-2-8 6-8-7Z"/><path fill="#849388" d="m22 37 10-12 6 2-9 14 5 14-13-7Z"/><path fill="#d4b779" d="m33 15 4-9 8 5 3 11-5 8-10-3-3-8Z"/><path fill="#30383b" d="m30 18 6-8 1-5 7 7 5 9-12-4-1 9-4-3Z"/><path fill="#b3c7be" d="m45 37 15-28 2-2-2 11-12 22Z"/><path fill="#d7ad6b" d="m42 35 10 5-1 2-10-5Z"/><path fill="#405559" d="m29 36 10-6 8 8-12 8Z"/>',
  raider: '<path fill="#694337" d="m11 55 5-15 11-9 21-1 11 11 5 15-14-2-10 4-12-3Z"/><path fill="#b46c4d" d="m23 20-9-8 3 13 6 4 5 9 13 1 9-10 9-11-13 4-10-8Z"/><path fill="#63392f" d="m20 23 9 5 6-3 9 1 6-4-6 11-14 1Z"/><path fill="#ffc579" d="m26 26 7 1-1 3-5-1Zm12 2 7-3-1 4-5 1Z"/><path fill="#dcb481" d="m29 33 3 5 1-5Zm10 0-1 5 5-6Z"/><path fill="#b49370" d="m48 49 12-21 2 7-9 15Z"/>',
  brute: '<path fill="#56464a" d="m9 56 5-22 13-8 19-2 14 12 6 19-17-1-10 6-11-4Z"/><path fill="#99806c" d="m25 15-7-7 2 15 5 3 3 9 17-1 7-12 2-16-9 10-8-6Z"/><path fill="#594845" d="m23 23 16-6 12 4-9 8-1 7-10-3Z"/><path fill="#ffca7a" d="m28 23 10-1-1 3-8 1Z"/><path fill="#b8a386" d="m12 35 12-7 13 6-1 15-10 10-12-7Z"/><path fill="#685447" d="m16 37 9-5 8 4-1 11-7 7-8-6Z"/><path fill="#ceac7f" d="m23 37 3 1v12l-3-2Z"/>',
  archer: '<path fill="#665254" d="m12 56 7-16 11-12 13 1 11 14 7 13-15-2-11 6-9-5Z"/><path fill="#93777a" d="m23 27 7-15 10-6 8 13 3 11-12 8-11-3Z"/><path fill="#392f39" d="m27 27 8-9 10 3-3 10-7 2Z"/><path fill="#f6c390" d="m29 25 10-2-2 3-7 1Z"/><path fill="none" stroke="#d2ad83" stroke-width="2.5" d="M57 17q16 20-2 36l-8-17Z"/><path stroke="#b5a18b" stroke-width="2.5" d="m38 35 26-1"/><path fill="#d5c9b3" d="m64 31 4 3-5 3Z"/>',
};
const familiar=new Map<string,keyof typeof figures>([
  ['raider','raider'],['brute','brute'],['archer','archer'],['monolith-warden','monolith'],
  ['twin-crucible','twin'],['astral-grandmaster','astral'],['rock-pillar','pillar'],['sigil-mirror','mirror'],
  ['glimmer-turret','turret'],['turret','turret'],['frost-beacon','beacon'],['shock-coil','coil'],
  ['explosive-core','core'],['shield-pillar','shield'],
]);
const heroes=new Map<string,keyof typeof figures>([
  ['vanguard','hero'],['elementalist','elementalist'],['artificer','artificer'],['chronoblade','chronoblade'],
]);

export function tokenArt(id:string,hero:boolean):string {
  const shape=(hero?heroes:familiar).get(id);
  const carving=shape ? figures[shape] : hero ? undefined : enemyCarvings.get(id);
  const unknown='<path fill="#8a8592" d="m36 8 17 23-17 23-17-23Z"/><path fill="#43414c" d="m36 17 10 14-10 15-10-15Z"/>';
  return '<svg class="token" viewBox="0 0 72 64" aria-hidden="true" data-portrait="'+(carving?id:'unknown')+'"><ellipse cx="37" cy="55" rx="27" ry="5" fill="#100f13" opacity=".6"/>'+(carving??unknown)+'</svg>';
}
