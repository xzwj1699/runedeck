import { describe, expect, it } from 'vitest';
import { cardCatalog } from '../../cards/catalog';
import { imprintCard } from '../../cards/fusion';
import { previewFreeStep } from '../freeStep';
import { previewCardPlay } from '../preview';
import { endTurn, playCard } from '../resolver';
import { awardsKill, inBounds, samePos } from '../../board';
import { damage, moveUnit, push } from '../../grid';
import { tileAt } from '../../terrain';
import type { Unit } from '../../types';
import { enemyCatalog, makeEnemy } from '../enemies/catalog';
import { cloneCombat, createCombat, getHero, refreshOutcome } from '../state';
import {
  astralCard, astralCut, astralEnd, astralMirrors, astralPhase, astralPlays, astralStart,
  laserTiles, sealTiles, STAR_LASER_DAMAGE, STAR_SEAL_HEAL, STAR_STRENGTH_CAP,
} from './astral';

function setup(){
  const boss=makeEnemy(enemyCatalog.get('astral-grandmaster')!,{x:3,y:1});
  const state=createCombat(42);
  state.units=[getHero(state),boss];
  state.log=[{kind:'turn',amount:state.turn}];
  astralStart(state,boss);
  return {state,boss,hero:getHero(state)};
}

describe('Grandmaster mirror geometry and end-of-turn laser',()=>{
  it('summons two distinct, targetable owned pieces once, and projects a reproducible beam without mutating the board',()=>{
    const {state,boss}=setup();
    const pair=astralMirrors(state,boss);
    expect(pair).toHaveLength(2);
    expect(pair.every(u=>u.ownerId===boss.id && u.kind==='enemy' && !awardsKill(u))).toBe(true);
    expect(pair.map(m=>m.id)).toEqual([...new Set(pair.map(m=>m.id))]);
    expect(pair.map(m=>m.pos)).toEqual([{x:0,y:0},{x:4,y:0}]);
    const snapshot=cloneCombat(state),ray=laserTiles(state,boss);
    expect(ray).toEqual([{x:1,y:0},{x:2,y:0},{x:3,y:0}]);
    ray[0].x=99;
    astralStart(state,boss);
    expect(state).toEqual(snapshot);
    const again=setup();
    expect(again.state).toEqual(state);
  });

  it('a real sideways push interrupts the beam, remains displaced next turn, and never emits a second cut for a dark lane',()=>{
    const {state,boss}=setup(),[mirror]=astralMirrors(state,boss);
    const before=laserTiles(state,boss);
    push(state,mirror,'down',1);
    astralCut(state,boss,before);
    expect(state.log.at(-1)).toMatchObject({kind:'boss',detail:'cut-laser',unitId:boss.id});
    expect(laserTiles(state,boss)).toEqual([]);
    astralEnd(state,boss);
    astralStart(state,boss);
    astralCut(state,boss,[]);
    expect(state.log.filter(e=>e.detail==='cut-laser')).toHaveLength(1);
    expect(state.log.some(e=>e.detail==='star-laser')).toBe(false);
    expect(mirror.pos).toEqual({x:0,y:1});
  });

  it('redirects the real beam onto a displaced boss and every intervening ally, accounting for individual Block',()=>{
    const {state,boss,hero}=setup(),[a,b]=astralMirrors(state,boss);
    expect(moveUnit(state,hero,{x:1,y:0})).toBe(true);
    const construct:Unit={id:'watch',templateId:'turret',kind:'construct',name:{zh:'塔',en:'Tower'},pos:{x:2,y:0},hp:20,maxHp:20,block:0};
    state.units.push(construct);
    push(state,boss,'up',1);
    boss.block=5;
    const before=[hero.hp,boss.hp,a.hp,b.hp];
    astralEnd(state,boss);
    expect([hero.hp,boss.hp,construct.hp]).toEqual([before[0]-STAR_LASER_DAMAGE,before[1]-STAR_LASER_DAMAGE+5,20-STAR_LASER_DAMAGE]);
    expect([a.hp,b.hp,boss.block]).toEqual([before[2],before[3],0]);
    expect(state.log.find(e=>e.detail==='star-laser')).toMatchObject({amount:16,from:{x:1,y:0},to:{x:3,y:0}});
  });

  it('traces columns, excludes adjacent endpoints and living mirrors owned by other bosses',()=>{
    const {state,boss}=setup(),[a,b]=astralMirrors(state,boss);
    a.pos={x:2,y:0};b.pos={x:2,y:2};
    state.units.push({...a,id:'other',ownerId:'other-boss',pos:{x:0,y:2}});
    expect(laserTiles(state,boss)).toEqual([{x:2,y:1}]);
    b.pos={x:2,y:1};
    expect(laserTiles(state,boss)).toEqual([]);
    damage(state,b,999,true);
    astralStart(state,boss);
    expect(astralMirrors(state,boss)).toEqual([a]);
    expect(laserTiles(state,boss)).toEqual([]);
  });
});

describe('Grandmaster reply and Tengen seals',()=>{
  it('replies to the fifth and tenth card, counts echoed effects once and resets the count at a new turn',()=>{
    const {state,boss}=setup();
    for(let i=1;i<=10;i++){
      state.log.push({kind:'play',unitId:'hero',detail:'strike'});
      state.log.push({kind:'damage',unitId:boss.id,amount:1},{kind:'damage',unitId:boss.id,amount:1});
      astralCard(state,boss);
      expect(boss.block).toBe(Math.floor(i/5)*6);
      expect(astralPlays(state)).toBe(i);
      if(i===5) expect(tileAt(state,boss.pos)).toBe('RUNE_AMP');
    }
    expect(tileAt(state,boss.pos)).toBe('SHOCK');
    expect(state.log.filter(e=>e.detail==='grandmaster-reply').map(e=>e.amount)).toEqual([5,10]);
    state.log.push({kind:'turn',amount:2},{kind:'play',unitId:'hero',detail:'guard'});
    astralCard(state,boss);
    expect(astralPlays(state)).toBe(1);
    expect(boss.block).toBe(12);
  });

  it('lights two stable, distinct solid tiles when phase two begins, preserving independent clone coordinates',()=>{
    const {state,boss}=setup();
    state.tiles.fill('CHASM');
    boss.phase=2;
    astralPhase(state,boss);
    const seals=sealTiles(boss);
    expect(seals).toHaveLength(2);
    expect(samePos(seals[0],seals[1])).toBe(false);
    expect(seals.every(p=>inBounds(p) && tileAt(state,p)==='NORMAL')).toBe(true);
    const copied=cloneCombat(state).units.find(u=>u.id===boss.id)!;
    copied.seals![0].x=9;seals[1].y=9;
    expect(boss.seals!.every(inBounds)).toBe(true);
    astralPhase(state,boss);
    expect(state.log.filter(e=>e.detail==='star-seal')).toHaveLength(2);
  });

  it.each(['hero','construct'] as const)('%s alone can hold a seal and bank precisely one next-turn reward',kind=>{
    const {state,boss,hero}=setup();
    boss.phase=2;
    astralPhase(state,boss);
    const pos=sealTiles(boss).find(p=>!laserTiles(state,boss).some(q=>samePos(p,q)))!;
    if(kind==='hero') hero.pos=pos;
    else state.units.push({...hero,id:'engine',templateId:'turret',kind:'construct',pos});
    astralEnd(state,boss);
    expect(state.starRewardPending).toBe(true);
    expect(state.starPowerTurn).toBeUndefined();
    const before=state.energy;
    state.turn++;
    astralStart(state,boss);
    astralStart(state,boss);
    expect(state.energy).toBe(before+1);
    expect(state.starRewardPending).toBeUndefined();
    expect(state.starPowerTurn).toBe(state.turn);
    expect(state.log.filter(e=>e.detail==='claim-seal')).toHaveLength(1);
    expect(state.log.filter(e=>e.detail==='star-power')).toHaveLength(1);
    astralEnd(state,boss);
    expect(state.starPowerTurn).toBe(state.turn);
  });

  it('grants neither a double reward for two held seals nor a reward to dead constructs or enemy pieces',()=>{
    const {state,boss,hero}=setup();
    boss.phase=2;astralPhase(state,boss);
    const [a,b]=sealTiles(boss);
    hero.pos=a;
    const piece:Unit={...hero,id:'tower',templateId:'turret',kind:'construct',pos:b};
    state.units.push(piece);
    astralEnd(state,boss);
    expect(state.log.filter(e=>e.detail==='claim-seal')).toHaveLength(1);
    delete state.starRewardPending;
    hero.pos={x:1,y:1};piece.hp=0;
    state.units.push({...piece,id:'foe',kind:'enemy',hp:20,pos:a});
    boss.hp=100;
    astralEnd(state,boss);
    expect(state.starRewardPending).toBeUndefined();
    expect(boss.hp).toBe(100+STAR_SEAL_HEAL);
    expect(boss.strength).toBe(1);
    boss.hp=boss.maxHp-2;boss.strength=STAR_STRENGTH_CAP;
    astralEnd(state,boss);
    expect(boss.hp).toBe(boss.maxHp);
    expect(boss.strength).toBe(STAR_STRENGTH_CAP);
    expect(state.log.at(-1)).toMatchObject({detail:'absorb-seal',amount:2});
    boss.strength=STAR_STRENGTH_CAP+3;
    astralEnd(state,boss);
    expect(boss.strength).toBe(STAR_STRENGTH_CAP+3);
  });

  it('the beam can defeat its owner before it absorbs the seals',()=>{
    const {state,boss}=setup();
    boss.phase=2;astralPhase(state,boss);
    push(state,boss,'up',1);
    state.turn=2;
    boss.hp=STAR_LASER_DAMAGE;
    astralEnd(state,boss);
    expect(boss.hp).toBe(0);
    expect(state.log.some(e=>e.detail==='absorb-seal')).toBe(false);
    expect(sealTiles(boss)).toEqual([]);
  });
});

describe('astral rules through live combat and cloned previews',()=>{
  const grandmaster=()=>makeEnemy(enemyCatalog.get('astral-grandmaster')!,{x:3,y:1});
  it('an actual targeted exchange previews and resolves the same cut, and defeating the owner removes both pieces',()=>{
    const exchange=cardCatalog.get('exchange')!;
    const state=createCombat(49,{enemies:[grandmaster()],deck:[exchange]});
    const boss=state.units[1],[mirror]=astralMirrors(state,boss);
    const target={...mirror.pos},before=cloneCombat(state);
    const forecast=previewCardPlay(state,0,target)!;
    expect(forecast.events.some(e=>e.detail==='cut-laser')).toBe(true);
    expect(state).toEqual(before);
    expect(playCard(state,0,target)).toBe(true);
    expect(state.log.slice(before.log.length)).toEqual(forecast.events);
    expect(laserTiles(state,boss)).toEqual([]);
    endTurn(state);
    damage(state,boss,boss.hp+boss.block,true);
    refreshOutcome(state);
    expect(astralMirrors(state,boss)).toHaveLength(0);
    expect(state.outcome).toBe('victory');
  });

  it('retains the seal damage for a hero counter during the enemy phase and expires it next turn',()=>{
    const state=createCombat(14,{enemies:[grandmaster()]});
    const boss=state.units[1],hero=getHero(state);
    state.turn=3;
    state.starPowerTurn=3;
    hero.pos={x:2,y:1};
    boss.intent={kind:'line',range:2,amount:1,direction:'left',name:{zh:'星线',en:'Starline'}};
    state.counter=3;
    const hp=boss.hp;
    endTurn(state);
    expect(hp-boss.hp).toBe(7);
    expect(state.starPowerTurn).toBeUndefined();
  });
  it('an active laser is attributed to the Grandmaster by observeIntent, even through Block; a legal step previews escaping it',()=>{
    const state=createCombat(51,{enemies:[grandmaster()]});
    const boss=state.units[1],hero=getHero(state);
    boss.intent={kind:'guard',amount:0,range:0,direction:'left',name:{zh:'守势',en:'Guard'}};
    hero.pos={x:1,y:0};hero.block=30;
    const observations:string[]=[];
    const copy=cloneCombat(state),hp=getHero(copy).hp;
    endTurn(copy,(actor,hit)=>{if(hit) observations.push(actor.id);});
    expect(getHero(copy).hp).toBe(hp);
    expect(observations).toContain(boss.id);
    const step=previewFreeStep(state,{x:1,y:1})!;
    expect(step.threatsBefore).toContain(boss.id);
    expect(step.threatsAfter).not.toContain(boss.id);
    expect(hero.pos).toEqual({x:1,y:0});
  });

  it('the cloned fifth play projects six boss Block and the exact rewrite; Echo does not advance the response twice',()=>{
    const guard={...imprintCard(cardCatalog.get('guard')!,'ECHO'),cost:0};
    const state=createCombat(53,{enemies:[grandmaster()],deck:Array.from({length:5},()=>guard)});
    const boss=state.units[1],target=getHero(state).pos;
    for(let i=0;i<4;i++) expect(playCard(state,0,target)).toBe(true);
    expect(boss.block).toBe(0);
    const preview=previewCardPlay(state,0,target)!;
    expect(preview.events.filter(e=>e.detail==='grandmaster-reply')).toHaveLength(1);
    expect(preview.units.find(u=>u.id===boss.id)?.blockDelta).toBe(6);
    expect(preview.tiles).toContainEqual({pos:boss.pos,before:'NORMAL',after:'RUNE_AMP'});
    expect(playCard(state,0,target)).toBe(true);
    expect([boss.block,tileAt(state,boss.pos),astralPlays(state)]).toEqual([6,'RUNE_AMP',5]);
  });

  it('crossing half health lights seals, a real endTurn awards energy, and attacking compares at exactly four additional damage',()=>{
    const strike=cardCatalog.get('strike')!,reach=cardCatalog.get('riposte')!;
    const state=createCombat(57,{enemies:[grandmaster()],deck:[strike]});
    const hero=getHero(state),boss=state.units[1];
    hero.pos={x:2,y:1};boss.hp=Math.floor(boss.maxHp/2)+1;
    const preview=previewCardPlay(state,0,boss.pos)!;
    expect(preview.events.filter(e=>e.detail==='star-seal')).toHaveLength(2);
    expect(playCard(state,0,boss.pos)).toBe(true);
    expect(boss.phase).toBe(2);
    const safe=sealTiles(boss).find(pos=>!laserTiles(state,boss).some(p=>samePos(p,pos)))!;
    expect(moveUnit(state,hero,safe)).toBe(true);
    endTurn(state);
    expect(state.energy).toBe(state.maxEnergy+1);
    expect(state.starPowerTurn).toBe(state.turn);
    state.hand=[reach];
    const ordinary=cloneCombat(state);
    delete ordinary.starPowerTurn;
    const loss=(s:typeof state)=>previewCardPlay(s,0,boss.pos)!.units.find(u=>u.id===boss.id)!.hpDelta;
    expect(loss(state)).toBe(loss(ordinary)-4);
  });
});
