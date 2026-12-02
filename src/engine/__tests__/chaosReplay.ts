import { isDeepStrictEqual } from 'node:util';
import { charmTargets } from '../charms/actions';
import type { CharmId } from '../charms/catalog';
import { applyCombatInput, type CombatInput } from '../combat/input';
import { cloneCombat, getHero, type CombatState } from '../combat/state';
import { canResetTurn } from '../combat/turnReset';
import type { PRNG } from '../prng';
import type { CombatEvent } from '../types';

export function auditCounters() {
  return {
    matchedActions:0, resets:0, repeatedActions:0, rngRestored:0, deckOrderRestored:0, reshuffleRestored:0, beltRestored:0, swappedPlayOrders:0,
    staleUseRejected:0, staleDiscardRejected:0, secondResetRejected:0, laterResetRejected:0, terminalResetRejected:0,
    used:new Map<CharmId,number>(), retainedUses:new Map<CharmId,number>(), discards:0,
    useHeroes:new Set<string>(), charmRelics:new Set<string>(), samples:new Map<string,string>(),
  };
}
export type ChaosAudit=ReturnType<typeof auditCounters>;
export function increment<K>(counts:Map<K,number>,key:K):void { counts.set(key,(counts.get(key)??0)+1); }

/** Separate policy stream: drawing a stress operation never advances the battle PRNG. */
export function beltAction(s:CombatState,rng:PRNG):CombatInput|undefined {
  if(!s.belt?.length || !rng.chance(.44)) return;
  if(rng.chance(.09)){
    const slot=rng.nextInt(s.belt.length);
    return {kind:'discard-charm',slot,charmId:s.belt[slot]};
  }
  const legal=s.belt.map((charmId,slot)=>({charmId,slot,targets:charmTargets(s,slot)})).filter(move=>move.targets.length);
  if(!legal.length) return;
  const {slot,charmId,targets}=rng.pick(legal);
  return {kind:'charm',slot,charmId,pos:{...rng.pick(targets)}};
}

export function chooseReset(s:CombatState,rng:PRNG):boolean {
  const checkpoint=s.turnStart;
  if(!checkpoint || !canResetTurn(s) || s.log.length===checkpoint.logLength) return false;
  const spent=(s.belt?.length??0)<(checkpoint.position.belt?.length??0);
  return rng.chance(s.rng!==checkpoint.position.rng ? .8 : spent ? .3 : .07);
}

function positionBytes(s:CombatState):string {
  const {turnStart:_start,turnResetUsed:_used,...position}=s;
  return JSON.stringify(position);
}

/** Undo may recreate an optional field at a different object insertion index. */
function matchesPosition(s:CombatState,bytes:string):boolean {
  const current=positionBytes(s);
  return current===bytes || isDeepStrictEqual(JSON.parse(bytes),JSON.parse(current));
}

const piles=(s:CombatState)=>[s.hand,s.drawPile,s.discardPile];
const pileOrder=(s:CombatState)=>JSON.stringify(piles(s).map(p=>p.map(c=>c.id)));
const recycled=(s:CombatState)=>piles(s).flat().filter(c=>c.recycledTurn===s.turn).length;

/** In a subset of encounters try the original first two distinct cards in the opposite order. */
function reverseCards(s:CombatState,actions:readonly CombatInput[]):CombatInput[]|undefined {
  const plays=actions.filter(a=>a.kind==='play');
  const first=plays[0], second=plays[1];
  if(!second || second.cardId===first.cardId) return;
  const simulation=cloneCombat(s), result:CombatInput[]=[];
  for(const original of [second,first]){
    const input={...original,index:simulation.hand.findIndex(c=>c.id===original.cardId)};
    if(!applyCombatInput(simulation,input)) return;
    result.push(input);
  }
  return result;
}

/** Abort runaway chains even before an action yields control to the harness. */
function guardLog(s:CombatState):()=>void {
  let start=s.log.length;
  Object.defineProperty(s.log,'push',{value(...events:CombatEvent[]){
    if(s.log.length+events.length-start>512) throw new Error('A single action exceeded 512 events');
    return Array.prototype.push.apply(s.log,events);
  }});
  return ()=>{start=s.log.length;};
}

/** Both engines reconstruct the encounter from its seed, sharing only recorded player input. */
export class ChaosReplay {
  private readonly startLive:()=>void;
  private readonly startReplay:()=>void;
  constructor(private id:number,readonly live:CombatState,private replay:CombatState,readonly audit:ChaosAudit) {
    this.startLive=guardLog(live);
    this.startReplay=guardLog(replay);
    this.equal('initial');
  }

  private equal(input:string):void {
    if(JSON.stringify(this.live)!==JSON.stringify(this.replay)) {
      throw new Error('Diverged after '+input+' at encounter '+this.id+' turn '+this.live.turn);
    }
  }

  reject(input:CombatInput):void {
    const before=JSON.stringify(this.live);
    if(applyCombatInput(this.live,input) || applyCombatInput(this.replay,input) ||
       before!==JSON.stringify(this.live) || before!==JSON.stringify(this.replay)) {
      throw new Error('Rejected action changed state: '+JSON.stringify(input)+' at encounter '+this.id);
    }
  }

  commit(input:CombatInput):CombatEvent[] {
    const {live,replay,audit}=this;
    this.startLive(); this.startReplay();
    const start=live.log.length, turn=live.turn;
    if(!applyCombatInput(live,input) || !applyCombatInput(replay,structuredClone(input))) {
      throw new Error('Illegal input '+JSON.stringify(input)+' at encounter '+this.id+' turn '+turn);
    }
    this.equal(input.kind);
    audit.matchedActions++;
    if(input.kind==='end' && live.outcome==='active' && live.turn!==turn+1) throw new Error('End did not advance');
    const events=live.log.slice(start);
    if(input.kind!=='charm' && input.kind!=='discard-charm') return events;
    if(!events.some(e=>e.kind===input.kind && e.detail===input.charmId && e.amount===input.slot)) {
      throw new Error('Unlogged belt action');
    }
    if(input.kind==='charm'){
      increment(audit.used,input.charmId);
      audit.useHeroes.add(getHero(live).templateId);
      for(const e of events) if(e.kind==='relic' && e.detail) audit.charmRelics.add(e.detail);
    } else audit.discards++;
    if(live.belt?.[input.slot]!==input.charmId){
      this.reject(input);
      if(input.kind==='charm') audit.staleUseRejected++; else audit.staleDiscardRejected++;
    }
    return events;
  }

  /** Capture an opening independently of the engine's mutable state and private undo checkpoint. */
  opening():string|undefined { return canResetTurn(this.live)?positionBytes(this.live):undefined; }

  rewind(opening:string,actions:CombatInput[],repeat:(input:CombatInput)=>void):void {
    const {live,audit}=this, before=positionBytes(live), rng=live.rng;
    const belt=JSON.stringify(live.belt), order=pileOrder(live), recycledBefore=recycled(live);
    this.commit({kind:'reset'});
    if(!matchesPosition(live,opening) || !live.turnResetUsed || live.turnStart) {
      throw new Error('Did not restore independent opening at encounter '+this.id+' turn '+live.turn);
    }
    audit.resets++;
    if(belt!==JSON.stringify(live.belt)) audit.beltRestored++;
    if(order!==pileOrder(live)) audit.deckOrderRestored++;
    const reshuffled=recycledBefore>recycled(live);
    if(reshuffled) audit.reshuffleRestored++;
    if(rng!==live.rng){
      audit.rngRestored++;
      const source=reshuffled?'discard reshuffle':actions.some(a=>a.kind==='charm' && a.charmId==='forge-stone')?'forge stone':'other';
      if(!audit.samples.has(source)) audit.samples.set(source,'encounter '+this.id+' turn '+live.turn+' '+getHero(live).templateId+
        ' PRNG '+rng+' -> '+live.rng+'; inputs '+actions.map(a=>a.kind==='charm'?a.charmId:a.kind).join(','));
    }
    this.reject({kind:'reset'});
    audit.secondResetRejected++;
    const reverse=this.id%4===0?reverseCards(live,actions):undefined;
    if(reverse){
      reverse.forEach(repeat);
      actions.splice(0,actions.length,...reverse);
      audit.swappedPlayOrders++;
      return;
    }
    for(const input of actions){repeat(input);audit.repeatedActions++;}
    if(!matchesPosition(live,before)) throw new Error('Repeating inputs rerolled the turn at encounter '+this.id);
  }

  laterOrTerminal():void {
    if(this.live.outcome!=='active'){
      this.reject({kind:'reset'});
      this.audit.terminalResetRejected++;
    } else if(this.live.turnResetUsed) {
      this.reject({kind:'reset'});
      this.audit.laterResetRejected++;
    }
  }
}
