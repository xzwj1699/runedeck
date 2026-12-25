import {describe,expect,it} from 'vitest';
import {cardCatalog} from '../cards/catalog';
import {copyCard} from '../cards/types';
import {enemyCatalog,makeEnemy} from '../combat/enemies/catalog';
import {applyCombatInput,type CombatInput} from '../combat/input';
import {previewCardPlay} from '../combat/preview';
import {playCard} from '../combat/resolver';
import {createCombat,getHero} from '../combat/state';
import {captureTurnStart,recoverLegacyTurnStart} from '../combat/turnReset';
import {setTerrain} from '../elements';
import {RESET_RULES} from '../replay/format';
import {appendReplay,createReplay,exportReplay,frameAt,importReplay,type BattleReplay} from '../replay/recording';
import {charmTargets,discardCharm,previewCharmUse,useCharm} from './actions';
import type {CharmId} from './catalog';

const origin={x:1,y:1};
const copy=<T>(value:T):T=>JSON.parse(JSON.stringify(value));
const card=(id:string)=>copyCard(cardCatalog.get(id)!);
const foe=(id:string,x=4,y=1)=>makeEnemy(enemyCatalog.get(id)!,{x,y});

describe('charm laws, timing and exact previews',()=>{
  it('applies item amplification once, draws the first-use relic once, and names the live cards in draw order',()=>{
    const state=createCombat(51,{belt:['insight-stone','aegis-stone'],relics:['alchemical-amplifier','ward-clasp','scribe-clasp']});
    const forecast=previewCharmUse(state,0,origin)!;
    expect(forecast.drawnCards).toEqual(state.drawPile.slice(-4).reverse());
    expect(forecast.blockDelta).toBe(3);
    expect(useCharm(state,0,origin)).toBe(true);
    expect(state.hand).toHaveLength(9);
    expect(state.log.filter(e=>e.kind==='relic' && e.detail==='scribe-clasp')).toHaveLength(1);
    expect(previewCharmUse(state,0,origin)!.blockDelta).toBe(27);
    expect(useCharm(state,0,origin)).toBe(true);
    expect(getHero(state).block).toBe(30);expect(state.log.filter(e=>e.detail==='scribe-clasp')).toHaveLength(1);
  });

  it('previews a seeded random forge by specific card and never changes the source deck or duplicates a choice',()=>{
    const deck=['guard','strike','shove','slam','pull','dash','scribe'].map(card),original=copy(deck);
    const s=createCombat(99,{deck,belt:['forge-stone'],relics:['alchemical-amplifier','scribe-clasp']});
    s.hand[0]={...s.hand[0],upgraded:true};
    const rng=s.rng,a=previewCharmUse(s,0,origin)!,b=previewCharmUse(s,0,origin)!;
    expect(a).toEqual(b);expect(s.rng).toBe(rng);
    expect(a.upgradedCards).toHaveLength(3);expect(new Set(a.upgradedCards!.map(c=>c.id)).size).toBe(3);
    expect(a.drawnCards).toEqual(s.drawPile.slice(-2).reverse());
    expect(useCharm(s,0,origin)).toBe(true);
    expect(s.hand.filter(c=>c.upgraded)).toHaveLength(4);
    expect(a.upgradedCards!.every(c=>s.hand.some(actual=>c.name.zh===actual.name.zh && c.cost===actual.cost))).toBe(true);
    expect(deck).toEqual(original);
  });

  it('shows an armed Echo, preserves it through rejected actions, and forces a single repeat after natural Echo was used',()=>{
    const s=createCombat(2,{belt:['echo-stone','echo-stone'],deck:Array.from({length:5},()=>card('guard'))});
    s.echoTurn=s.turn;
    expect(previewCharmUse(s,0,origin)!.charmEchoAfter).toBe(true);expect(useCharm(s,0,origin)).toBe(true);
    expect(charmTargets(s,0)).toEqual([]);expect(playCard(s,0,{x:3,y:0})).toBe(false);expect(s.charmEcho).toBe(true);
    const forecast=previewCardPlay(s,0,origin)!;
    expect(forecast.blockDelta).toBe(11);expect(forecast.charmEchoAfter).toBe(false);
    expect(playCard(s,0,origin)).toBe(true);expect(getHero(s).block).toBe(11);expect(s.charmEcho).toBeUndefined();
    expect(playCard(s,0,origin)).toBe(true);expect(getHero(s).block).toBe(18);
  });

  it('preserves armed Echo across an end turn and merges with an available native Echo without a third resolution',()=>{
    const printed=card('guard');printed.sigils=['ECHO'];
    const s=createCombat(4,{belt:['echo-stone'],deck:Array.from({length:5},()=>copyCard(printed))});
    useCharm(s,0,origin);expect(applyCombatInput(s,{kind:'end'})).toBe(true);expect(s.charmEcho).toBe(true);
    expect(previewCardPlay(s,0,origin)!.blockDelta).toBe(11);
    expect(playCard(s,0,origin)).toBe(true);expect(s.echoTurn).toBe(s.turn);
    expect(previewCardPlay(s,0,origin)!.blockDelta).toBe(7);
  });

  it('passes player ownership to boss break rules and blocks a cross-row blink while the chain is intact',()=>{
    const s=createCombat(75,{belt:['blink-stone','hook-stone'],enemies:[foe('chain-warden',3)]});
    expect(s.units[1].lockedRow).toBe(1);
    expect(charmTargets(s,0).every(p=>p.y===1)).toBe(true);
    const pos=s.units[1].pos;
    expect(previewCharmUse(s,1,pos)!.events.some(e=>e.detail==='anchor-break')).toBe(true);
    expect(useCharm(s,1,pos)).toBe(true);expect(s.units[1].intent).toBeUndefined();
    expect(charmTargets(s,0).some(p=>p.y===0)).toBe(true);
    const loom=createCombat(7,{belt:['fire-flask'],enemies:[foe('voltaic-loom')]});
    const node=loom.units[1].circuitNode!;
    expect(previewCharmUse(loom,0,node)!.events.some(e=>e.detail==='loom-overload')).toBe(true);
    expect(useCharm(loom,0,node)).toBe(true);expect(loom.units[1].circuitNode).toBeUndefined();
  });

  it('resolves a seeded wave of genuine reactions, including collateral damage and a normal onReaction relic',()=>{
    const s=createCombat(43,{belt:['melt-stone'],relics:['prism'],enemies:[foe('raider',1,0),foe('brute',4,2)]});
    setTerrain(s,{x:1,y:0},'FIRE');setTerrain(s,{x:0,y:0},'FROST');
    setTerrain(s,{x:4,y:2},'POISON');s.units[2].status={burn:2,poison:3};setTerrain(s,{x:3,y:2},'FIRE');
    const preview=previewCharmUse(s,0,origin)!;
    const reactions=preview.events.filter(e=>e.kind==='reaction').map(e=>e.detail);
    expect(reactions).toContain('MELT');expect(reactions).toContain('DETONATE');expect(preview.energyDelta).toBe(1);
    expect(reactions.length).toBeLessThanOrEqual(15);expect(useCharm(s,0,origin)).toBe(true);
  });

  it('keeps discard and use out of legacy opening reconstruction, and restores the relic charge with a turn rewind',()=>{
    for(const id of ['energy-stone','stride-stone'] as const) {
      const s=createCombat(9,{belt:[id],relics:['scribe-clasp']});
      if(id==='energy-stone') useCharm(s,0,origin);else discardCharm(s,0,id);
      delete s.turnStart;recoverLegacyTurnStart(s);expect(s.turnStart).toBeUndefined();
    }
    const s=createCombat(9,{belt:['energy-stone'],relics:['scribe-clasp']});
    useCharm(s,0,origin);expect(s.relicCharges['scribe-clasp']).toBe(-1);
    expect(applyCombatInput(s,{kind:'reset'})).toBe(true);expect(s.belt).toEqual(['energy-stone']);
    expect(s.relicCharges['scribe-clasp']).toBeUndefined();
  });
});

describe('portable charm actions and prior RR1 rules',()=>{
  it('replays a seeded hand upgrade, discard, turn reset and a new choice; rejects stale slots or forged outcomes',()=>{
    const s=createCombat(31,{belt:['forge-stone','echo-stone','healing-dew']});
    getHero(s).hp-=18;captureTurnStart(s);
    const r=createReplay(s,1),frames=[copy(s)];
    const use=(charmId:CharmId,slot:number):CombatInput=>({kind:'charm',slot,charmId,pos:origin});
    const commands:CombatInput[]=[use('forge-stone',0),{kind:'discard-charm',slot:0,charmId:'echo-stone'},use('healing-dew',0),
      {kind:'reset'},use('echo-stone',1),{kind:'end'}];
    for(const a of commands) {expect(applyCombatInput(s,a)).toBe(true);expect(appendReplay(r,a,s)).toBe(true);frames.push(copy(s));}
    const imported=importReplay(exportReplay(r))!;
    for(const [i,expected] of frames.entries()) expect(frameAt(imported,i)).toEqual(expected);
    const fake=copy(r);fake.actions[0]={...use('echo-stone',0)};
    expect(importReplay(exportReplay(fake))).toBeUndefined();
    expect(importReplay(exportReplay({...r,rules:RESET_RULES}))).toBeUndefined();
  });
  it('still accepts the M20 receipt chain with a genuine reset and without modern belt fields',()=>{
    const legacy:BattleReplay={version:1,rules:RESET_RULES,act:1,initial:createCombat(924),
      actions:[{kind:'end'},{kind:'step',pos:{x:1,y:0}},{kind:'reset'}],
      checks:['8349713e2fd3e71e','b5259b094a0afc6a','e790e39d6494eeff','52a09a145d3cccf3'],
      final:{turn:2,outcome:'active',digest:'7c3c3b2b71e0a622'}};
    const portable=exportReplay(legacy);
    expect(exportReplay(importReplay(portable)!)).toBe(portable);expect(frameAt(importReplay(portable)!,3).turnResetUsed).toBe(true);
  });
});
