import { previewCardPlay } from '../combat/preview';
import { freeStep, freeStepTargets } from '../combat/freeStep';
import { endTurn, validTargets } from '../combat/resolver';
import { cloneCombat, getHero, type CombatState } from '../combat/state';
import { tileAt } from '../elements';
import type { Pos } from '../types';

export const MAX_PLAYS_PER_TURN = 16;
export type CombatChoice = {kind:'end'; guarded:boolean} | {kind:'play'; index:number; pos:Pos} | {kind:'step';pos:Pos};

/** When the old deck policy would pass, close the distance or open a shot on a real enemy. */
function approach(state: CombatState): Pos | undefined {
  const enemies = state.units.filter(u => u.kind === 'enemy' && u.hp > 0);
  if (!enemies.length) return;
  const score = (board: CombatState) => {
    const hero = getHero(board);
    const distance = Math.min(...enemies.map(u=>Math.abs(hero.pos.x-u.pos.x)+Math.abs(hero.pos.y-u.pos.y)));
    const attacks = board.hand.filter((card, i)=>card.type==='attack' && validTargets(board,i).length).length;
    const travelPriority = state.turn > 8 && hero.hp > 15 ? 13 : 1;
    return attacks*3 - distance*travelPriority + hero.hp*2 - (hero.status?.burn??0) - (hero.status?.poison??0);
  };
  let high = score(state), best:Pos|undefined;
  for (const pos of freeStepTargets(state)) {
    const next = cloneCombat(state);
    freeStep(next,pos);
    const value = score(next);
    if (next.outcome!=='defeat' && value>high) {high=value;best=pos;}
  }
  return best;
}

/** Evaluate only public board information. Future draw identities never enter this score. */
function positionValue(state: CombatState): number {
  const hero = getHero(state);
  if (state.outcome === 'defeat') return -10000;
  const foes = state.units.filter(u=>u.kind==='enemy' && u.hp>0);
  let score = hero.hp * (hero.hp < 12 ? 3.5 : 2.6);
  // Keep the low-health weighting continuous across the threshold.
  if (hero.hp>=12) score+=10.8;
  if (state.outcome==='victory') return score + 2500;
  score += tileAt(state,hero.pos)==='RUNE_AMP' ? 3 : 0;
  score -= (hero.status?.poison ?? 0) * 2 + (hero.status?.burn ?? 0) * 1.3;
  for (const foe of foes) {
    const weight = foe.templateId==='rock-pillar' ? .08 : foe.templateId==='sigil-mirror' ? .35 : 1;
    score -= weight * (foe.hp + foe.block*.28 + 4);
    score += weight * ((foe.status?.poison ?? 0)*1.4 + (foe.status?.burn ?? 0) + (foe.status?.vulnerable ?? 0)*1.6);
  }
  for(const unit of state.units){
    if(unit.hp<=0 || unit.kind!=='construct') continue;
    const aligned = foes.some(foe=>foe.pos.y===unit.pos.y);
    const near = foes.some(foe=>Math.abs(foe.pos.x-unit.pos.x)+Math.abs(foe.pos.y-unit.pos.y)===1);
    const cannon = unit.templateId.endsWith('turret');
    score += 1 + (unit.charge??0)*1.8 + (cannon && aligned ? 4 : near ? 2.5 : 0);
  }
  return score;
}

function passValue(state: CombatState): number {
  if (state.outcome==='active') endTurn(state);
  return positionValue(state);
}

export function chooseCombatAction(state: CombatState, playsThisTurn=0): CombatChoice {
  if (playsThisTurn >= MAX_PLAYS_PER_TURN) return {kind:'end',guarded:true};
  const baseline = passValue(cloneCombat(state));
  const immediate = positionValue(state);
  let best: CombatChoice = {kind:'end',guarded:false};
  let bestScore = 0.04;
  const recent = new Map<string,number>();
  for(let i=state.log.length-1;i>=0 && state.log[i].kind!=='turn';i--){
    const e=state.log[i];
    if(e.kind==='play' && e.detail) recent.set(e.detail,(recent.get(e.detail)??0)+1);
  }
  for (const [index,card] of state.hand.entries()) {
    // Equivalent physical copies offer the same action at the same target.
    if (state.hand.slice(0,index).some(other=>other===card)) continue;
    for (const pos of validTargets(state,index)) {
      let tactical = 0;
      const preview = previewCardPlay(state,index,pos,simulated=>{
        const now = positionValue(simulated);
        tactical = (now-immediate)*.25 + passValue(simulated)-baseline;
      });
      if (!preview) continue;
      const drawn = preview.events.reduce((sum,e)=>sum+(e.kind==='draw' ? e.amount??0 : 0),0);
      const available = state.energy+preview.energyDelta;
      const options = Math.max(0,drawn-(recent.get(card.id)??0)) * (available>0 ? 1.45 : .12);
      const blockSetup = preview.blockDelta>0 && state.hand.some(c=>c.effects.some(s=>s.kind==='BLOCK_SLAM')) && available>0 ?
        Math.min(preview.blockDelta,15)*.5 : 0;
      const score = tactical + options + preview.energyDelta*.65 + blockSetup + preview.goldDelta*.06;
      if (score>bestScore) { bestScore=score; best={kind:'play',index,pos}; }
    }
  }
  if (best.kind === 'end') {
    const pos=approach(state);
    if(pos) return {kind:'step',pos};
  }
  return best;
}
