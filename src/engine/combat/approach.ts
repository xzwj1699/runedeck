import type { Pos } from '../types';
import { samePos } from '../board';
import { freeStep,stepsToReach } from './freeStep';
import { clonePosition,type CombatPosition,type CombatState } from './state';
import { snapshotPosition } from './turnReset';

export interface ApproachCheckpoint {
  index:number;
  cardId:string;
  position:CombatPosition;
  logLength:number;
  endLogLength:number;
}

export function approachWithCard(state:CombatState,index:number,cardId:string,pos:Pos):boolean {
  if(state.hand[index]?.id!==cardId || !stepsToReach(state,index).some(route=>samePos(route.step,pos))) return false;
  const position=snapshotPosition(state),logLength=state.log.length;
  if(!freeStep(state,pos)) return false;
  state.approachUndo={index,cardId,position,logLength,endLogLength:state.log.length};
  return true;
}

export function undoApproach(state:CombatState):boolean {
  const frame=state.approachUndo;
  if(!frame || state.outcome!=='active' || frame.position.turn!==state.turn || state.log.length!==frame.endLogLength ||
    state.hand[frame.index]?.id!==frame.cardId || frame.position.hand[frame.index]?.id!==frame.cardId) return false;
  for(const key of Object.keys(state)){
    if(key!=='log' && key!=='turnStart' && key!=='turnResetUsed' && !Object.hasOwn(frame.position,key)) Reflect.deleteProperty(state,key);
  }
  Object.assign(state,clonePosition(frame.position));
  state.log.length=frame.logLength;
  return true;
}
