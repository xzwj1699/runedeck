import { applyBotAction, nextBotAction, type BotAction } from '../src/engine/ai/bot';
import { createRun, type RunState } from '../src/engine/run/runState';

type JourneyAction = BotAction | {kind:'open-rift'; index:number|null};

/** A reproducible player route. Visitors can capture a save immediately before any real action. */
export function walkRift(seed:number, visit?:(run:RunState, action:JourneyAction)=>void):RunState {
  const run = createRun(seed,'elementalist');
  let plays = 0;
  for (let i=0;i<2000;i++) {
    if (run.phase==='victory' || run.phase==='defeat') return run;
    const action=nextBotAction(run,plays,'plan','rift');
    visit?.(run,action.kind==='reward' && action.openRift ? {kind:'open-rift',index:action.index} : action);
    const success=applyBotAction(run,action);
    if (!success) throw new Error(`Rejected ${action.kind} on seed ${seed}, Act ${run.act}`);
    if (action.kind==='play') plays++;
    else if (action.kind!=='step') plays=0;
  }
  throw new Error('Rift expedition exceeded its action budget');
}
