import { STAR_REPLY_BLOCK, STAR_REPLY_INTERVAL } from '../combat/bosses/astral';
import { previewCardPlay } from '../combat/preview';
import { freeStep, freeStepTargets } from '../combat/freeStep';
import { forecastEndTurn, validTargets } from '../combat/resolver';
import { cloneCombat, getHero, type CombatState } from '../combat/state';
import { neighbors, tileAt } from '../elements';
import { unitAt } from '../board';
import type { Pos } from '../types';
import { positioning } from './positioning';
import { bossPositionValue } from './bossTactics';
import { followupImageDamage } from './afterimageValue';

export const MAX_PLAYS_PER_TURN = 16;
export type CombatChoice = {kind:'end'; guarded:boolean} | {kind:'play'; index:number; pos:Pos} | {kind:'step';pos:Pos};
type Scored = { action: CombatChoice; score: number };

function positionValue(state: CombatState): number {
  const hero = getHero(state);
  if (state.outcome === 'defeat') return -10000;
  const foes = state.units.filter(u=>u.kind==='enemy' && u.hp>0);
  let score = hero.hp * (hero.hp < 12 ? 3.5 : 2.6);
  if (hero.hp>=12) score+=10.8;
  if (state.outcome==='victory') return score + 2500;
  score += tileAt(state,hero.pos)==='RUNE_AMP' ? 3 : 0;
  score += state.landingStrike ? state.landingStrike * .6 : 0;
  score -= (hero.status?.poison ?? 0) * 2 + (hero.status?.burn ?? 0) * 1.3;
  for (const foe of foes) {
    const weight = foe.ownerId && !foe.intent ? .08 : foe.ownerId ? .35 : 1;
    score -= weight * (foe.hp + foe.block*.28 + 4);
    score += weight * ((foe.status?.poison ?? 0)*1.4 + (foe.status?.burn ?? 0) + (foe.status?.vulnerable ?? 0)*1.6);
    if (foe.boss) score+=bossPositionValue(state,foe);
  }
  const machines=state.units.filter(u=>u.kind==='construct' && u.hp>0);
  for (const unit of machines) {
    const aligned = foes.some(foe=>foe.pos.y===unit.pos.y);
    const adjacent = foes.some(foe=>Math.abs(foe.pos.x-unit.pos.x)+Math.abs(foe.pos.y-unit.pos.y)===1);
    // Pulses and interception on the announced turn are already simulated. Only credit a useful
    // future firing position; charge on an isolated turret cannot damage the current encounter.
    const turret=unit.templateId.endsWith('turret');
    const active=turret ? aligned : unit.templateId!=='shield-pillar' && adjacent;
    if (active) score+=2.5+Math.min(unit.charge??0,4)*.7;
  }
  if (machines.length) {
    // Keep room for the hero to reach a firing lane. An idle device in the last exit costs
    // more than one in an unused pocket, especially on a board that is already crowded.
    const exits=neighbors(hero.pos).filter(p=>!unitAt(state,p) && tileAt(state,p)!=='CHASM').length;
    score-=Math.max(0,machines.length-3)*1.5 + (exits===0?4:exits===1?1.2:0);
  }
  return score;
}

function passValue(state: CombatState, knownHand: number): number {
  if (state.outcome==='active') {
    // A forecast may draw a face-down curse. Its identity cannot inform this decision.
    for (let i=knownHand; i<state.hand.length; i++) {
      const card=state.hand[i];
      if (card.endTurnPenalty) state.hand[i]={...card,endTurnPenalty:undefined};
    }
    forecastEndTurn(state);
  }
  return positionValue(state);
}

function evaluate(state: CombatState, knownHand: number): number {
  return .25 * positionValue(state) + passValue(state,knownHand);
}

function bestPlay(state: CombatState, recent: Map<string, number>, canRetreat=false): Scored {
  const pass=evaluate(cloneCombat(state),state.hand.length);
  let best: Scored={action:{kind:'end',guarded:false},score:pass};
  const tried=new Set<string>();
  const initialBlock=getHero(state).block;
  // Every fifth card grants the Grandmaster 6 Block. Budget the fractional response
  // across the other four cards too, so playing a marginal cantrip is not free.
  const starReply=state.units.some(unit=>unit.templateId==='astral-grandmaster' && unit.hp>0);
  const slams=new Set(state.hand.filter(card=>card.effects.some(effect=>effect.kind==='BLOCK_SLAM')));
  for (const [index,card] of state.hand.entries()) {
    const identity=[card.id,card.upgraded,card.cost,card.mythic,card.sigils.join('/'),card.recycledTurn,card.shardDue].join('|');
    if (tried.has(identity)) continue;
    tried.add(identity);
    for (const pos of validTargets(state,index)) {
      let tactical=0,followup=0,setup=0;
      const forecast=previewCardPlay(state,index,pos,simulated=>{
        followup=followupImageDamage(state,simulated,index);
        const block=getHero(simulated).block-initialBlock;
        if(block>0 && simulated.hand.some((next,i)=>slams.has(next) && validTargets(simulated,i).length>0)) {
          setup=Math.min(block,15)*.5;
        }
        // A shove can break a time shield before the hero steps out of the announced ray.
        // Price this ordering too: stepping first can put the same attack out of range.
        let retreat=-Infinity;
        if (canRetreat && simulated.outcome==='active') for (const destination of freeStepTargets(simulated)) {
          const next=cloneCombat(simulated);
          if (freeStep(next,destination)) {
            const paid=next.energy-simulated.energy;
            retreat=Math.max(retreat,evaluate(next,state.hand.length-1)+paid*.65-.28);
          }
        }
        tactical=evaluate(simulated,state.hand.length-1);
        // Count only extra HP actually lost to the newly placed image in a known follow-up.
        tactical=Math.max(tactical,retreat)+followup*1.25;
      });
      if (!forecast) continue;
      const drawn=forecast.events.reduce((sum,e)=>sum+(e.kind==='draw'?e.amount??0:0),0);
      const available=state.energy+forecast.energyDelta;
      const handNeed=Math.max(0,Math.min(1,(7-state.hand.length)/4));
      const options=Math.max(0,drawn-(recent.get(card.id)??0))*handNeed*(available>0?1.4:.1);
      const replyCost=starReply && !forecast.events.some(e=>e.detail==='grandmaster-reply') ? STAR_REPLY_BLOCK/STAR_REPLY_INTERVAL : 0;
      const score=tactical+options+forecast.energyDelta*.65+setup+forecast.goldDelta*.06-replyCost;
      // At equal value, set the blade up first while the physical attack is still in hand.
      if (score>best.score+.04 || (followup>0 && score>=best.score)) best={score,action:{kind:'play',index,pos}};
    }
  }
  return best;
}

export type StepPolicy = 'plan' | 'fallback';

/** Price the known hand after a consumable changes it; newly revealed draws are valued separately. */
export function visibleActionValue(state:CombatState,considerCard:boolean):number {
  return considerCard && state.outcome==='active' ? bestPlay(state,new Map()).score : evaluate(cloneCombat(state),state.hand.length);
}

export function chooseCombatAction(state: CombatState, playsThisTurn=0, steps:StepPolicy='plan'): CombatChoice {
  const choice=planAction(state,steps);
  // Record an intervention only if the policy would actually play a seventeenth card.
  // An exhausted hand passes naturally. Any remaining tactical step still uses its own allowance.
  if (playsThisTurn>=MAX_PLAYS_PER_TURN && choice.kind==='play') return {kind:'end',guarded:true};
  return choice;
}

// Explore each square at most once between card or charm actions. A changed board opens a new route.
function stepDestinations(state:CombatState):Pos[] {
  const targets=freeStepTargets(state);
  if(!state.custom?.includes('endless-steps')) return targets;
  const seen=new Set<number>();
  const key=(p:Pos)=>p.x+5*p.y;
  for(let i=state.log.length-1;i>=0;i--) {
    const e=state.log[i];
    if(e.kind==='turn' || e.kind==='play' || e.kind==='charm') break;
    if(e.kind==='free-step') {
      if(e.from) seen.add(key(e.from));
      if(e.to) seen.add(key(e.to));
    }
  }
  return targets.filter(pos=>!seen.has(key(pos)));
}

function planAction(state: CombatState, steps:StepPolicy): CombatChoice {
  const recent=new Map<string,number>();
  for(let i=state.log.length-1;i>=0 && state.log[i].kind!=='turn';i--) {
    const e=state.log[i];
    if(e.kind==='play' && e.detail) recent.set(e.detail,(recent.get(e.detail)??0)+1);
  }
  const stay=bestPlay(state,recent,steps==='plan' && state.freeSteps>0 && state.units.some(u=>u.boss && u.hp>0));
  if (steps==='fallback' && stay.action.kind==='play') return stay.action;
  const destinations=stepDestinations(state);
  if (!destinations.length) return stay.action;
  const position=positioning(state);
  let best={...stay,score:stay.score+position(getHero(state).pos)};
  for (const pos of destinations) {
    const next=cloneCombat(state);
    if (!freeStep(next,pos) || next.outcome==='defeat') continue;
    const continuation=bestPlay(next,recent);
    const score=continuation.score+position(getHero(next).pos)+(next.energy-state.energy)*.65-.28;
    if (score>best.score+.04) best={score,action:{kind:'step',pos}};
  }
  return best.action;
}
