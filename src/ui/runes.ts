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
  hero: '<path fill="#282f31" d="m14 56 6-19 12-11 17 2 9 16 5 13-18-2-8 6-8-7Z"/><path fill="#849388" d="m22 37 10-12 6 2-9 14 5 14-13-7Z"/><path fill="#d4b779" d="m33 15 4-9 8 5 3 11-5 8-10-3-3-8Z"/><path fill="#30383b" d="m30 18 6-8 1-5 7 7 5 9-12-4-1 9-4-3Z"/><path fill="#b3c7be" d="m45 37 15-28 2-2-2 11-12 22Z"/><path fill="#d7ad6b" d="m42 35 10 5-1 2-10-5Z"/><path fill="#405559" d="m29 36 10-6 8 8-12 8Z"/>',
  raider: '<path fill="#694337" d="m11 55 5-15 11-9 21-1 11 11 5 15-14-2-10 4-12-3Z"/><path fill="#b46c4d" d="m23 20-9-8 3 13 6 4 5 9 13 1 9-10 9-11-13 4-10-8Z"/><path fill="#63392f" d="m20 23 9 5 6-3 9 1 6-4-6 11-14 1Z"/><path fill="#ffc579" d="m26 26 7 1-1 3-5-1Zm12 2 7-3-1 4-5 1Z"/><path fill="#dcb481" d="m29 33 3 5 1-5Zm10 0-1 5 5-6Z"/><path fill="#b49370" d="m48 49 12-21 2 7-9 15Z"/>',
  brute: '<path fill="#56464a" d="m9 56 5-22 13-8 19-2 14 12 6 19-17-1-10 6-11-4Z"/><path fill="#99806c" d="m25 15-7-7 2 15 5 3 3 9 17-1 7-12 2-16-9 10-8-6Z"/><path fill="#594845" d="m23 23 16-6 12 4-9 8-1 7-10-3Z"/><path fill="#ffca7a" d="m28 23 10-1-1 3-8 1Z"/><path fill="#b8a386" d="m12 35 12-7 13 6-1 15-10 10-12-7Z"/><path fill="#685447" d="m16 37 9-5 8 4-1 11-7 7-8-6Z"/><path fill="#ceac7f" d="m23 37 3 1v12l-3-2Z"/>',
  archer: '<path fill="#665254" d="m12 56 7-16 11-12 13 1 11 14 7 13-15-2-11 6-9-5Z"/><path fill="#93777a" d="m23 27 7-15 10-6 8 13 3 11-12 8-11-3Z"/><path fill="#392f39" d="m27 27 8-9 10 3-3 10-7 2Z"/><path fill="#f6c390" d="m29 25 10-2-2 3-7 1Z"/><path fill="none" stroke="#d2ad83" stroke-width="2.5" d="M57 17q16 20-2 36l-8-17Z"/><path stroke="#b5a18b" stroke-width="2.5" d="m38 35 26-1"/><path fill="#d5c9b3" d="m64 31 4 3-5 3Z"/>',
};
export function tokenArt(id: string, hero: boolean): string {
  const shape = hero ? 'hero' : /brute|guard|shield/i.test(id) ? 'brute' : /archer|bow|snip/i.test(id) ? 'archer' : 'raider';
  return '<svg class="token" viewBox="0 0 72 64" aria-hidden="true"><ellipse cx="37" cy="55" rx="27" ry="5" fill="#100f13" opacity=".6"/>' + figures[shape] + '</svg>';
}
export function glyph(key: string, attack: boolean): string {
  let seed = 0;
  for (const c of key) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const ornament = Array.from({length: 8}, (_, i) => '<path transform="rotate(' + (i*45 + seed%15) + ' 50 32)" d="m50 4 2 4-2 3-2-3Z"/>').join('');
  return '<svg class="glyph" viewBox="0 0 100 64" aria-hidden="true"><g fill="none" stroke="currentColor" opacity=".24"><circle cx="50" cy="32" r="24"/><circle cx="50" cy="32" r="20" stroke-dasharray="2 4"/><path d="M0 32h22m56 0h22"/></g><g fill="currentColor" opacity=".48">' + ornament + '</g><g transform="translate(32 14) scale(1.5)" fill="none" stroke="currentColor" stroke-width="1.1">' + icons[attack ? 'sword' : seed%2 ? 'shield' : 'rune'] + '</g></svg>';
}
