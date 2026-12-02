import { claimKey, claimRewardCharm, discardRunCharm, enterRoom, enterTower, forgeElevate, forgeFuse, forgeImprint, leaveRoom,
  resolveEvent, rest, retireTower, takeReward, upgrade, type RunState } from '../engine/run/runState';
import { purchase } from '../engine/run/shop';
import type { ForgeChoice } from './forgeView';
import { captureRoomAction,type RoomAction,type RoomReceipt } from './roomClosure';
import { captureLoot } from './lootReceipt';

/** Commit the room action and any automatic exit before saving or playing its feedback. */
export function roomAction(run:RunState,d:DOMStringMap,forge:ForgeChoice,riftReward:number|null,index:(id:string)=>number):
  {changed:boolean;receipt?:RoomReceipt}|undefined {
  function service(action:RoomAction,perform:()=>boolean) {
    const describe=captureRoomAction(run,action);
    if(!perform()) return {changed:false};
    const receipt=describe();
    return {changed:true,receipt};
  }
  function loot(kind:'event'|'reward'|'treasure',perform:()=>boolean,choice?:number) {
    const describe=captureLoot(run,kind,choice);
    return perform()?{changed:true,receipt:describe()}:{changed:false};
  }
  if('rest' in d) return service({kind:'rest'},()=>rest(run));
  if(d.key==='gold') return service({kind:'gold'},()=>claimKey(run,'gold'));
  if('upgrade' in d) {
    const i=index('upgrade');
    return service({kind:'upgrade',index:i},()=>upgrade(run,i));
  }
  if('forgeConfirm' in d) {
    const {base,catalyst,mode,sigil,refinement}=forge;
    if(mode==='fuse') return service({kind:mode,base,catalyst},()=>forgeFuse(run,base,catalyst,refinement));
    return service({kind:mode,index:base},()=>mode==='mythic'?forgeElevate(run,base):forgeImprint(run,base,sigil));
  }
  let changed:boolean;
  if('towerEnter' in d) changed=enterTower(run);
  else if('towerRetire' in d) changed=retireTower(run);
  else if(d.node) changed=enterRoom(run,d.node);
  else if(d.key==='red') changed=claimKey(run,'red');
  else if(d.key==='blue') return loot('treasure',()=>claimKey(run,'blue'));
  else if('claimCharm' in d) changed=claimRewardCharm(run);
  else if(d.charmDiscard!==undefined && run.phase!=='combat') changed=discardRunCharm(run,Number(d.charmDiscard));
  else if(d.ending==='rift' || d.ending==='standard') return loot('reward',()=>takeReward(run,riftReward,d.ending==='rift'));
  else if(d.reward!==undefined) return loot('reward',()=>takeReward(run,d.reward==='skip'?null:Number(d.reward)));
  else if(d.event!==undefined) return loot('event',()=>resolveEvent(run,Number(d.event)),Number(d.event));
  else if('leave' in d && run.phase==='treasure') return loot('treasure',()=>leaveRoom(run));
  else if('leave' in d) changed=leaveRoom(run);
  else if(d.buy) changed=purchase(run,d.buy,index(d.buy));
  else return;
  return {changed};
}
