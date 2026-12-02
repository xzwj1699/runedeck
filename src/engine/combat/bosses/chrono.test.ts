import { describe,expect,it } from 'vitest';
import { cardCatalog } from '../../cards/catalog';
import { elevateCard, fuseCards } from '../../cards/fusion';
import { push } from '../../grid';
import { availableNodes, createRun, enterRoom } from '../../run/runState';
import { deserializeRun, importRun, serializeRun, shareRun } from '../../run/serialization';
import { makeEnemy } from '../enemies/catalog';
import { chronoMaw } from '../enemies/riftBosses';
import { previewCardPlay } from '../preview';
import { endTurn, playCard } from '../resolver';
import { cloneCombat, createCombat, getHero } from '../state';
import { chronoForecast, chronoRift, expireShards, SHARD_ID, timeShard } from './chrono';

const card=(id:string)=>cardCatalog.get(id)!;
const setup=()=>createCombat(38,{enemies:[makeEnemy(chronoMaw,{x:3,y:1})],deck:Array(8).fill(card('guard'))});

describe('time-shard clock',()=>{
  it('inserts one timed, exhaustible shard per turn and telegraphs two future combo beats',()=>{
    const s=setup(),boss=s.units[1],initial=chronoForecast(s,boss);
    expect(initial.map(p=>p.turn)).toEqual([2,3]);
    const shards=()=>[...s.hand,...s.drawPile,...s.discardPile].filter(c=>c.id===SHARD_ID);
    expect(shards().map(c=>[c.temporary,c.shardDue])).toEqual([[true,2]]);
    endTurn(s);
    expect(boss.intent?.name).toEqual(initial[0].intent.name);
    expect(shards().map(c=>c.shardDue).sort()).toEqual([2,3]);
    endTurn(s);
    expect(boss.intent?.name).toEqual(initial[1].intent.name);
    expect(shards().map(c=>c.shardDue).sort()).toEqual([3,4]);
    expect(s.log.filter(e=>e.detail==='chrono-expire')).toHaveLength(1);
    boss.phase=2;
    expect(chronoForecast(s,boss)[0].intent.name).toEqual(chronoMaw.phaseTwo![0].name);
  });
  it('lets the player defuse a visible shard by paying its displayed Energy cost',()=>{
    const s=setup(),hero=getHero(s),index=s.hand.findIndex(c=>c.id===SHARD_ID),energy=s.energy;
    const forecast=previewCardPlay(s,index,hero.pos)!;
    expect(forecast.energyDelta).toBe(-1);
    expect(playCard(s,index,hero.pos)).toBe(true);
    expect([s.energy,s.log.some(e=>e.detail==='chrono-defuse')]).toEqual([energy-1,true]);
    endTurn(s);endTurn(s);
    expect(s.log.filter(e=>e.detail==='chrono-expire')).toHaveLength(0);
  });
  it('detonates each due shard exactly once, from any pile, even if the caster died before its escort',()=>{
    const s=setup(),hero=getHero(s);s.units[1].hp=0;
    s.hand=[timeShard(2)];s.drawPile=[timeShard(1)];s.discardPile=[timeShard(1)];
    hero.block=100;
    const hp=hero.hp;
    expireShards(s);expireShards(s);
    expect([hp-hero.hp,hero.block,s.hand.length,s.drawPile.length,s.discardPile.length]).toEqual([12,100,1,0,0]);
    expect(s.log.filter(e=>e.detail==='chrono-expire')).toHaveLength(2);
  });
  it('persists shard timers and the public rift in a midcombat save, rejecting permanent or malformed shards',()=>{
    const run=createRun(81);enterRoom(run,availableNodes(run)[0].id);run.combat=setup();
    const restored=importRun(shareRun(run));
    expect(restored).toEqual(run);
    const raw=serializeRun(run);
    for (const due of [-1,0,1.5,'2']) expect(deserializeRun(raw.replace('"shardDue":2','"shardDue":'+JSON.stringify(due)))).toBeUndefined();
    const shard=run.combat.hand.find(c=>c.id===SHARD_ID)!;
    run.deck.push(shard);
    expect(deserializeRun(serializeRun(run))).toBeUndefined();
    run.deck.pop();shard.temporary=false;
    expect(deserializeRun(serializeRun(run))).toBeUndefined();
  });
  it('snaps the shield before the first Mythic hit, at most once each turn',()=>{
    const s=setup(),boss=s.units[1],hero=getHero(s);
    hero.pos={x:2,y:1};
    const large=elevateCard(fuseCards(card('strike'),card('strike')));
    s.hand=[large,large];
    const hp=boss.hp;
    const plan=previewCardPlay(s,0,boss.pos)!;
    expect(boss.block).toBe(12);
    const start=s.log.length;
    expect(playCard(s,0,boss.pos)).toBe(true);
    expect(s.log.slice(start)).toEqual(plan.events);
    expect([boss.block,hp-boss.hp]).toEqual([0,28]);
    playCard(s,0,boss.pos);
    expect(s.log.filter(e=>e.detail==='chrono-recoil')).toHaveLength(1);
  });
  it('previews a real forced landing on the marked rift and refreshes the shield on the next turn',()=>{
    const s=setup(),boss=s.units[1];
    expect(chronoRift(boss)).toEqual({x:4,y:1});
    getHero(s).pos={x:2,y:1};
    s.hand=[card('shove')];
    const before=cloneCombat(s),forecast=previewCardPlay(s,0,boss.pos)!;
    expect(s).toEqual(before);
    const offset=s.log.length;
    playCard(s,0,boss.pos);
    expect(s.log.slice(offset)).toEqual(forecast.events);
    expect(forecast.events.some(e=>e.detail==='chrono-recoil')).toBe(true);
    push(s,boss,'right',1);
    expect(s.log.filter(e=>e.detail==='chrono-recoil')).toHaveLength(1);
    endTurn(s);
    expect(boss.block).toBe(12);
  });
});
