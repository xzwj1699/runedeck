import { describe, expect, it } from 'vitest';
import { damage } from '../board';
import { cardCatalog } from '../cards/catalog';
import { elevateCard, fuseCards } from '../cards/fusion';
import { enemyCatalog, makeEnemy } from '../combat/enemies/catalog';
import { freeStep } from '../combat/freeStep';
import { endTurn, playCard } from '../combat/resolver';
import { cloneCombat, createCombat, getHero, refreshOutcome, type CombatState } from '../combat/state';
import type { Pos } from '../types';
import { auditBoss, summarizeBosses } from './bossAudit';
import { simulateRun } from './runner';
import { chooseCombatAction, MAX_PLAYS_PER_TURN } from './tactics';

const card=(id:string)=>cardCatalog.get(id)!;
const pos=(x:number,y:number):Pos=>({x,y});
function fight(id:string,deck:string[],heroPos=pos(1,1),second=false):CombatState {
  const boss=makeEnemy(enemyCatalog.get(id)!,pos(3,1));
  if(second) {boss.hp=Math.floor(boss.maxHp/2);boss.phase=2;}
  const hero={...getHero(createCombat(2)),pos:heroPos};
  return createCombat(2,{deck:deck.map(card),enemies:[boss],hero});
}

/** Take only actions selected by the actual policy, checking its forecasts never mutate the live state. */
function actUntil(state:CombatState,event:string,maxTurns=1) {
  const limit=state.turn+maxTurns;
  let plays=0;
  for (let i=0;i<50 && state.turn<limit && state.outcome==='active';i++) {
    const before=cloneCombat(state);
    const action=chooseCombatAction(state,plays);
    expect(state).toEqual(before);
    if(action.kind==='end') {
      expect(action.guarded).toBe(false);
      endTurn(state);plays=0;
    } else if(action.kind==='step') expect(freeStep(state,action.pos)).toBe(true);
    else {expect(playCard(state,action.index,action.pos)).toBe(true);plays++;}
    const signal=state.log.slice(before.log.length).find(e=>e.kind==='boss' && e.detail===event);
    if(signal) return signal;
  }
  throw new Error('AI did not resolve '+event+'; observed '+JSON.stringify(state.log.filter(e=>e.kind==='play' || e.kind==='free-step' || e.kind==='boss')));
}

describe('AI tactical responses to seven boss laws',()=>{
  it('shoves the resonant pillar into its owner while ordinary attacks are reduced',()=>{
    const s=fight('monolith-warden',['strike','shove','guard']);
    const rock=s.units.find(u=>u.templateId==='rock-pillar')!;
    expect(actUntil(s,'shell-break').targetId).toBe(rock.id);
    expect(s.units[1].stoneOpenUntil).toBe(2);
  });
  it('breaks the hook anchor with a legal reverse pull and opens the locked row',()=>{
    const s=fight('chain-warden',['strike','iron-lure','guard']);
    expect(s.units[1].lockedRow).toBe(1);
    expect(actUntil(s,'anchor-break').unitId).toBe(s.units[1].id);
    expect(s.units[1].lockedRow).toBeUndefined();
    expect(s.units[1].interruptedTurn).toBe(1);
  });
  it('uses the opposite elemental etching on the Crucible instead of feeding its current polarity',()=>{
    const s=fight('twin-crucible',['rime-script','ember-script','guard']);
    expect(s.units[1].polarity).toBe('FIRE');
    expect(actUntil(s,'crucible-overload').to).toEqual(s.units[1].pos);
    expect(s.log.filter(e=>e.kind==='play').at(-1)?.detail).toBe('rime-script');
  });
  it('paints the advertised Loom junction among fifteen identical copper tiles',()=>{
    const s=fight('voltaic-loom',['guard','rime-script','strike']);
    const node=s.units[1].circuitNode;
    expect(s.tiles.every(t=>t==='SHOCK')).toBe(true);
    expect(actUntil(s,'loom-overload').to).toEqual(node);
    expect(s.units[1].circuitNode).toBeUndefined();
  });
  it('holds a Grandmaster seal through the laser and the real enemy turn to take the reward',()=>{
    const s=fight('astral-grandmaster',['guard','strike'],pos(2,1),true);
    const signal=actUntil(s,'claim-seal');
    expect(signal.targetId).toBe('hero');
    expect(s.units[1].seals).toContainEqual(signal.to);
    expect(s.starPowerTurn).toBe(s.turn);
  });
  it('pushes the Maw onto its visible time rift and prioritizes a real shield break',()=>{
    const s=fight('chrono-maw',['shove','strike','guard'],pos(2,1));
    expect(actUntil(s,'chrono-recoil').to).toEqual(s.units[1].timeRift);
    expect(s.units[1].block).toBe(0);
  });
  it('breaks the time shield with a legitimately elevated hybrid even without a displacement card',()=>{
    const s=fight('chrono-maw',['guard'],pos(2,1));
    const mythic=elevateCard(fuseCards(card('strike'),card('strike')));
    s.hand.push(mythic);
    expect(actUntil(s,'chrono-recoil').unitId).toBe(s.units[1].id);
    expect(s.log.filter(e=>e.kind==='play').at(-1)?.detail).toBe(mythic.id);
  });
  it('uses the public deadline to disarm the earlier of two different shards in hand',()=>{
    const s=fight('chrono-maw',['guard','guard','guard']);
    endTurn(s);
    s.hand.sort((a,b)=>(b.shardDue??0)-(a.shardDue??0));
    expect(s.hand.filter(c=>c.shardDue!==undefined).map(c=>c.shardDue)).toEqual([3,2]);
    actUntil(s,'chrono-defuse');
    expect(s.hand.some(c=>c.shardDue===3)).toBe(true);
    expect(s.hand.some(c=>c.shardDue===2)).toBe(false);
  });
  it('uses the free step to occupy the Sovereign anchor and prevent its board shift',()=>{
    const s=fight('rift-sovereign',['strike','guard'],pos(1,0));
    const anchor=s.units[1].riftAnchor;
    expect(actUntil(s,'rift-lock').to).toEqual(anchor);
    expect(getHero(s).pos).toEqual(anchor);
    endTurn(s);
    expect(s.log.some(e=>e.detail==='rift-shift')).toBe(false);
  });
});

describe('boss audit and full key route',()=>{
  it('distinguishes an attempted seventeenth play from passing naturally with two unaffordable cards',()=>{
    const s=fight('chrono-maw',[]);
    s.hand=[card('chain-igniter'),card('hot-rivet')];
    s.energy=0;s.freeSteps=0;
    expect(chooseCombatAction(s,MAX_PLAYS_PER_TURN)).toEqual({kind:'end',guarded:false});
    s.hand=[card('rime-script')];s.energy=1;
    expect(chooseCombatAction(s).kind).toBe('play');
    expect(chooseCombatAction(s,MAX_PLAYS_PER_TURN)).toEqual({kind:'end',guarded:true});
  });
  it('finishes the seeded Artificer campaign whose sixteen-card opening exhausted every legal option',()=>{
    const run=simulateRun(2909676144,'artificer');
    expect(run).toMatchObject({outcome:'victory',guardedEnds:0,bossOpeningKills:0});
    expect(run.maxTurnPlays).toBeLessThanOrEqual(MAX_PLAYS_PER_TURN);
  });
  it('records boss death even if the escort kills the hero two turns later',()=>{
    const s=fight('chain-warden',[]);
    const escort=makeEnemy(enemyCatalog.get('arch-mason')!,pos(4,0),'escort');
    s.units.push(escort);
    endTurn(s);
    damage(s,s.units[1],1000,true);
    refreshOutcome(s);
    expect(s.outcome).toBe('active');
    endTurn(s);endTurn(s);
    damage(s,getHero(s),1000,true);
    refreshOutcome(s);
    const fallen=auditBoss(s)!;
    expect(fallen).toMatchObject({outcome:'defeat',deathTurn:2,battleTurns:4});
    const live=fight('chain-warden',[]);
    damage(live,getHero(live),1000,true);refreshOutcome(live);
    const both=summarizeBosses([{bossEncounters:[fallen,auditBoss(live)!]}]).find(f=>f.boss==='chain-warden')!;
    expect(both).toMatchObject({encounters:2,wins:0,winRate:0,meanBattleTurns:2.5,deaths:1,meanDeathTurn:2,minDeathTurn:2,maxDeathTurn:2,openingDeaths:0});
  });
  it('pays the three distinct key costs and reaches a fourth boss only when the expedition pursues it',()=>{
    const standard=simulateRun(2654393344,'elementalist');
    const rift=simulateRun(2654393344,'elementalist',undefined,0,'plan','rift');
    expect(standard).toMatchObject({act:3,rooms:36,keys:[]});
    expect(rift).toMatchObject({act:4,rooms:37,outcome:'victory',guardedEnds:0,bossOpeningKills:0});
    expect(rift.keys.slice().sort()).toEqual(['blue','gold','red']);
    const final=rift.bossEncounters.at(-1)!;
    expect(final.id).toBe('rift-sovereign');
    expect(final.deathTurn).toBeGreaterThanOrEqual(3);
    expect(final.counters['rift-lock']).toBeGreaterThan(0);
  });
});
