import type { RunState } from '../engine/run/runState';
import type { Lang } from './i18n';
import { roomClosureView,type RoomReceipt } from './roomClosure';

/** The room's operation is already committed. Only the visual return to the map can be delayed. */
export function createRoomReturn(root:HTMLElement,lang:()=>Lang,reduced:()=>boolean,redraw:()=>void) {
  let last:{run:RunState;node:string|null;act:number;phase:RunState['phase'];cycle:number|undefined;receipt:RoomReceipt}|undefined;
  let timer:number|undefined;
  const cancel=()=>{window.clearTimeout(timer);timer=undefined;};
  function banner(run?:RunState):string {
    return run && last?.run===run && last.node===run.nodeId && last.act===run.act && last.phase===run.phase && last.cycle===run.tower?.cycle
      ? roomClosureView(last.receipt,run,lang()) : '';
  }
  function present(run:RunState,receipt:RoomReceipt):boolean {
    last={run,node:run.nodeId,act:run.act,phase:run.phase,cycle:run.tower?.cycle,receipt};
    const room=root.querySelector<HTMLElement>('.room');
    if(run.phase!=='map' || (receipt.room!=='forge' && receipt.room!=='campfire') || reduced() || !room) return false;
    root.querySelector('[data-room-receipt]')?.remove();
    room.inert=true;
    room.insertAdjacentHTML('beforebegin',banner(run));
    timer=window.setTimeout(()=>{
      redraw();
      root.querySelector<HTMLElement>('[data-room-receipt] button')?.focus({preventScroll:true});
    },200);
    return true;
  }
  return {banner,present,cancel,clear(){cancel();last=undefined;}};
}
