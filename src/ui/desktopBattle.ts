function moveTo(node:Element|null,anchor:Element|null,append=false):void {
  if(!node || !anchor || (append?node.parentElement===anchor:anchor.nextElementSibling===node)) return;
  const focused=document.activeElement;
  const keepFocus=focused instanceof HTMLElement && node.contains(focused);
  if(append) anchor.append(node);else anchor.after(node);
  if(keepFocus) focused.focus({preventScroll:true});
}

/** The actual interactive nodes move between docks so pinned rules, disclosure state and focus survive resizing. */
export function dockBattlePanels(root:HTMLElement,desktop:boolean):void {
  const table=root.querySelector<HTMLElement>('[data-battle-table]');
  if(!table) return;
  for(const [content,home,dock] of [
    ['[data-battle-context]','[data-context-home]','[data-context-dock]'],
    ['[data-card-keywords]','[data-keywords-home]','[data-keywords-dock]'],
  ] as const) {
    moveTo(table.querySelector(content),table.querySelector(desktop?dock:home));
  }
  moveTo(table.querySelector('[data-enemy-summary]'),table.querySelector(desktop?'[data-battle-sidebar]':'.arena'),desktop);
}
