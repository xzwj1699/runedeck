import {describe,expect,it} from 'vitest';
import {applyCombatInput} from '../combat/input';
import {getHero} from '../combat/state';
import {enemyCatalog} from '../combat/enemies/catalog';
import {encodeShareCode} from '../shareCode';
import {createWorkshopBattle,defaultWorkshop,validWorkshop,verifyWorkshop} from './workshop';
import {exportWorkshop,readWorkshopCode,restoreWorkshopAttempt} from './workshopCode';

const copy=<T>(v:T):T=>JSON.parse(JSON.stringify(v));
const raw=(v:unknown)=>encodeShareCode('RP1:',JSON.stringify(v));

describe('authored workshop openings and exhaustive first-turn verification',()=>{
  it('proves the two-action teaching position and independently executes each legal action',()=>{
    const d=defaultWorkshop(),r=verifyWorkshop(d);
    expect(r.status).toBe('solved');
    if(r.status!=='solved') throw new Error('Expected a solution');
    expect(r.actions).toEqual([{kind:'step',pos:{x:2,y:1}},{kind:'play',index:0,cardId:'strike',pos:{x:3,y:1}}]);
    const live=createWorkshopBattle(d),fresh=copy(live);
    for(const a of r.actions) expect(applyCombatInput(live,a)).toBe(true);
    expect(live.turn).toBe(1);expect(live.outcome).toBe('victory');
    expect(createWorkshopBattle(d)).toEqual(fresh);
  });

  it('accepts hand-empty solutions earned during the actual enemy phase and rejects a surviving second turn',()=>{
    const d=defaultWorkshop();d.hand=[];d.energy=0;d.enemies[0].hp=4;d.tiles[d.enemies[0].at]='FIRE';
    expect(verifyWorkshop(d)).toMatchObject({status:'solved',actions:[{kind:'end'}]});
    d.enemies[0].hp=99;
    expect(verifyWorkshop(d).status).toBe('impossible');
  });

  it('distinguishes a certified loss from either search resource limit',()=>{
    const d=defaultWorkshop();
    expect(verifyWorkshop(d,{positions:1,transitions:500}).status).toBe('limit');
    expect(verifyWorkshop(d,{positions:500,transitions:1}).status).toBe('limit');
    expect(verifyWorkshop(d).status).toBe('solved');
    d.hand=[];expect(verifyWorkshop(d).status).toBe('impossible');
  });

  it('sets each enemy’s own species, HP, named intent and facing, and the hero, terrain, hand and Energy',()=>{
    const d=defaultWorkshop();d.hero='artificer';d.start=4;d.energy=8;d.hand=['hand-turret','loose-core','guard'];
    d.tiles[1]='SHOCK';d.tiles[2]='SPIKE';
    d.enemies.push({species:'brute',at:13,hp:92,intent:1,direction:'up'});
    d.enemies[0].intent=1;d.enemies[0].direction='right';
    const s=createWorkshopBattle(d);
    expect(getHero(s)).toMatchObject({templateId:'artificer',pos:{x:4,y:0}});expect(s.tiles).toEqual(d.tiles);
    expect(s.hand.map(c=>c.id)).toEqual(d.hand);expect(s.energy).toBe(8);
    expect(s.units[1].intent).toMatchObject({direction:'right',name:enemyCatalog.get('raider')!.pattern[1].name});
    expect(s.units[2]).toMatchObject({hp:92,pos:{x:3,y:2},intent:{direction:'up',name:enemyCatalog.get('brute')!.pattern[1].name}});
    expect(s.turnStart!.position.hand.map(c=>c.id)).toEqual(d.hand);
  });

  it('announces boss opening rules from the selected order and keeps their real generated board on reset',()=>{
    const d=defaultWorkshop();d.enemies=[{at:9,species:'chain-warden',hp:80,intent:0,direction:'left'}];
    const s=createWorkshopBattle(d);
    expect(s.units[1].boss).toBe(true);
    expect(s.units[1].lockedRow).toBe(1);
    expect(s.log.some(e=>e.detail==='chain-lock')).toBe(true);
    expect(s.turnStart!.position.tiles).toEqual(s.tiles);
    const guardIndex=enemyCatalog.get('chain-warden')!.pattern.findIndex(i=>i.kind!=='line');
    d.enemies[0].intent=guardIndex;
    const changed=createWorkshopBattle(d);
    expect(changed.units[1].lockedRow).toBeUndefined();
  });

  it('validates numeric bounds, palettes, distinct occupation, directions, board size and projected hand size',()=>{
    const d=defaultWorkshop(),e=d.enemies[0];
    const invalid:unknown[]=[null,[],{...d,version:2},{...d,hero:'unknown'},{...d,start:15},{...d,start:.1},{...d,start:e.at},{...d,energy:10},
      {...d,energy:-1},{...d,extra:'field'},{...d,name:' '},{...d,name:'a'.repeat(61)},{...d,tiles:Array(14).fill('NORMAL')},
      {...d,tiles:Array(15)},{...d,tiles:Array(15).fill('UNKNOWN')},{...d,enemies:[e,e]},
      ...[{...e,hp:0},{...e,hp:1000},{...e,species:'unknown'},{...e,intent:100},{...e,direction:'south'},{...e,at:-1}].map(enemy=>({...d,enemies:[enemy]})),
      {...d,hand:['unknown']},{...d,hand:Array(10).fill('strike')},{...d,enemies:[]}];
    for(const value of invalid) expect(validWorkshop(value)).toBe(false);
    expect(validWorkshop({...d,enemies:[]},true)).toBe(true);
    expect(validWorkshop({...d,name:''},true)).toBe(true);
    expect(()=>createWorkshopBattle({...d,start:8})).toThrow(RangeError);
  });
});

describe('RP1 portable puzzle designs',()=>{
  it('round-trips Unicode and independently searches the imported design for the same minimum',()=>{
    const d=defaultWorkshop();d.name='工坊 ✦ </textarea>';d.tiles[0]='POISON';
    const proof=verifyWorkshop(d),code=exportWorkshop(d,proof)!;
    expect(code).toMatch(/^RP1:[A-Za-z0-9_-]+$/);
    const imported=readWorkshopCode(' '+code+'\n')!;
    expect(imported).toEqual(d);expect(verifyWorkshop(imported)).toEqual(proof);
    expect(exportWorkshop(imported,verifyWorkshop(imported))).toBe(code);
  });
  it('rejects unsolved, over-budget, stale and illegal export witnesses; discards claimed input proofs',()=>{
    const d=defaultWorkshop(),r=verifyWorkshop(d);
    expect(exportWorkshop(d,{status:'impossible',explored:3})).toBeUndefined();
    expect(exportWorkshop(d,{status:'limit',explored:1})).toBeUndefined();
    expect(exportWorkshop(d,{status:'solved',explored:1,actions:[{kind:'end'}]})).toBeUndefined();
    const changed=copy(d);changed.enemies[0].hp=100;expect(exportWorkshop(changed,r)).toBeUndefined();
    expect(readWorkshopCode(raw({...d,proof:r}))).toBeUndefined();
  });
  it('rejects truncation, bad prefixes and oversized input without running a solver',()=>{
    for(const code of ['RP1:','RC1:YWJj','RP1:_w','RP1:YWJj!','RP1:'+ 'A'.repeat(18_000),raw({}),raw({...defaultWorkshop(),tiles:[1]})])
      expect(readWorkshopCode(code)).toBeUndefined();
  });
  it('restores accepted playtest actions and rejects stale actions or input after the terminal board',()=>{
    const d=defaultWorkshop(),r=verifyWorkshop(d);
    if(r.status!=='solved') throw new Error('Missing witness');
    const live=restoreWorkshopAttempt(d,r.actions)!;
    expect(live.state.outcome).toBe('victory');
    expect(restoreWorkshopAttempt(d,[...r.actions,{kind:'end'}])).toBeUndefined();
    expect(restoreWorkshopAttempt(d,[{kind:'play',index:0,cardId:'guard',pos:{x:3,y:1}}])).toBeUndefined();
    expect(restoreWorkshopAttempt(d,[{kind:'end'},{kind:'step',pos:{x:2,y:1}}])).toBeUndefined();
    expect(restoreWorkshopAttempt(d,{})).toBeUndefined();
  });
});
