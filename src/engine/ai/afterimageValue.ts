import { samePos } from '../board';
import type { Card } from '../cards/types';
import { directEffect } from '../combat/afterimage';
import { previewCardPlay } from '../combat/preview';
import { validTargets } from '../combat/resolver';
import type { CombatState } from '../combat/state';

/** Only a strike already face up before the setup may justify spending Energy on a new mark. */
export function followupImageDamage(before:CombatState,after:CombatState,playedIndex:number):number {
  if(!after.afterimages?.length) return 0;
  const added=after.afterimages.filter(p=>!before.afterimages?.some(q=>samePos(p,q)));
  if(!added.length) return 0;
  const known=new Set<Card>(before.hand.filter((c,i)=>i!==playedIndex && c.effects.some(e=>directEffect(e.kind))));
  let best=0;
  for (const [i,card] of after.hand.entries()) {
    if(!known.has(card)) continue;
    for (const target of validTargets(after,i)) {
      const hits=previewCardPlay(after,i,target)?.events ?? [];
      let damage=0;
      for (const e of hits) if(e.kind==='afterimage' && e.detail==='strike' && e.from && added.some(p=>samePos(p,e.from!))) damage+=e.amount??0;
      best=Math.max(best,damage);
    }
  }
  return best;
}
