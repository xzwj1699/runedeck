import { charmTargets, previewCharmUse } from '../charms/actions';
import { beltCapacity, type CharmId } from '../charms/catalog';
import { freeStep, freeStepTargets } from '../combat/freeStep';
import { cloneCombat, getHero, type CombatState } from '../combat/state';
import type { RoomType } from '../run/mapGen';
import type { BotAction } from './bot';
import { visibleActionValue, type CombatChoice } from './tactics';

const setups=new Set<CharmId>(['energy-stone','echo-stone','forge-stone','afterimage-stone','stride-stone','blink-stone','sunder-stone']);

export function chooseCharm(state:CombatState,rank:RoomType|undefined,ordinary:CombatChoice):BotAction<'charm'>|undefined {
  if(!state.belt?.length || ordinary.kind==='step' || ordinary.kind==='end' && ordinary.guarded) return;
  const hero=getHero(state),critical=hero.hp<hero.maxHp*.35;
  const reserve=critical?2:rank==='boss'?3:rank==='elite'?5:state.belt.length===beltCapacity(state.relics)?7:11;
  let best=reserve,selection:BotAction<'charm'>|undefined;
  // Protected turns and reactions come from the same combat forecast as cards.
  const prices=new Map<boolean,number>();
  const tried=new Set<CharmId>();
  for(const [slot,id] of state.belt.entries()){
    const setup=setups.has(id);
    if(tried.has(id) || ordinary.kind!=='end' && !setup && !(critical && id==='healing-dew')) continue;
    tried.add(id);
    const plan=setup || ordinary.kind==='play';
    if(!prices.has(plan)) prices.set(plan,visibleActionValue(state,plan));
    const baseline=prices.get(plan)!;
    for(const pos of charmTargets(state,slot)){
      let score=-Infinity;
      previewCharmUse(state,slot,pos,after=>{
        // Pile identities are hidden. Keep only cards already face up when valuing a follow-up.
        const draws=Math.max(0,after.hand.length-state.hand.length);
        after.hand=after.hand.slice(0,state.hand.length);
        score=visibleActionValue(after,plan)-baseline;
        if(draws && after.energy>0) score+=draws*Math.min(3,after.energy+1);
        if(id==='stride-stone' && !state.freeSteps) {
          for(const step of freeStepTargets(after)){
            const next=cloneCombat(after);
            if(freeStep(next,step)) score=Math.max(score,visibleActionValue(next,true)-baseline);
          }
        }
      });
      if(score>best+.05) {best=score;selection={kind:'charm',slot,charmId:id,pos};}
    }
  }
  return selection;
}
