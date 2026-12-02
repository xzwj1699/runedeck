import { describe,expect,it } from 'vitest';
import { copyCard } from '../cards/types';
import { starterDeck } from '../cards/vanguard';
import { summonConstruct } from '../combat/constructs';
import { applyCombatInput } from '../combat/input';
import { combatDifference } from '../combat/preview';
import { getHero,createCombat,type CombatState } from '../combat/state';
import { captureTurnStart } from '../combat/turnReset';
import { tileAt,setTerrain } from '../elements';
import type { Pos,Unit } from '../types';
import {charmTargets,discardCharm,previewCharmUse,useCharm} from './actions';
import {beltCapacity,charms,isCharmId,type CharmId} from './catalog';

const heroPos={x:1,y:1},foePos={x:3,y:1};
const copy=<T>(v:T):T=>JSON.parse(JSON.stringify(v));
function board(id:CharmId) {
  const foe:Unit={id:'raider',templateId:'raider',kind:'enemy',name:{zh:'斥候',en:'Scout'},pos:foePos,hp:64,maxHp:64,block:0};
  const s=createCombat(27,{deck:starterDeck(),belt:[id],enemies:[foe]});
  getHero(s).hp=30;
  if(id==='overclock-stone') summonConstruct(s,{x:2,y:1},'turret');
  if(id==='purify-stone') getHero(s).status={poison:2,burn:3,chill:4,vulnerable:5};
  if(id==='melt-stone') {setTerrain(s,foePos,'FROST');s.units[1].status={burn:2};}
  if(id==='sunder-stone' || id==='spike-stone') s.units[1].block=15;
  captureTurnStart(s);
  return s;
}
interface Example {target:Pos;check:(s:CombatState,initial:CombatState)=>void}
const examples:Record<CharmId,Example>={
  'tidal-stone':{target:heroPos,check:s=>{expect(s.units[1].pos).toEqual({x:4,y:1});expect(s.units[1].hp).toBe(60);}},
  'blink-stone':{target:{x:4,y:2},check:s=>expect(getHero(s).pos).toEqual({x:4,y:2})},
  'fire-flask':{target:foePos,check:s=>{expect(s.tiles.filter(t=>t==='FIRE')).toHaveLength(5);expect(s.units[1].hp).toBe(60);}},
  'frost-flask':{target:foePos,check:s=>{expect(s.tiles.filter(t=>t==='FROST')).toHaveLength(5);expect(s.units[1].status?.chill).toBe(1);}},
  'storm-net':{target:foePos,check:s=>{expect(s.tiles.filter(t=>t==='SHOCK')).toHaveLength(5);expect(s.units[1].hp).toBe(59);expect(getHero(s).hp).toBe(25);}},
  'venom-flask':{target:foePos,check:s=>{expect(s.tiles.filter(t=>t==='POISON')).toHaveLength(5);expect(s.units[1].status?.poison).toBe(2);}},
  'echo-stone':{target:heroPos,check:s=>expect(s.charmEcho).toBe(true)},
  'energy-stone':{target:heroPos,check:(s,old)=>expect(s.energy).toBe(old.energy+2)},
  'insight-stone':{target:heroPos,check:(s,old)=>expect(s.hand.slice(old.hand.length)).toEqual(old.drawPile.slice(-3).reverse())},
  'aegis-stone':{target:heroPos,check:s=>expect(getHero(s).block).toBe(16)},
  'sunder-stone':{target:foePos,check:s=>{expect(s.units[1].block).toBe(0);expect(s.units[1].status?.vulnerable).toBe(2);}},
  'stride-stone':{target:heroPos,check:(s,old)=>expect(s.freeSteps).toBe(old.freeSteps+2)},
  'forge-stone':{target:heroPos,check:(s,old)=>{expect(s.hand.filter(c=>c.upgraded)).toHaveLength(2);expect(s.rng).not.toBe(old.rng);}},
  'overclock-stone':{target:heroPos,check:s=>{expect(s.units[2].charge).toBe(2);expect(s.units[1].hp).toBe(56);}},
  'afterimage-stone':{target:{x:3,y:0},check:s=>expect(s.afterimages).toEqual([{x:3,y:0}])},
  'healing-dew':{target:heroPos,check:s=>expect(getHero(s).hp).toBe(42)},
  'melt-stone':{target:heroPos,check:s=>{expect(s.log.filter(e=>e.kind==='reaction' && e.detail==='MELT')).toHaveLength(1);expect(s.units[1].hp).toBe(50);}},
  'hook-stone':{target:foePos,check:s=>{expect(s.units[1].pos).toEqual({x:2,y:1});expect(getHero(s).hp).toBe(25);}},
  'spike-stone':{target:foePos,check:s=>{expect(tileAt(s,foePos)).toBe('SPIKE');expect(s.units[1].hp).toBe(59);expect(s.units[1].block).toBe(15);}},
  'purify-stone':{target:heroPos,check:s=>expect(getHero(s).status).toEqual({})},
};

describe('twenty belt consumables',()=>{
  it('catalogues unique bilingual descriptions and validates both belt capacities',()=>{
    expect(charms).toHaveLength(20);
    expect(new Set(charms.map(c=>c.id)).size).toBe(20);
    for(const c of charms){
      expect(isCharmId(c.id)).toBe(true);expect(c.name.zh).toMatch(/[\u3400-\u9fff]/);
      expect(c.description.en.length).toBeGreaterThan(10);
    }
    expect(isCharmId('unknown')).toBe(false);
    expect(beltCapacity([])).toBe(3);expect(beltCapacity(['wide-belt'])).toBe(5);
    expect(()=>createCombat(3,{belt:Array(4).fill('forge-stone')})).toThrow(RangeError);
    expect(createCombat(3,{belt:Array(5).fill('forge-stone'),relics:['wide-belt']}).belt).toHaveLength(5);
  });
  it.each(charms)('$id has a legal, deterministic visible effect with no Energy cost, and rewinds exactly',({id})=>{
    const s=board(id),before=copy(s),{target,check}=examples[id];
    expect(charmTargets(s,0)).toContainEqual(target);
    expect(useCharm(s,0,{x:-1,y:0})).toBe(false);
    expect(previewCharmUse(s,1,target)).toBeUndefined();
    const forecast=previewCharmUse(s,0,target);
    expect(forecast).toBeDefined();expect(s).toEqual(before);
    expect(applyCombatInput(s,{kind:'charm',charmId:id,slot:0,pos:target})).toBe(true);
    expect(s.belt).toEqual([]);
    expect(s.log.filter(e=>e.kind==='charm')).toEqual([{kind:'charm',detail:id,unitId:'hero',to:target,amount:0}]);
    expect(forecast).toEqual(combatDifference(before,s));
    if(id!=='energy-stone') expect(s.energy).toBe(before.energy);
    check(s,before);
    expect(useCharm(s,0,target)).toBe(false);
    expect(applyCombatInput(s,{kind:'reset'})).toBe(true);
    const {turnStart: _opening,...start}=before;
    expect(s).toEqual({...start,turnResetUsed:true});
  });
  it('rejects full HP, a full or exhausted hand, an armed Echo, no allies to overclock, and no elemental pair',()=>{
    const dry:CharmId[]=['healing-dew','insight-stone','forge-stone','echo-stone','overclock-stone','melt-stone','purify-stone'];
    const s=createCombat(27);
    getHero(s).hp=getHero(s).maxHp;
    s.hand=[];s.drawPile=[];s.discardPile=[];s.charmEcho=true;
    for(const id of dry){
      s.belt=[id];const before=copy(s);
      expect(charmTargets(s,0)).toEqual([]);expect(useCharm(s,0,heroPos)).toBe(false);expect(s).toEqual(before);
    }
    s.belt=['insight-stone'];s.hand=Array.from({length:9},()=>copyCard(starterDeck()[0]));s.drawPile=starterDeck();
    expect(charmTargets(s,0)).toEqual([]);
    s.hand=[];s.drawPile=[];s.discardPile=starterDeck().map(c=>({...c,recycledTurn:s.turn}));
    expect(charmTargets(s,0)).toEqual([]);
    s.belt=['blink-stone'];expect(charmTargets(s,0)).not.toContainEqual(getHero(s).pos);
  });
  it('validates the slot and expected stone before consuming; discards grant no use rewards',()=>{
    const s=board('healing-dew');s.belt!.push('aegis-stone');s.relics=['ward-clasp','scribe-clasp'];
    const before=copy(s);
    expect(applyCombatInput(s,{kind:'charm',slot:1,charmId:'healing-dew',pos:heroPos})).toBe(false);
    expect(discardCharm(s,-1,'healing-dew')).toBe(false);expect(discardCharm(s,.5,'healing-dew')).toBe(false);
    expect(applyCombatInput(s,{kind:'discard-charm',slot:0,charmId:'aegis-stone'})).toBe(false);
    expect(s).toEqual(before);
    expect(applyCombatInput(s,{kind:'discard-charm',slot:0,charmId:'healing-dew'})).toBe(true);
    expect(s.belt).toEqual(['aegis-stone']);expect(s.hand).toEqual(before.hand);expect(getHero(s).block).toBe(0);
    s.outcome='defeat';expect(discardCharm(s,0,'aegis-stone')).toBe(false);expect(charmTargets(s,0)).toEqual([]);
  });
});
