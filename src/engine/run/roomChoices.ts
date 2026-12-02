import { canFuse,canImprint } from '../cards/fusion';
import { sigilIds } from '../cards/sigils';
import { canUpgrade } from '../cards/upgrade';
import { campHealing,canClaimKey,canForgeElevate,leaveRoom,type RunState } from './runState';

export type RoomActionKind='rest'|'upgrade'|'gold'|'fuse'|'imprint'|'mythic';

/** Actions the current deck and the room's remaining allowances can actually execute. */
export function remainingRoomActions(run:RunState):RoomActionKind[] {
  const camp=run.phase==='campfire';
  if(!camp && (run.phase!=='forge' || !run.forgeUsed)) return [];
  const choices:RoomActionKind[]=[];
  if(camp){
    if(campHealing(run)) choices.push('rest');
    if(run.deck.some(canUpgrade)) choices.push('upgrade');
    if(canClaimKey(run,'gold')) choices.push('gold');
  }
  if((camp || !run.forgeUsed?.fusion) && run.deck.some((base,i)=>run.deck.some((c,j)=>j!==i && canFuse(base,c)))) choices.push('fuse');
  if(!camp && !run.forgeUsed?.imprint && run.deck.some(c=>sigilIds.some(s=>canImprint(c,s)))) choices.push('imprint');
  if(!camp && run.deck.some((_,i)=>canForgeElevate(run,i))) choices.push('mythic');
  return choices;
}

/** Older saves can still be inside a forge after using its last service. */
export function exitSpentForge(run:RunState):boolean {
  return run.phase==='forge' && remainingRoomActions(run).length===0 && leaveRoom(run);
}
