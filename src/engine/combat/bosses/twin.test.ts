import { describe, expect, it } from 'vitest';
import { damage } from '../../board';
import { cardCatalog } from '../../cards/catalog';
import { fuseCards } from '../../cards/fusion';
import { pulseConstructs, summonConstruct } from '../constructs';
import { paintTile, setTerrain, tileAt, turnStartTerrain } from '../../elements';
import { push } from '../../grid';
import type { BoardState } from '../../types';
import { enemyCatalog, makeEnemy } from '../enemies/catalog';
import { previewCardPlay } from '../preview';
import { endTurn, playCard } from '../resolver';
import { cloneCombat, createCombat, getHero } from '../state';
import { twinCollision, twinDamageMultiplier, twinEnd, twinStart } from './twin';

const card=(id:string)=>cardCatalog.get(id)!;
const furnace=()=>makeEnemy(enemyCatalog.get('twin-crucible')!,{x:3,y:1});
const combat=(id='rime-script')=>createCombat(195,{deck:[card(id)],enemies:[furnace()]});
const coreOf=(s:BoardState)=>s.units.find(u=>u.templateId==='element-core' && u.hp>0)!;
const overloads=(s:BoardState)=>s.log.filter(e=>e.detail==='crucible-overload');
const livingCoreCount=(s:BoardState)=>s.units.filter(u=>u.templateId==='element-core' && u.hp>0).length;

describe('Twin Crucible polarity',()=>{
  it('opens with a pushable opposite core and retunes that piece in place every hero turn',()=>{
    const state=combat(),boss=state.units[1],core=coreOf(state);
    expect([boss.polarity,boss.charge,tileAt(state,boss.pos)]).toEqual(['FIRE',0,'FIRE']);
    expect(core).toMatchObject({ownerId:boss.id,polarity:'FROST',kind:'enemy',pos:{x:2,y:1}});
    push(state,core,'up',1);
    endTurn(state);
    expect([state.turn,boss.polarity,boss.charge,core.polarity,core.pos]).toEqual([2,'FROST',1,'FIRE',{x:2,y:0}]);
    expect(livingCoreCount(state)).toBe(1);
    endTurn(state);
    expect([state.turn,boss.polarity,coreOf(state).polarity,boss.charge]).toEqual([3,'FIRE','FROST',2]);
  });
  it.each([
    ['FIRE','fire',0],['FIRE','frost',15],['FROST','frost',0],['FROST','fire',15],
    ['FIRE','melt',15],['FROST','melt',15],['FIRE','physical',10],['FROST','direct',10],
    ['FIRE','mechanic',10],['FROST','mechanic',10],
  ] as const)('applies the %s stance to %s damage before Block', (polarity,type,raw)=>{
    const state=combat(),boss=state.units[1];
    boss.polarity=polarity;boss.block=3;
    expect(damage(state,boss,10,false,type)).toBe(Math.max(0,raw-3));
    expect(boss.block).toBe(raw===0?3:0);
    expect(twinDamageMultiplier(state,getHero(state),type)).toBe(1);
  });
  it('classifies Fire contact and burning damage with the same polarity rules',()=>{
    const state=combat(),boss=state.units[1];
    expect(boss.polarity).toBe('FIRE');
    const hp=boss.hp;
    paintTile(state,boss.pos,'FIRE');
    expect(boss.hp).toBe(hp);
    boss.status={burn:4};
    turnStartTerrain(state,boss);
    expect(boss.hp).toBe(hp);
    boss.polarity='FROST';
    turnStartTerrain(state,boss);
    expect(boss.hp).toBe(hp-4); // floor(3 × 1.5)
  });
  it('applies immunity and weakness to the elemental damage of a real attack before its painting step',()=>{
    for (const [id,first] of [['ember-stitch',0],['rime-stitch',6]] as const) {
      const state=combat(id),boss=state.units[1];
      const forecast=previewCardPlay(state,0,boss.pos)!;
      expect(forecast.events.find(e=>e.kind==='damage' && e.unitId===boss.id)?.amount).toBe(first);
      const offset=state.log.length;
      expect(playCard(state,0,boss.pos)).toBe(true);
      expect(state.log.slice(offset)).toEqual(forecast.events);
    }
  });
  it('treats the Frost Beacon pulse as frost damage in both polarities',()=>{
    for (const [polarity,amount] of [['FIRE',7],['FROST',0]] as const) {
      const state=combat(),boss=state.units[1];
      boss.polarity=polarity;
      setTerrain(state,boss.pos,'NORMAL');
      const beacon=summonConstruct(state,{x:3,y:0},'frost-beacon')!;
      beacon.charge=2;
      const offset=state.log.length;
      pulseConstructs(state);
      expect(state.log.slice(offset).find(e=>e.kind==='damage' && e.unitId===boss.id)?.amount).toBe(amount);
    }
  });
  it('applies Siegefire bonus damage as Fire after the physical collision',()=>{
    for (const [polarity,extra] of [['FIRE',0],['FROST',6]] as const) {
      const hybrid=fuseCards(card('shove'),card('ember-script'));
      const screen=makeEnemy(enemyCatalog.get('raider')!,{x:2,y:1});
      const state=createCombat(195,{deck:[hybrid],enemies:[furnace(),screen]});
      const boss=state.units[1],front=state.units[2];
      state.turn=polarity==='FIRE'?1:2;
      twinStart(state,boss);
      setTerrain(state,boss.pos,'NORMAL');
      const forecast=previewCardPlay(state,0,front.pos)!;
      expect(playCard(state,0,front.pos)).toBe(true);
      const signals=forecast.events.filter(e=>e.kind==='damage' && e.unitId===boss.id);
      expect(signals.map(e=>e.amount)).toEqual([5,extra,extra]); // collision, Fire entry, Siegefire's extra burn
    }
  });
  it('previews and resolves an opposing Melt, a fixed 22-HP overload and the board-wide Block strip',()=>{
    const state=combat(),boss=state.units[1],hero=getHero(state),core=coreOf(state);
    boss.charge=2;
    for (const u of state.units) u.block=90;
    const before=cloneCombat(state);
    const forecast=previewCardPlay(state,0,boss.pos)!;
    expect(state).toEqual(before);
    const offset=state.log.length, hp=boss.hp;
    expect(playCard(state,0,boss.pos)).toBe(true);
    expect(state.log.slice(offset)).toEqual(forecast.events);
    expect(overloads(state)).toHaveLength(1);
    expect(state.log).toContainEqual(expect.objectContaining({kind:'reaction',detail:'MELT',unitId:boss.id}));
    expect([boss.charge,hp-boss.hp,boss.block,core.block,hero.block]).toEqual([0,37,0,0,4]);
  });
  it('fires only for the boss and an appropriate reaction, including a conductive counter-reaction',()=>{
    const state=combat(),boss=state.units[1],core=coreOf(state);
    boss.charge=2;
    setTerrain(state,core.pos,'FIRE');
    paintTile(state,core.pos,'FROST');
    expect(overloads(state)).toHaveLength(0);
    setTerrain(state,boss.pos,'FROST');
    paintTile(state,boss.pos,'FIRE');
    expect(boss.charge).toBe(2); // Melt occurred, but its incoming element matched the Solar stance.
    setTerrain(state,boss.pos,'FIRE');
    paintTile(state,boss.pos,'SHOCK');
    expect(overloads(state)).toHaveLength(1);
    expect(boss.charge).toBe(0);
  });
  it('charges over three opponent phases and forecasts one blockable board-wide eruption',()=>{
    const state=combat(),boss=state.units[1],hero=getHero(state),core=coreOf(state);
    hero.block=7;
    const hp=hero.hp,bossHp=boss.hp,coreHp=core.hp;
    const ally=makeEnemy(enemyCatalog.get('raider')!,{x:4,y:2});
    state.units.push(ally);
    const allyHp=ally.hp;
    twinEnd(state,boss);twinEnd(state,boss);
    expect([hero.hp,boss.charge]).toEqual([hp,2]);
    const copy=cloneCombat(state);
    twinEnd(copy,copy.units[1]);twinEnd(state,boss);
    expect(copy).toEqual(state);
    expect([hp-hero.hp,hero.block,boss.charge,boss.hp,core.hp,ally.hp]).toEqual([11,0,0,bossHp,coreHp,Math.max(0,allyHp-18)]);
    expect(state.log.filter(e=>e.detail==='crucible-eruption')).toHaveLength(1);
  });
  it.each(['shove','spool-tug'])('consumes the core on a real %s collision and replenishes it next turn',id=>{
    const state=combat(id),boss=state.units[1],core=coreOf(state);
    if (id==='spool-tug') getHero(state).pos={x:4,y:1};
    boss.charge=2;boss.block=30;core.hp=id==='shove'?7:4;
    const hp=boss.hp;
    const prediction=previewCardPlay(state,0,core.pos)!;
    expect(prediction.events).toContainEqual(expect.objectContaining({kind:'boss',detail:'crucible-overload',amount:22}));
    const offset=state.log.length;
    expect(playCard(state,0,core.pos)).toBe(true);
    expect(state.log.slice(offset)).toEqual(prediction.events);
    expect([boss.hp,boss.charge,core.hp,livingCoreCount(state)]).toEqual([hp-22,0,0,0]);
    expect(state.bonusGold??0).toBe(0);
    twinCollision(state,core,boss);
    expect(overloads(state)).toHaveLength(1);
    endTurn(state);
    expect(coreOf(state).id).not.toBe(core.id);
    expect(coreOf(state).polarity).toBe('FIRE');
  });
  it('allows a reverse impact, while an unrelated owner or matching polarity cannot overload the furnace',()=>{
    const state=combat(),boss=state.units[1],core=coreOf(state);
    core.ownerId='other';
    twinCollision(state,boss,core);
    core.ownerId=boss.id;core.polarity=boss.polarity;
    twinCollision(state,boss,core);
    expect(overloads(state)).toHaveLength(0);
    core.polarity='FROST';
    push(state,boss,'left',1);
    expect(overloads(state)).toHaveLength(1);
  });
  it('defers a core when the board is full, then spawns into the first newly available slot',()=>{
    const state=combat(),boss=state.units[1],old=coreOf(state);
    old.hp=0;
    for(let y=0;y<3;y++) for(let x=0;x<5;x++) {
      if(state.units.some(u=>u.hp>0 && u.pos.x===x && u.pos.y===y)) continue;
      state.units.push(makeEnemy(enemyCatalog.get('raider')!,{x,y},'screen-'+x+'-'+y));
    }
    twinStart(state,boss);
    expect(livingCoreCount(state)).toBe(0);
    const freed=state.units.at(-1)!;
    freed.hp=0;
    twinStart(state,boss);
    expect(coreOf(state).pos).toEqual(freed.pos);
    expect(livingCoreCount(state)).toBe(1);
  });
});
