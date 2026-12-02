/** Use the smallest change that exposes the full arena; a board taller than the viewport aligns to its top. */
export function boardScrollDistance(top:number,bottom:number,visibleTop:number,visibleBottom:number):number {
  if(visibleBottom<=visibleTop || (top>=visibleTop && bottom<=visibleBottom)) return 0;
  const inset=8;
  if(bottom-top>visibleBottom-visibleTop-inset*2 || top<visibleTop) return top-visibleTop-inset;
  return bottom-visibleBottom+inset;
}

/** Resolve synchronously before measuring motion geometry or starting the 250/650ms presentation clocks. */
export function revealBattleBoard(root:HTMLElement):number {
  const arena=root.querySelector('.arena');
  if(!arena || document.hidden || root.querySelector('dialog[open]')) return 0;
  const rect=arena.getBoundingClientRect(), viewport=window.visualViewport;
  const top=viewport?.offsetTop??0, height=viewport?.height??window.innerHeight;
  const distance=boardScrollDistance(rect.top,rect.bottom,top,top+height);
  if(!distance) return 0;
  const before=window.scrollY;
  window.scrollBy({top:distance,behavior:'instant'});
  return window.scrollY-before;
}
