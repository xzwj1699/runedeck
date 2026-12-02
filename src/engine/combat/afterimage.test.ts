import { describe, expect, it } from 'vitest';
import { chronobladeCards } from '../cards/chronoblade';
import { elevateCard, fuseCards } from '../cards/fusion';
import { copyCard, type Card } from '../cards/types';
import { setTerrain } from '../terrain';
import { moveUnit, push, samePos } from '../grid';
import { availableNodes, createRun, enterRoom } from '../run/runState';
import { deserializeRun, importRun, serializeRun, shareRun } from '../run/serialization';
import type { Pos, Unit } from '../types';
import { placeAfterimage } from './afterimage';
import { freeStep, previewFreeStep } from './freeStep';
import { previewCardPlay } from './preview';
import { endTurn, playCard, validTargets } from './resolver';
import { cloneCombat, createCombat, getHero, type CombatState } from './state';

const at=(x:number,y=1):Pos=>({x,y});
const rune=(id:string)=>copyCard(chronobladeCards.find(c=>c.id===id)!);
const hourglass='refracting-hourglass';
function foe(id:string,pos:Pos):Unit {
  return {id,templateId:id,name:{zh:id,en:id},kind:'enemy',hp:80,maxHp:80,block:0,pos};
}
function battle(enemies:Unit[]=[foe('training',at(3))],relics:string[]=[]):CombatState {
  return createCombat(71,{deck:[],enemies,relics});
}
function setHand(s:CombatState,c:Card):void {s.hand=[c];s.energy=3;}
function cast(s:CombatState,card:Card,target:Pos):void {
  setHand(s,card);
  const original=cloneCombat(s),offset=s.log.length;
  let predicted:CombatState|undefined;
  const preview=previewCardPlay(s,0,target,next=>{predicted=next;});
  expect(preview).toBeDefined();
  expect(s).toEqual(original);
  expect(playCard(s,0,target)).toBe(true);
  expect(s.log.slice(offset)).toEqual(preview!.events);
  expect(s).toEqual(predicted);
}
const traces=(s:CombatState,detail:string)=>s.log.filter(e=>e.kind==='afterimage' && e.detail===detail);

describe('time afterimages on the board',()=>{
  it('refreshes one mark per tile and replaces the oldest distinct mark at capacity',()=>{
    const s=battle();
    cast(s,rune('inscribe-moment'),at(1));
    expect(s.afterimages).toEqual([at(1)]);
    placeAfterimage(s,at(2));placeAfterimage(s,at(1));placeAfterimage(s,at(0));
    expect(s.afterimages).toEqual([at(1),at(0)]);
    expect(traces(s,'replace').map(e=>e.from)).toEqual([at(2)]);
    endTurn(s);
    expect(s.afterimages).toEqual([at(1),at(0)]);
    const clone=cloneCombat(s);clone.afterimages![0].x=4;
    expect(s.afterimages?.[0]).toEqual(at(1));
  });

  it('the starter relic previews a departure and records it only once per turn across card and free moves',()=>{
    const s=battle(undefined,[hourglass]);
    const p=previewFreeStep(s,at(2))!;
    expect(p.afterimagesAfter).toEqual([at(1)]);
    expect(s.afterimages).toBeUndefined();
    expect(freeStep(s,at(2))).toBe(true);
    const blink={...rune('needle-blink'),effects:[{kind:'MOVE' as const,amount:4}]};
    cast(s,blink,at(0,0));
    expect(s.afterimages).toEqual([at(1)]);
    expect(s.log.filter(e=>e.kind==='relic' && e.detail===hourglass)).toHaveLength(1);
    endTurn(s);
    cast(s,blink,at(2,0));
    expect(s.afterimages).toEqual([at(1),at(0,0)]);
    expect(s.hourglassTurn).toBe(2);
  });

  it('ignores canceled and forced moves but recognizes a voluntary swap',()=>{
    const s=battle([foe('target',at(2))],[hourglass]);
    expect(freeStep(s,at(2))).toBe(false);
    s.playerAction=true;
    push(s,getHero(s),'left',1);
    delete s.playerAction;
    expect(s.afterimages).toBeUndefined();
    cast(s,{...rune('mirrored-debt'),effects:[{kind:'SWAP',amount:1}]},at(2));
    expect(s.afterimages).toEqual([at(0)]);
  });

  it('a recent mark can be occupied by either side without stopping movement or allowing a rewind into it',()=>{
    const s=battle();
    placeAfterimage(s,at(3));placeAfterimage(s,at(1));
    setHand(s,rune('rewind-guard'));
    expect(validTargets(s,0)).toEqual([]);
    expect(playCard(s,0,at(3))).toBe(false);
    expect(s.afterimages).toEqual([at(3),at(1)]);
    expect(freeStep(s,at(2))).toBe(true);
    expect(validTargets(s,0)).toEqual([at(1)]);
  });

  it('checks printed rewind range, row chains and chill energy before taking the marked tile',()=>{
    const s=battle([foe('chain-warden',at(4))]);
    const warden=s.units[1];warden.lockedRow=1;
    placeAfterimage(s,at(0,0));placeAfterimage(s,at(3,0));
    setHand(s,rune('rewind-guard'));
    expect(validTargets(s,0)).toEqual([]);
    delete warden.lockedRow;
    expect(validTargets(s,0)).toEqual([at(0,0)]);
    getHero(s).status={chill:1};s.energy=0;
    expect(validTargets(s,0)).toEqual([]);
    s.energy=1;
    setTerrain(s,at(0,0),'SPIKE');
    const hp=getHero(s).hp;
    expect(playCard(s,0,at(0,0))).toBe(true);
    expect([s.energy,getHero(s).pos,s.afterimages]).toEqual([0,at(0,0),[at(3,0)]]);
    expect(getHero(s).hp).toBeLessThan(hp);
    setHand(s,rune('sunset-recall'));
    expect(validTargets(s,0)).toEqual([at(3,0)]);
  });

  it('consumes its destination before a rewind invokes the hourglass and enters landing hazards',()=>{
    const s=battle(undefined,[hourglass]);placeAfterimage(s,at(0));
    cast(s,rune('rewind-guard'),at(0));
    expect(traces(s,'rewind').at(-1)).toMatchObject({from:at(1),to:at(0)});
    expect(s.afterimages).toEqual([at(1)]);
    expect(s.hourglassTurn).toBe(s.turn);
  });
});

describe('one batch per physical attack card',()=>{
  it('copies the first printed direct hit from both marks with their own range, rear and rune tile',()=>{
    const s=battle([foe('target',at(2))]);placeAfterimage(s,at(3));placeAfterimage(s,at(3,0));
    setTerrain(s,at(3),'RUNE_AMP');
    cast(s,rune('split-second-cut'),at(2));
    expect(traces(s,'strike').map(e=>[e.from,e.amount])).toEqual([[at(3),11],[at(3,0),7]]);
    expect(traces(s,'strike').every(e=>e.backstab)).toBe(true);
    expect(s.units[1].hp).toBe(80-6-11-7);
    expect(s.afterimages).toEqual([]);
  });

  it('a hero or construct obstructs a copied projectile, while a lob may clear either unit',()=>{
    for(const lob of [false,true]) {
      const s=battle([foe('target',at(3))]);placeAfterimage(s,at(0));
      cast(s,{...rune('minute-needle'),lob},at(3));
      expect(traces(s,lob?'strike':'miss')).toHaveLength(1);
      if(!lob) expect(traces(s,'miss')[0].reason).toBe('blocked');
      expect(s.units[1].hp).toBe(lob?66:73);
    }
  });

  it('consumes out-of-range marks once, keeps the target and does not choose a closer enemy',()=>{
    const s=battle([foe('target',at(2)),foe('decoy',at(4,2))]);placeAfterimage(s,at(4,0));
    cast(s,rune('split-second-cut'),at(2));
    expect(traces(s,'miss').map(e=>e.reason)).toEqual(['range']);
    expect(s.units[2].hp).toBe(80);
    expect(s.afterimages).toEqual([]);
  });

  it.each([
    ['sundial-cut',at(3,0),at(1,0),at(0,2)],
    ['sand-flurry',at(4,1),at(4,0),at(0,2)],
  ] as const)('re-centers the row or cross of %s around the mark', (id,mark,other,untouched)=>{
    const enemies=[foe('main',at(2)),foe('other',other),foe('safe',untouched)];
    const s=battle(enemies);placeAfterimage(s,mark);
    const c=rune(id);setHand(s,c);
    const [pos]=validTargets(s,0);
    cast(s,c,pos);
    expect(traces(s,'strike').map(e=>e.targetId)).toContain('other');
    expect(s.units[3].hp).toBe(80);
  });

  it('keeps Echo, draw and energy capped to their ordinary card triggers without recursion',()=>{
    const s=battle();placeAfterimage(s,at(2));
    const attack=rune('split-second-cut');
    attack.sigils=['ECHO'];attack.effects.push({kind:'GAIN_ENERGY',amount:1},{kind:'DRAW',amount:1},{kind:'DAMAGE',amount:2});
    s.drawPile=[rune('inscribe-moment'),rune('inscribe-moment'),rune('inscribe-moment')];
    cast(s,attack,at(3));
    expect(traces(s,'strike')).toHaveLength(1);
    expect(s.units[1].hp).toBe(80-6-6-2-3-1);
    expect(s.hand).toHaveLength(2);expect(s.energy).toBe(4);
    expect(s.log.filter(e=>e.kind==='play')).toHaveLength(1);
  });

  it('records a spent mark when its original target has already fallen and never retargets a lethal copy',()=>{
    const s=battle([foe('target',at(2)),foe('other',at(2,0))]);
    s.units[1].hp=10;getHero(s).hp-=8;
    const before=getHero(s).hp;
    const cut=rune('split-second-cut');cut.sigils=['LEECH'];
    placeAfterimage(s,at(1));placeAfterimage(s,at(3));
    cast(s,cut,at(2));
    expect(traces(s,'strike')[0].amount).toBe(4);
    expect(traces(s,'miss')[0].reason).toBe('no-target');
    expect(getHero(s).hp).toBe(before);
    expect(s.units[2].hp).toBe(80);
    expect(s.log.filter(e=>e.kind==='death' && e.detail==='afterimage')).toHaveLength(1);
  });

  it('does not duplicate a newly placed mark during the second strike or Echo of a multihit card',()=>{
    const s=battle([foe('target',at(2))]);placeAfterimage(s,at(3));
    const cut=rune('split-second-cut');
    cut.effects.push({kind:'AFTERIMAGE',amount:1},{kind:'DAMAGE',amount:1});cut.sigils=['ECHO'];
    cast(s,cut,at(2));
    expect(traces(s,'strike')).toHaveLength(1);expect(s.afterimages).toEqual([at(1)]);
  });

  it('lands a shield slam copy using current block without inheriting Pierce or Splash sigils',()=>{
    const s=battle([foe('main',at(2)),foe('flank',at(2,0))]);
    getHero(s).block=8;s.units[1].block=4;
    const attack=rune('bell-strike');attack.sigils=['PIERCE','SPLASH'];
    placeAfterimage(s,at(1));
    cast(s,attack,at(2));
    expect(traces(s,'strike')[0].amount).toBe(7);
    expect(s.units[2].hp).toBe(75);
  });
});

describe('afterimage fusion and persistent combat state',()=>{
  it('executes an inscription before its catalyst attack or keeps a later inscription for the next play',()=>{
    for(const inscribeFirst of [true,false]) {
      const s=battle([foe('foe',at(2))]);
      const inscribe=rune('inscribe-moment'),cut=rune('split-second-cut');
      const hybrid=inscribeFirst?fuseCards(inscribe,cut):fuseCards(cut,inscribe);
      cast(s,hybrid,inscribeFirst?at(1):at(2));
      expect(traces(s,'strike')).toHaveLength(Number(inscribeFirst));
      expect(s.afterimages).toEqual(inscribeFirst?[]:[at(1)]);
    }
  });

  it('adapts a rewind catalyst to the nearest legal mark with row-major tie breaking',()=>{
    const s=battle();
    placeAfterimage(s,at(2,2));placeAfterimage(s,at(2,0));
    const hybrid=fuseCards(rune('swift-parry'),rune('rewind-guard'));
    cast(s,hybrid,at(1));
    expect(getHero(s).pos).toEqual(at(2,0));
    expect(s.afterimages).toEqual([at(2,2)]);
    // No accessible catalyst target leaves the primary guard and bonus step intact.
    placeAfterimage(s,getHero(s).pos);
    moveUnit(s,s.units[1],at(2,2));
    const block=getHero(s).block;
    cast(s,hybrid,getHero(s).pos);
    expect(getHero(s).block).toBeGreaterThan(block);
    expect(traces(s,'rewind')).toHaveLength(1);
  });

  it('a mythic rewind empowers the real landing hit, while its afterimage copies only the base value',()=>{
    const s=battle();
    placeAfterimage(s,at(2));placeAfterimage(s,at(3,0));
    const mythic=elevateCard(fuseCards(rune('rewind-guard'),rune('split-second-cut')));
    expect(mythic.resonance).toBe('blink-blade');
    cast(s,mythic,at(2));
    expect(getHero(s).pos).toEqual(at(2));expect(s.landingStrike).toBeUndefined();
    expect(s.log.filter(e=>e.kind==='resonance' && e.detail==='blink-blade')).toHaveLength(1);
    expect(traces(s,'strike').map(e=>e.amount)).toEqual([6]);
    expect(s.units[1].hp).toBeLessThanOrEqual(80-(6+8)-6);
  });

  it('preserves an RD1 mid-turn mark, hourglass use and replay; rejects ambiguous or invalid coordinates',()=>{
    const run=createRun(17,'chronoblade');
    expect(enterRoom(run,availableNodes(run)[0].id)).toBe(true);
    const s=run.combat!;
    expect(freeStep(s,at(0))).toBe(true);
    const resumed=importRun(shareRun(run))!;
    expect(resumed).toEqual(run);
    const old=serializeRun(run);
    for(const bad of [[at(-1)], [at(5,2)], [at(1),at(1)], [at(0),at(1),at(2)], ['A1']]) {
      const raw=JSON.parse(old);raw.combat.afterimages=bad;
      expect(deserializeRun(JSON.stringify(raw))).toBeUndefined();
    }
    for(const event of [
      {kind:'afterimage',detail:'miss',from:at(0),to:at(2),reason:'unrecognized'},
      {kind:'afterimage',detail:'strike',from:at(1),to:at(2),targetId:'foe',amount:-1},
      {kind:'afterimage',detail:'place'}, {kind:'afterimage',detail:'rewind',to:at(1)},
    ]) {
      const raw=JSON.parse(old);raw.combat.log.push(event);
      expect(deserializeRun(JSON.stringify(raw))).toBeUndefined();
    }
    const future=JSON.parse(old);future.combat.hourglassTurn=s.turn+1;
    expect(deserializeRun(JSON.stringify(future))).toBeUndefined();
    const legacy=JSON.parse(old);delete legacy.combat.afterimages;delete legacy.combat.hourglassTurn;
    expect(deserializeRun(JSON.stringify(legacy))).toBeDefined();
    endTurn(s);endTurn(resumed.combat!);
    expect(resumed.combat).toEqual(s);
    expect(s.afterimages?.some(p=>samePos(p,at(1)))).toBe(true);
  });
});
