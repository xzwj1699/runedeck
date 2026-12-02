// Each carving has its own outline. Broad planes and a small light accent survive at token size.
const materials = {
  limestone:['#746e59','#c3b59a','#e2ceb0','#fff0b9'],
  basalt:['#4d5554','#84938a','#b9b59a','#f6cf88'],
  brass:['#795946','#aa855f','#ddbc84','#fff0b1'],
  briar:['#625348','#a27a69','#c6ab81','#ffc396'],
  ember:['#714340','#ad6352','#dba17a','#ffd687'],
  copper:['#655648','#a4815e','#dfb286','#a5efe1'],
  rime:['#47616b','#789ead','#c2d9d7','#e6fcf4'],
  venom:['#505d4e','#839771','#b5c18d','#e1efad'],
  dusk:['#50465f','#837497','#b3a1c0','#f4d7a4'],
  starlight:['#4d5268','#76889c','#a6baca','#ffe0a1'],
} as const;

export function carving(material:keyof typeof materials,outline:string,planes:string,trim:string,light:string,etch?:string):string {
  const [body,facet,edge,glow]=materials[material];
  return `<g stroke-linecap="round" stroke-linejoin="round"><path fill="${body}" stroke="#26272b" stroke-width="1.6" d="${outline}"/><path fill="${facet}" d="${planes}"/><path fill="${edge}" d="${trim}"/><path fill="${glow}" d="${light}"/>${etch?'<path fill="none" stroke="#383a3b" stroke-width="1.6" d="'+etch+'"/>':''}</g>`;
}
