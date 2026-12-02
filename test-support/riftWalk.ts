import { applyBotAction, nextBotAction, type BotAction } from '../src/engine/ai/bot';
import { availableNodes, canClaimKey, canEnterRift, claimKey, createRun, takeReward,
  type RiftKey, type RunState } from '../src/engine/run/runState';

type JourneyAction = BotAction | {kind:'key'; key:RiftKey} | {kind:'open-rift'; index:number|null};

/** A reproducible player route. Visitors can capture a save immediately before any real action. */
export function walkRift(seed:number, visit?:(run:RunState, action:JourneyAction)=>void):RunState {
  const run = createRun(seed,'elementalist');
  let plays = 0;
  for (let i=0;i<2000;i++) {
    if (run.phase==='victory' || run.phase==='defeat') return run;
    let action:JourneyAction = nextBotAction(run,plays);
    const key = (['red','blue','gold'] as const).find(k=>canClaimKey(run,k));
    if (key) action = {kind:'key',key};
    else if (action.kind==='reward' && canEnterRift(run)) action = {kind:'open-rift',index:action.index};
    else if (action.kind==='enter') {
      const rooms = availableNodes(run);
      const room = rooms.find(n=> (n.type==='elite' && !run.keys?.includes('red')) ||
        (n.type==='treasure' && !run.keys?.includes('blue')) || (n.type==='campfire' && !run.keys?.includes('gold')));
      if (room) action = {kind:'enter',id:room.id};
    }
    visit?.(run,action);
    const success = action.kind==='key' ? claimKey(run,action.key) :
      action.kind==='open-rift' ? takeReward(run,action.index,true) : applyBotAction(run,action);
    if (!success) throw new Error(`Rejected ${action.kind} on seed ${seed}, Act ${run.act}`);
    if (action.kind==='play') plays++;
    else if (action.kind!=='step') plays=0;
  }
  throw new Error('Rift expedition exceeded its action budget');
}
