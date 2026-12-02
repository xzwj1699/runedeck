import type { Intent, Pos, Text, Unit } from '../types';
import { intentTiles } from './enemies/intentGeometry';
import { cloneCombat, type CombatState } from './state';

export interface TurnActor {
  id:string;
  name:Text;
  from:Pos;
  intent?:Intent;
  targets:Pos[];
}
export interface TurnFrame {
  stage:'closing'|'enemy'|'opening';
  /** The settled state at this exact boundary, including the log only up to this beat. */
  state:CombatState;
  start:number;
  actor?:TurnActor;
}
export type TurnObserver=(frame:TurnFrame)=>void;

export function turnActor(state:CombatState,enemy:Unit,heroAlive:boolean):TurnActor {
  const acting=heroAlive && enemy.hp>0 && enemy.interruptedTurn!==state.turn && enemy.intent;
  return {id:enemy.id,name:enemy.name,from:{...enemy.pos},
    ...(acting && {intent:{...acting}}),targets:acting?intentTiles(state,enemy).map(p=>({...p})):[]};
}

/** Only an explicit observer requests snapshots. Ordinary resolutions, AI and previews skip all recording. */
export function emitTurnFrame(observer:TurnObserver,stage:TurnFrame['stage'],state:CombatState,start:number,actor?:TurnActor):void {
  observer({stage,state:cloneCombat(state),start,actor});
}
