import type { StepPolicy } from './tactics';
import { allCards } from '../cards/catalog';
import type { HeroId } from '../cards/types';
import { validTargets } from '../combat/resolver';
import { heroes } from '../heroes';
import { PRNG } from '../prng';
import { createRun, type RunState } from '../run/runState';
import { rewardPool } from '../run/shop';
import { applyBotAction, nextBotAction, type Expedition } from './bot';
import { auditBoss, type BossEncounter } from './bossAudit';
import { isCharmId, type CharmId } from '../charms/catalog';

export interface CardStats { rewardOffers:number; shopOffers:number; rewardPicks:number; purchases:number; handChecks:number; legalChecks:number; plays:number }
export type CardLedger = Record<string,CardStats>;
const emptyCard = ():CardStats=>({rewardOffers:0,shopOffers:0,rewardPicks:0,purchases:0,handChecks:0,legalChecks:0,plays:0});
const counter = (cards:CardLedger,id:string):CardStats => cards[id] ??= emptyCard();

export interface CharmCounts {offered:number;drops:number;purchases:number;events:number;satchels:number;remaining:number;used:number;eliteUses:number;bossUses:number}
export type CharmLedger=Partial<Record<CharmId,CharmCounts>>;
const forCharm=(ledger:CharmLedger,id:CharmId)=>ledger[id]??={offered:0,drops:0,purchases:0,events:0,satchels:0,remaining:0,used:0,eliteUses:0,bossUses:0};
export function mergeCharms(reports:readonly RunReport[]):CharmLedger {
  const all:CharmLedger={};
  for(const r of reports) for(const [id,counts] of Object.entries(r.charms)) {
    if(!isCharmId(id)) continue;
    const total=forCharm(all,id);
    for(const key of Object.keys(total) as (keyof CharmCounts)[]) total[key]+=counts[key];
  }
  return all;
}

export interface RunReport {
  hero:HeroId; seed:number; ascension:number; outcome:'victory'|'defeat'|'guard'; act:number; rooms:number;
  turns:number; battles:number; bossWins:number; bossFights:number; bossTurns:number; bossOpeningKills:number; actions:number; guardedEnds:number; maxBattleTurns:number; maxTurnPlays:number;
  freeSteps:number; backstabs:number; resonantFusions:number; mythics:number; resonanceTriggers:number; fusions:number; imprints:number; relicPurchases:number; collisions:number; reactions:number;
  imagesPlaced:number; imageHits:number; rewinds:number;
  charms:CharmLedger;
  lastFoes:string[]; defeatedAt?:string; failure?:string; cards:CardLedger;
  bossEncounters:BossEncounter[]; keys:string[];
}
export interface RunLimits { maxActions:number; maxBattleTurns:number; maxRoomActions?:number }
export const defaultLimits:RunLimits = {maxActions:5000,maxBattleTurns:100,maxRoomActions:600};
export function pairedSeeds(count=50):number[] {
  if (!Number.isSafeInteger(count) || count<1) throw new RangeError('Expected a positive seed count');
  const rng=new PRNG(0x51a7c0de);
  return Array.from({length:count},()=>rng.nextU32());
}

function inspectHand(run:RunState,cards:CardLedger):void {
  const combat=run.combat;
  if (!combat || combat.outcome!=='active') return;
  for (const [index,card] of combat.hand.entries()) {
    const stat=counter(cards,card.id);
    stat.handChecks++;
    if (validTargets(combat,index).length) stat.legalChecks++;
  }
}
export function simulateRun(seed:number,hero:HeroId,limits:RunLimits=defaultLimits,ascension=0,steps:StepPolicy='plan',expedition:Expedition='standard'):RunReport {
  const run=createRun(seed,hero,{ascension});
  const report:RunReport={
    hero,seed,ascension,outcome:'guard',act:1,rooms:0,turns:0,battles:0,bossWins:0,bossFights:0,bossTurns:0,bossOpeningKills:0,actions:0,guardedEnds:0,
    imagesPlaced:0,imageHits:0,rewinds:0,charms:{},
    freeSteps:0,backstabs:0,resonantFusions:0,mythics:0,resonanceTriggers:0,maxBattleTurns:0,maxTurnPlays:0,fusions:0,imprints:0,relicPurchases:0,collisions:0,reactions:0,lastFoes:[],cards:{},bossEncounters:[],keys:[],
  };
  let playsThisTurn=0;
  let roomActions=0;
  while (run.phase!=='victory' && run.phase!=='defeat') {
    const combat=run.combat;
    if(report.actions>=limits.maxActions || (combat && combat.turn>limits.maxBattleTurns)){
      report.failure=report.actions>=limits.maxActions?'run action limit':'combat turn limit';
      break;
    }
    if (roomActions>=(limits.maxRoomActions ?? 600)) { report.failure='room action limit'; break; }
    inspectHand(run,report.cards);
    const action=nextBotAction(run,playsThisTurn,steps,expedition);
    const played=action.kind==='play' ? combat?.hand[action.index]?.id : undefined;
    const offer=action.kind==='buy' ? run.shop?.offers.find(o=>o.id===action.id) : undefined;
    const reward=action.kind==='reward' && action.index!==null ? run.reward?.cards[action.index] : undefined;
    if(action.kind==='reward') for(const c of run.reward?.cards ?? []) counter(report.cards,c.id).rewardOffers++;
    const lostAt=action.kind==='finish' && combat?.outcome==='defeat' ? report.lastFoes.join('+') : action.kind==='event' ? run.eventId : undefined;
    const logStart=combat?.log.length??0;
    const beltSize=run.belt?.length??0;
    if(action.kind==='done' || !applyBotAction(run,action)){report.failure='illegal '+action.kind+' at '+run.phase;break;}
    if(lostAt && run.hp<=0) report.defeatedAt=lostAt;
    report.actions++;
    roomActions=action.kind==='enter'?0:roomActions+1;
    if(played) {counter(report.cards,played).plays++;playsThisTurn++;report.maxTurnPlays=Math.max(report.maxTurnPlays,playsThisTurn);}
    if(reward) counter(report.cards,reward.id).rewardPicks++;
    if(offer?.card) counter(report.cards,offer.card.id).purchases++;
    if(offer?.kind==='relic') report.relicPurchases++;
    if(offer?.charm) forCharm(report.charms,offer.charm).purchases++;
    if(action.kind==='finish' && run.reward?.charm) forCharm(report.charms,run.reward.charm).offered++;
    if(action.kind==='take-charm' || action.kind==='reward' || action.kind==='event') {
      const acquired=run.belt?.[beltSize];
      if(acquired) forCharm(report.charms,acquired)[action.kind==='event'?'events':'drops']++;
    }
    if(action.kind==='step') report.freeSteps++;
    if(action.kind==='elevate') report.mythics++;
    if(action.kind==='fuse') {
      report.fusions++;
      const fusedIndex = action.a - (action.b < action.a ? 1 : 0);
      if (run.deck[fusedIndex]?.resonance) report.resonantFusions++;
    }
    if(action.kind==='imprint' || offer?.kind==='imprint') report.imprints++;
    if (action.kind==='finish' && combat) {
      const encounter=auditBoss(combat);
      if (encounter) report.bossEncounters.push(encounter);
    }
    if(action.kind==='enter' && run.phase==='shop'){
      for(const o of run.shop?.offers??[]) if(o.card) counter(report.cards,o.card.id).shopOffers++;
    }
    if(action.kind==='enter' && run.combat){
      const gift=run.combat.belt?.[beltSize];
      if(gift) forCharm(report.charms,gift).satchels++;
      report.battles++;report.turns++;playsThisTurn=0;
      report.lastFoes=run.combat.units.filter(u=>u.kind==='enemy').map(u=>u.templateId);
    }
    if(action.kind==='end'){
      playsThisTurn=0;
      if(action.guarded) report.guardedEnds++;
      if(combat?.outcome==='active') report.turns++;
    }
    if(combat){
      report.maxBattleTurns=Math.max(report.maxBattleTurns,combat.turn);
      for(let i=logStart;i<combat.log.length;i++){
        const event = combat.log[i];
        if(event.kind==='charm' && isCharmId(event.detail)){
          const stats=forCharm(report.charms,event.detail);
          stats.used++;
          const room=run.map.find(n=>n.id===run.nodeId)?.type;
          if(room==='boss')stats.bossUses++;
          if(room==='elite')stats.eliteUses++;
        }
        if (event.kind === 'afterimage') {
          if (event.detail === 'place') report.imagesPlaced++;
          if (event.detail === 'strike') report.imageHits++;
          if (event.detail === 'rewind') report.rewinds++;
        }
        if(combat.log[i].kind==='backstab') report.backstabs++;
        if(combat.log[i].kind==='resonance') report.resonanceTriggers++;
        if(combat.log[i].kind==='collision') report.collisions++;
        if(combat.log[i].kind==='reaction') report.reactions++;
      }
    }
  }
  if(run.phase==='victory' || run.phase==='defeat') report.outcome=run.phase;
  const unfinished=run.combat && auditBoss(run.combat);
  if (unfinished) report.bossEncounters.push(unfinished);
  for(const id of (run.combat ? run.combat.belt : run.belt)??[]) forCharm(report.charms,id).remaining++;
  report.keys=[...(run.keys??[])];
  for(const f of report.bossEncounters){
    report.bossFights++;
    report.bossTurns+=f.battleTurns;
    if(f.outcome==='victory') report.bossWins++;
    if(f.deathTurn===1) report.bossOpeningKills++;
  }
  report.act=run.act;report.rooms=run.visited.length;
  return report;
}

export function mergeCards(reports:readonly RunReport[]):CardLedger {
  const cards:CardLedger={};
  for(const run of reports) for(const [id,stat] of Object.entries(run.cards)){
    const total=counter(cards,id);
    for(const key of Object.keys(stat) as (keyof CardStats)[]) total[key]+=stat[key];
  }
  return cards;
}
export function deadCardAudit(cards:CardLedger) {
  const eligible=new Set(heroes.flatMap(hero=>rewardPool(hero.id).map(c=>c.id)));
  const catalogIds=allCards.map(c=>c.id);
  const neverOffered:string[]=[], offeredNeverPicked:string[]=[], neverInHand:string[]=[], observedNeverLegal:string[]=[], legalNeverPlayed:string[]=[];
  for(const id of catalogIds){
    const c=cards[id]??emptyCard();
    if(eligible.has(id) && !c.rewardOffers && !c.shopOffers) neverOffered.push(id);
    if(c.rewardOffers+c.shopOffers>0 && !c.rewardPicks && !c.purchases) offeredNeverPicked.push(id);
    if(!c.handChecks) neverInHand.push(id);
    else if(!c.legalChecks) observedNeverLegal.push(id);
    else if(!c.plays) legalNeverPlayed.push(id);
  }
  return {neverOffered,offeredNeverPicked,neverInHand,observedNeverLegal,legalNeverPlayed};
}
export function summarizeRuns(runs:readonly RunReport[]) {
  return heroes.map(({id:hero})=>{
    const sample=runs.filter(r=>r.hero===hero);
    const victories=sample.filter(r=>r.outcome==='victory');
    const guards=sample.filter(r=>r.outcome==='guard').length;
    const turns=sample.reduce((n,r)=>n+r.turns,0);
    const bossFights=sample.reduce((n,r)=>n+r.bossFights,0);
    const bossTurns=sample.reduce((n,r)=>n+r.bossTurns,0);
    const defeatsByFoe:Record<string,number>={};
    for(const r of sample) if(r.outcome==='defeat') {
      const foes=r.defeatedAt??r.lastFoes.join('+');
      defeatsByFoe[foes]=(defeatsByFoe[foes]??0)+1;
    }
    return {
      hero,runs:sample.length,wins:victories.length,defeats:sample.length-victories.length-guards,guards,
      winRate:sample.length?victories.length/sample.length:0,
      averageAct:sample.length?sample.reduce((n,r)=>n+r.act,0)/sample.length:0,turns,
      roomsEntered:sample.reduce((n,r)=>n+r.rooms,0),battles:sample.reduce((n,r)=>n+r.battles,0),
      bossFights,bossTurns,bossOpeningKills:sample.reduce((n,r)=>n+r.bossOpeningKills,0),
      averageBossTurns:bossFights?bossTurns/bossFights:0,
      firstWinningSeed:victories[0]?.seed??null,defeatsByFoe,
    };
  });
}
export function runBatch(seeds:readonly number[]=pairedSeeds(),ascension=0,steps:StepPolicy='plan',expedition:Expedition='standard'):RunReport[] {
  return heroes.flatMap(h=>seeds.map(seed=>simulateRun(seed,h.id,defaultLimits,ascension,steps,expedition)));
}
