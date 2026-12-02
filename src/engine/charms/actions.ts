import { checkLaser,trackLaser } from '../combat/bosses/rules';
import { resolveAffixes } from '../combat/enemies/intents';
import { combatDifference,type ActionPreview } from '../combat/preview';
import { cloneCombat,getHero,refreshOutcome,type CombatState } from '../combat/state';
import { samePos } from '../grid';
import { processRelicEvents,triggerRelics } from '../relics/hooks';
import type { Pos } from '../types';
import { charmEffects } from './effects';
import { beltCapacity,isCharmId,type CharmId } from './catalog';

export function charmTargets(s:CombatState,slot:number):Pos[] {
  const id=s.belt?.[slot];
  if(s.outcome!=='active' || !Number.isInteger(slot) || slot<0 || slot>=beltCapacity(s.relics) || !isCharmId(id)) return [];
  return charmEffects[id].targets(s).map(p=>({...p}));
}

export function useCharm(s:CombatState,slot:number,pos:Pos):boolean {
  const id=s.belt?.[slot];
  if(!id || !charmTargets(s,slot).some(p=>samePos(p,pos))) return false;
  delete s.approachUndo;
  const laser=trackLaser(s),start=s.log.length;
  const multiplier=s.relics.includes('alchemical-amplifier')?1.5:1;
  s.belt!.splice(slot,1);
  s.log.push({kind:'charm',detail:id,unitId:getHero(s).id,to:{...pos},amount:slot});
  s.playerAction=true;
  charmEffects[id].resolve(s,pos,n=>Math.floor(n*multiplier));
  checkLaser(s,laser);
  resolveAffixes(s,start);
  processRelicEvents(s,start);
  triggerRelics(s,'onCharmUse');
  delete s.playerAction;
  refreshOutcome(s);
  return true;
}

export function discardCharm(s:CombatState,slot:number,id:CharmId):boolean {
  if(s.outcome!=='active' || !Number.isInteger(slot) || slot<0 || slot>=beltCapacity(s.relics) || !isCharmId(id) || s.belt?.[slot]!==id) return false;
  delete s.approachUndo;
  s.belt.splice(slot,1);
  s.log.push({kind:'discard-charm',detail:id,amount:slot});
  return true;
}

export function previewCharmUse(s:CombatState,slot:number,pos:Pos,afterPreview?:(state:CombatState)=>void):ActionPreview|undefined {
  const simulated=cloneCombat(s);
  if(!useCharm(simulated,slot,pos)) return;
  const result=combatDifference(s,simulated);
  afterPreview?.(simulated);
  return result;
}
