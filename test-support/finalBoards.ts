import { applyBotAction,nextBotAction } from '../src/engine/ai/bot';
import { applyCombatInput,type CombatInput } from '../src/engine/combat/input';
import { endTurn } from '../src/engine/combat/resolver';
import { cloneCombat } from '../src/engine/combat/state';
import type { TurnFrame } from '../src/engine/combat/turnSequence';
import { createRun,enterRoom,type RunState } from '../src/engine/run/runState';
import { friendlyTargets } from '../src/ui/turnReport';

/** Stop before a real finisher or, on the Warden route, a volley which hits another enemy. */
export function closingPosition(rank:'battle'|'elite'|'boss'|'volley'):{run:RunState;input:CombatInput} {
  const run=createRun(0,'elementalist');
  let plays=0;
  for(let n=0;n<600;n++){
    const c=run.combat,action=nextBotAction(run,plays),room=run.map.find(node=>node.id===run.nodeId);
    if(c?.outcome==='active') {
      const test=cloneCombat(c);
      if(rank==='volley' && room?.type==='boss'){
        const frames:TurnFrame[]=[];
        endTurn(test,undefined,f=>frames.push(f));
        const actors=frames.filter(f=>f.actor);
        if(test.outcome==='active' && actors.length>=2 && friendlyTargets(actors[0]).length && actors[0].actor?.intent?.kind==='charge')
          return {run,input:{kind:'end'}};
      }else if(rank===room?.type && action.kind==='play'){
        const input={...action,cardId:c.hand[action.index].id};
        applyCombatInput(test,input);
        const killsBoss=test.log.slice(c.log.length).some(e=>e.kind==='death' && c.units.find(u=>u.id===e.unitId)?.boss);
        if(test.outcome==='victory' && (rank!=='boss' || killsBoss)) return {run,input};
      }
    }
    if(!applyBotAction(run,action)) break;
    if(action.kind==='play') plays++;else if(action.kind!=='step') plays=0;
  }
  throw new Error('No reachable '+rank+' checkpoint');
}

export function lastStand(){
  const run=createRun(1);
  enterRoom(run,run.map[0].id);
  const c=run.combat!;
  while(c.turn<30 && c.outcome==='active'){
    const next=cloneCombat(c);
    endTurn(next);
    if(next.outcome==='defeat') return {run,next};
    endTurn(c);
  }
  throw new Error('No lethal enemy intent on the opening route');
}
