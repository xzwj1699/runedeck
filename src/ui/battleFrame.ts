import { getHero,type CombatState } from '../engine/combat/state';
import { battleView } from './battleView';
import { syncRelicStrip } from './relicStrip';
import type { Lang } from './i18n';

/** Preserve the arena hosting active effects and the focused combat controls between enemy beats. */
export function paintBattleFrame(root:HTMLElement,state:CombatState,act:number,lang:Lang):void {
  const template=document.createElement('template');
  template.innerHTML=battleView(state,act,lang);
  // Keep the live token hidden until its moving copy arrives, even when the destination cell changes.
  for(const moving of root.querySelectorAll<HTMLElement>('.grid [data-unit].motion-in-transit')){
    const target=Array.from(template.content.querySelectorAll<HTMLElement>('.grid [data-unit]')).find(el=>el.dataset.unit===moving.dataset.unit);
    if(!target) continue;
    moving.replaceChildren(...target.childNodes);
    moving.dataset.hp=target.dataset.hp;
    if(target.dataset.polarity) moving.dataset.polarity=target.dataset.polarity;else delete moving.dataset.polarity;
    target.replaceWith(moving);
  }
  syncRelicStrip(root,state,lang);
  const runHp=root.querySelector('[data-run-hp]'),hero=getHero(state);
  if(runHp) runHp.textContent=hero.hp+' / '+hero.maxHp;
  for(const selector of ['.grid','.hero-panel','.intents','.turn','.hand-cards','.hand h2 small','.piles','.step-strip','.charm-belt','.turn-actions']) {
    const before=root.querySelector(selector),after=template.content.querySelector(selector);
    if(before && after) before.replaceChildren(...after.childNodes);
  }
  const hand=root.querySelector<HTMLElement>('.hand-cards');
  hand?.style.setProperty('--hand-count',String(Math.max(1,state.hand.length)));
  for(const [selector,anchor,position] of [['[data-battle-context]','[data-context-home]','afterend'],['.boss-forecast','.hero-panel + .intents','afterend']] as const){
    const before=root.querySelector(selector),after=template.content.querySelector(selector);
    if(before && after) before.replaceWith(after);
    else if(before) before.remove();
    else if(after) root.querySelector(anchor)?.insertAdjacentElement(position,after);
  }
  for(const node of root.querySelectorAll<HTMLElement>('.aim-readout,.approach-hint,.touch-aim-hint,.threat-readout,[data-card-keywords]')) {
    node.textContent='';
    if(!node.matches('.aim-readout')) node.hidden=true;
  }
}
