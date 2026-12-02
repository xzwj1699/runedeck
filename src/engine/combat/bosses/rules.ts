import type { CombatState } from '../state';
import type { BoardState, Pos, Unit } from '../../types';
import { astralCard, astralCut, astralEnd, astralPhase, astralStart, laserTiles } from './astral';
import { chronoStart } from './chrono';
import { sovereignEnd, sovereignPhase, sovereignStart } from './sovereign';
import { stoneStart } from './stone';
import { chainStart } from './chain';
import { loomEnd, loomStart } from './loom';
import { twinEnd, twinStart } from './twin';

interface BossHooks {
  start?: (state:CombatState,boss:Unit)=>void;
  end?: (state:CombatState,boss:Unit)=>void;
  phase?: (state:CombatState,boss:Unit)=>void;
  card?: (state:CombatState,boss:Unit)=>void;
}

const rules:Record<string,BossHooks|undefined> = {
  'monolith-warden': {start:(state,boss)=>{if(state.turn===1) stoneStart(state,boss);}},
  'chain-warden': {start:chainStart},
  'voltaic-loom': {start:loomStart,end:loomEnd},
  'chrono-maw': {start:chronoStart},
  'rift-sovereign': {start:sovereignStart,end:sovereignEnd,phase:sovereignPhase},
  'twin-crucible': {start:twinStart,end:twinEnd},
  'astral-grandmaster': {start:astralStart,end:astralEnd,phase:astralPhase,card:astralCard},
};

export const isBossPiece = (u:Unit) => u.templateId==='star-mirror' || u.templateId==='element-core';
export const beginBossTurn = (s:CombatState,b:Unit) => rules[b.templateId]?.start?.(s,b);
export const finishBossTurn = (s:CombatState,b:Unit) => rules[b.templateId]?.end?.(s,b);
export const enterBossPhase = (s:CombatState,b:Unit) => rules[b.templateId]?.phase?.(s,b);
export function afterBossCard(s:CombatState):void {
  for(const b of s.units) if(b.boss && b.hp>0) rules[b.templateId]?.card?.(s,b);
}
export function trackLaser(s:BoardState):{boss:Unit; tiles:Pos[]}|undefined {
  const boss=s.units.find(u=>u.templateId==='astral-grandmaster' && u.hp>0);
  if(boss) return {boss,tiles:laserTiles(s,boss)};
}
export function checkLaser(s:BoardState,track:ReturnType<typeof trackLaser>):void {
  if(track && track.boss.hp>0) astralCut(s,track.boss,track.tiles);
}
