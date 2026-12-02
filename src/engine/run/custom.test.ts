import { describe,expect,it } from 'vitest';
import { applyBotAction,nextBotAction } from '../ai/bot';
import { allCards,cardCatalog } from '../cards/catalog';
import { copyCard,type HeroId } from '../cards/types';
import { charmTargets,useCharm } from '../charms/actions';
import { attackPower,intentDescription } from '../combat/enemies/intentGeometry';
import { executeIntent } from '../combat/enemies/intents';
import { freeStep,freeStepTargets,previewFreeStep } from '../combat/freeStep';
import { applyCombatInput } from '../combat/input';
import { previewCardPlay } from '../combat/preview';
import { endTurn,playCard,validTargets } from '../combat/resolver';
import { cloneCombat,createCombat,drawCards,getHero,handCapacity } from '../combat/state';
import { captureTurnStart } from '../combat/turnReset';
import { damage,push } from '../grid';
import { heroes } from '../heroes';
import { PRNG } from '../prng';
import { relicCatalog } from '../relics/catalog';
import { CUSTOM_RULES,REPLAY_RULES } from '../replay/format';
import { appendReplay,createReplay,exportReplay,frameAt,importReplay } from '../replay/recording';
import { encodeShareCode } from '../shareCode';
import { createCustomRun,customRules,exportCustom,importCustom,type CustomConfig,type CustomRuleId } from './custom';
import { availableNodes,createRun,enterRoom,enterTower,finishBattle,forgeFuse,forgeImprint,leaveRoom,takeReward } from './runState';
import { deserializeRun,importRun,serializeRun,shareRun } from './serialization';
import { generateShop,purchase,rewardPool } from './shop';

const ids=customRules.map(rule=>rule.id);
const cfg=(mutators:CustomRuleId[],seed=27,hero:HeroId='vanguard'):CustomConfig=>({seed,hero,mutators});
const card=(id:string)=>copyCard(cardCatalog.get(id)!);
const deck=(id:string,n:number)=>Array.from({length:n},()=>card(id));

function battle(mutators:CustomRuleId[],seed=27) {
  const run=createCustomRun(cfg(mutators,seed));
  enterRoom(run,availableNodes(run)[0].id);
  return run;
}
function winningReward(mutators:CustomRuleId[],seed:number) {
  const run=battle(mutators,seed);
  run.combat!.outcome='victory';
  finishBattle(run);
  return run;
}

describe('seeded custom expeditions',()=>{
  it('publishes 15 distinct bilingual rules and isolates unmodified custom sessions from ordinary runs',()=>{
    expect(new Set(ids).size).toBe(15);
    for(const r of customRules) expect([r.name.zh,r.name.en,r.description.zh,r.description.en].every(Boolean)).toBe(true);
    for(const hero of heroes) {
      const ordinary=createRun(12,hero.id),custom=createCustomRun(cfg([],12,hero.id));
      const {custom:mark,...rest}=custom;
      expect(mark).toEqual([]);
      expect(rest).toEqual(ordinary);
      expect(importRun(shareRun(ordinary))?.custom).toBeUndefined();
      expect(importRun(shareRun(custom))?.custom).toEqual([]);
    }
  });

  it('round-trips a canonical RC1 for every one of the 32,768 possible sets',()=>{
    for(let mask=0;mask<1<<ids.length;mask++) {
      const selected=ids.filter((_,index)=>mask&(1<<index));
      const c=cfg(selected,mask,heroes[mask%heroes.length].id);
      const code=exportCustom(c), restored=importCustom(code);
      if(restored?.seed!==c.seed || restored.hero!==c.hero || restored.mutators.join()!==selected.join() ||
        exportCustom({...c,mutators:[...selected].reverse()})!==code) throw new Error('Combination '+mask);
    }
  });

  it('creates the same playable first room for every set regardless of rule selection order',()=>{
    for(let mask=0;mask<1<<ids.length;mask++) {
      const selected=ids.filter((_,index)=>mask&(1<<index));
      const seed=(Math.imul(mask,0x83883)+31)>>>0, hero=heroes[mask%heroes.length].id;
      const forward=createCustomRun(cfg(selected,seed,hero));
      const backward=createCustomRun(cfg([...selected].reverse(),seed,hero));
      for(const run of [forward,backward]) enterRoom(run,run.map[0].id);
      if(serializeRun(forward)!==serializeRun(backward)) throw new Error('First room differs at set '+mask);
    }
  },20_000);

  it('rejects duplicate or unknown rules, invalid seeds, unknown keys and other protocols',()=>{
    for(const data of [cfg([],-1),cfg([],2**32),cfg([],1.5),{...cfg([]),hero:'constructor'},cfg(['bounty','bounty']),
      {...cfg([]),mutators:['impossible']},{...cfg([]),mutators:null},{...cfg([]),relics:['x']}]) {
      expect(importCustom(encodeShareCode('RC1:',JSON.stringify(data)))).toBeUndefined();
      expect(()=>createCustomRun(data as CustomConfig)).toThrow();
    }
    expect(importCustom(exportCustom(cfg([],0)))).toEqual(cfg([],0));
    expect(importCustom(exportCustom(cfg([],0xffffffff)))).toEqual(cfg([],0xffffffff));
    for(const malformed of ['RC1:@@','RC1:a',shareRun(createRun(1)),'RC1:'+'A'.repeat(5000)])expect(importCustom(malformed)).toBeUndefined();
  });

  it('offers all 156 distinct cards through real victory and merchant inventories',()=>{
    const loot=new Set<string>(),wares=new Set<string>(),all=allCards.map(c=>c.id).sort();
    expect(rewardPool('vanguard',['mixed-deck']).map(c=>c.id).sort()).toEqual(all);
    expect(all.length).toBe(156);
    const rng=new PRNG(982546);
    for(let i=0;i<1400 && (loot.size<all.length || wares.size<all.length);i++) {
      const seed=rng.nextU32();
      const run=winningReward(['mixed-deck'],seed);
      for(const c of run.reward!.cards) loot.add(c.id);
      for(const o of generateShop(new PRNG(seed),'vanguard',[],['mixed-deck']).offers) if(o.card) wares.add(o.card.id);
    }
    expect([...loot].sort()).toEqual(all);
    expect([...wares].sort()).toEqual(all);
    const route=createCustomRun(cfg(['opening-forge','mixed-deck','loaded-purse']));
    enterRoom(route,route.map[0].id);
    leaveRoom(route);
    enterRoom(route,availableNodes(route).find(n=>n.type==='shop')!.id);
    const offer=route.shop!.offers.find(o=>o.card)!;
    expect(purchase(route,offer.id)).toBe(true);
    expect(route.deck.at(-1)).toEqual(offer.card);
  });

  it('opens a free usable forge and upgrades only battle rooms to real elites across maps and tower cycles',()=>{
    const run=battle(['opening-forge','elite-map']),regular=createRun(run.seed);
    expect(run.phase).toBe('forge');
    const gold=run.gold;
    expect(forgeFuse(run,0,1)).toBe(true);
    expect(forgeImprint(run,1,'CHILL')).toBe(true);
    expect(run.gold).toBe(gold);
    expect(leaveRoom(run)).toBe(true);
    for(const [i,n] of run.map.entries()) {
      const original=regular.map[i];
      expect(n.type).toBe(i===0?'forge':original.type==='battle'?'elite':original.type);
      expect(n.next).toEqual(original.next);
    }
    enterRoom(run,availableNodes(run).find(n=>n.type==='elite')!.id);
    expect(run.combat!.units.filter(u=>u.kind==='enemy')).toHaveLength(2);
    run.phase='reward';run.nodeId=run.map.at(-1)!.id;run.reward={cards:[],gold:0};delete run.combat;
    takeReward(run,null);
    expect([run.act,run.map[0].type,run.map.some(n=>n.type==='battle')]).toEqual([2,'elite',false]);
    run.act=3;run.phase='victory';
    expect(enterTower(run)).toBe(true);
    expect(run.map[0].type).toBe('elite');
  });

  it('seeds exactly two different boss relics without changing the expedition RNG or rewards on other runs',()=>{
    const pairs=new Set<string>();
    for(let seed=0;seed<64;seed++) {
      const run=createCustomRun(cfg(['twin-heirlooms'],seed));
      const gifts=run.relics.slice(1);
      expect(new Set(gifts).size).toBe(2);
      expect(gifts.every(id=>relicCatalog.get(id)?.rarity==='boss')).toBe(true);
      expect(run.rng).toBe(createRun(seed).rng);
      pairs.add(gifts.join());
    }
    expect(pairs.size).toBeGreaterThan(8);
    expect(createCustomRun(cfg([])).relics).toHaveLength(1);
  });

  it('combines double impact and double damage for each collision recipient and keeps card previews exact',()=>{
    for(const [mutators,expected] of [[[],5],[['heavy-impact'],10],[['glass-cannon'],10],[['heavy-impact','glass-cannon'],20]] as [CustomRuleId[],number][]) {
      const s=createCombat(3,{custom:mutators});
      const [hero,foe,obstacle]=s.units;
      hero.pos={x:1,y:1};foe.pos={x:2,y:1};obstacle.pos={x:3,y:1};
      foe.hp=foe.maxHp=100;obstacle.hp=obstacle.maxHp=100;
      s.hand=[card('shove')];
      const preview=previewCardPlay(s,0,foe.pos)!;
      expect(preview.events.find(e=>e.kind==='collision')?.amount).toBe(expected);
      expect(preview.units.find(u=>u.id===obstacle.id)?.hpDelta).toBe(-expected);
      expect(playCard(s,0,foe.pos)).toBe(true);
      expect(obstacle.hp).toBe(100-expected);
      const hp=hero.hp;
      hero.block=1;
      damage(s,hero,4);
      expect(hp-hero.hp).toBe(mutators.includes('glass-cannon')?7:3);
      obstacle.pos={x:4,y:1};push(s,obstacle,'right',1);
      expect(s.log.filter(e=>e.kind==='collision').at(-1)?.amount).toBe(expected*4/5);
    }
  });

  it('announces the doubled enemy attack before the actual hit, with Block absorbed once',()=>{
    const s=createCombat(1,{custom:['glass-cannon']});
    const [hero,foe]=s.units;
    foe.intent={kind:'line',direction:'left',range:4,amount:7,name:{zh:'横击',en:'Strike'}};
    expect(attackPower(s,foe,foe.intent)).toBe(14);
    expect(intentDescription(s,foe).zh).toContain('14');
    hero.block=5;
    const hp=hero.hp;
    executeIntent(s,foe);
    expect([hero.block,hp-hero.hp]).toEqual([0,9]);
  });

  it('paints a new seeded tile on every actual turn, reapplies ward, and retains exact turn openings',()=>{
    const s=createCombat(6,{custom:['wild-tiles','battle-ward'],deck:deck('guard',14)});
    const repeat=cloneCombat(s);
    for(let turn=1;turn<=4;turn++) {
      expect(s.turn).toBe(turn);
      const from=s.log.map(e=>e.kind).lastIndexOf('turn');
      const events=s.log.slice(from);
      expect(events.filter(e=>e.kind==='tile')).toHaveLength(1);
      expect(events.some(e=>e.kind==='block' && e.detail==='battle-ward' && e.amount===3)).toBe(true);
      expect(s.turnStart?.position.rng).toBe(s.rng);
      const pos=validTargets(s,0)[0];
      expect(playCard(s,0,pos) && playCard(repeat,0,pos)).toBe(true);
      endTurn(s);endTurn(repeat);
      expect(s).toEqual(repeat);
    }
  });

  it('allows hundreds of legal zero-Energy steps while chilled and reports unchanged resources in previews',()=>{
    const run=battle(['endless-steps']),s=run.combat!,hero=getHero(s);
    s.tiles.fill('NORMAL');s.energy=0;hero.status={chill:2};s.freeSteps=0;
    const home={...hero.pos},away=freeStepTargets(s)[0];
    const first=previewFreeStep(s,away);
    expect(first).toMatchObject({cost:0,energyDelta:0,freeStepsDelta:0,landing:away});
    const start=s.log.length;
    for(let i=0;i<256;i++) expect(freeStep(s,i%2?home:away)).toBe(true);
    expect([s.log.slice(start).filter(e=>e.kind==='free-step').length,s.turn,s.energy,hero.pos]).toEqual([256,1,0,home]);
    expect(freeStep(s,home)).toBe(false);
    expect(importRun(shareRun(run))?.combat).toEqual(s);
  });

  it('draws seven, permits 11 held cards and records plays from slot 11 in both RD1 and RR1',()=>{
    const run=battle(['deep-hand','charged-core']),s=run.combat!;
    expect([s.hand.length,s.energy,s.maxEnergy,handCapacity(s)]).toEqual([7,4,4,11]);
    s.drawPile.push(...deck('guard',6));
    expect(drawCards(s,999)).toBe(4);
    const pos=getHero(s).pos;
    captureTurnStart(s);
    expect(importRun(shareRun(run))?.combat?.hand).toHaveLength(11);
    const replay=createReplay(s,1);
    const action={kind:'play',index:10,cardId:s.hand[10].id,pos} as const;
    expect(applyCombatInput(s,action)).toBe(true);
    expect(appendReplay(replay,action,s)).toBe(true);
    const decoded=importReplay(exportReplay(replay))!;
    expect(decoded.rules).toBe(CUSTOM_RULES);
    expect(createReplay(createCombat(19),1).rules).toBe(REPLAY_RULES);
    expect(importReplay(exportReplay({...decoded,rules:REPLAY_RULES}))).toBeUndefined();
    expect(decoded.initial.hand).toHaveLength(11);
    expect(frameAt(decoded,1)).toEqual(s);
    endTurn(s);
    expect([s.energy,s.hand.length]).toEqual([4,7]);
  });

  it('spends both field kit stones, imprints the first physical copy for every hero, and funds subsequent rewards',()=>{
    for(const hero of heroes) {
      const run=createCustomRun(cfg(['field-kit','loaded-purse','marked-blade'],12,hero.id));
      expect(run.gold).toBe(createRun(12,hero.id).gold+50);
      expect(run.deck[0].sigils).toContain('LEECH');
      expect(run.belt).toEqual(['aegis-stone','healing-dew']);
      enterRoom(run,run.map[0].id);
      const s=run.combat!;
      expect(useCharm(s,0,charmTargets(s,0)[0])).toBe(true);
      const player=getHero(s);player.hp-=10;
      expect(useCharm(s,0,charmTargets(s,0)[0])).toBe(true);
      expect(player.hp).toBe(player.maxHp);
      s.outcome='victory';finishBattle(run);
      expect(run.belt).toEqual([]);
    }
    const b=winningReward(['bounty'],2),normal=winningReward([],2);
    expect(b.reward!.gold-normal.reward!.gold).toBe(12);
    takeReward(b,null);takeReward(normal,null);
    expect(b.gold-normal.gold).toBe(12);
  });

  it('rejects tampered RD1 rules at every level and accepts existing unmarked saves',()=>{
    const run=battle(['endless-steps']);
    const invalid=(edit:(r:typeof run)=>void)=>{
      const candidate=JSON.parse(serializeRun(run)) as typeof run;
      edit(candidate);
      expect(deserializeRun(serializeRun(candidate))).toBeUndefined();
    };
    invalid(r=>{r.custom=['endless-steps','endless-steps'];});
    invalid(r=>{r.custom=['unknown' as CustomRuleId];});
    invalid(r=>{r.combat!.custom=[];});
    invalid(r=>{delete r.combat!.turnStart!.position.custom;});
    invalid(r=>{r.daily=createRun(1,'vanguard',{daily:'20261202'}).daily;});
    invalid(r=>{r.combat!.hand=deck('guard',10);});
    expect(deserializeRun(serializeRun(createRun(5)))?.custom).toBeUndefined();
  });

  it('replays a complete all-rules expedition through legal bot actions and protects unlimited movement from cycles',()=>{
    const a=createCustomRun(cfg(ids,13,'chronoblade'));
    const b=createCustomRun(importCustom(exportCustom(cfg([...ids].reverse(),13,'chronoblade')))!);
    let steps=0,plays=0,actions=0,turnPlays=0;
    while(a.phase!=='victory' && a.phase!=='defeat' && actions<2400) {
      const choice=nextBotAction(a,turnPlays);
      expect(choice.kind).not.toBe('done');
      expect(applyBotAction(a,choice) && applyBotAction(b,choice)).toBe(true);
      if(choice.kind==='end' || choice.kind==='enter') turnPlays=0;
      if(choice.kind==='play') {plays++;turnPlays++;}
      if(choice.kind==='step') steps++;
      if(choice.kind==='enter' || choice.kind==='finish') expect(a).toEqual(b);
      actions++;
    }
    expect(a).toEqual(b);
    expect(['victory','defeat']).toContain(a.phase);
    expect(plays).toBeGreaterThan(0);
    expect(steps).toBeGreaterThan(0);
    expect(actions).toBeLessThan(2400);
  });
});
