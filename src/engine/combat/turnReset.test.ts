import { describe, expect, it } from 'vitest';
import { cardCatalog } from '../cards/catalog';
import { copyCard } from '../cards/types';
import { createPuzzleBattle } from '../puzzles/catalog';
import { commitPuzzle, readPuzzle, startPuzzle, writePuzzle } from '../puzzles/session';
import { availableNodes, createRun, enterRoom } from '../run/runState';
import { deserializeRun, importRun, shareRun } from '../run/serialization';
import { enemyCatalog, makeEnemy } from './enemies/catalog';
import { applyCombatInput, type CombatInput } from './input';
import { validTargets } from './resolver';
import { cloneCombat, createCombat, getHero, type CombatState } from './state';
import { canResetTurn, captureTurnStart, resetTurn } from './turnReset';

const wire=<T>(value:T):T=>JSON.parse(JSON.stringify(value));
function current(state:CombatState) {
  const {turnStart: _opening, turnResetUsed: _used, ...live}=state;
  return wire(live);
}
const realBattle=()=>{
  const run=createRun(32,'chronoblade');
  expect(enterRoom(run,availableNodes(run)[0].id)).toBe(true);
  return run;
};
const card=(id:string)=>copyCard(cardCatalog.get(id)!);

function cast(s:CombatState,id:string):CombatInput {
  const index=s.hand.findIndex(c=>c.id===id);
  return {kind:'play',index,cardId:id,pos:validTargets(s,index)[0]};
}

describe('once-per-battle reset to the present player turn',()=>{
  it('repeats a live discard reshuffle with the same charge, intents, positions and ordered cards',()=>{
    const s=createCombat(924,{deck:['study','study','guard','guard','guard'].map(card),relics:['pocket-crucible']});
    const beginning=current(s);
    const moves:CombatInput[]=[{kind:'step',pos:{x:1,y:0}}];
    expect(applyCombatInput(s,moves[0])).toBe(true);
    for(const id of ['guard','guard','study']) {
      const input=cast(s,id);expect(applyCombatInput(s,input)).toBe(true);moves.push(input);
    }
    expect(s.rng).not.toBe(beginning.rng);
    expect(s.log.some(event=>event.detail==='pocket-crucible')).toBe(true);
    const result=current(s);
    expect(applyCombatInput(s,{kind:'reset'})).toBe(true);
    expect(current(s)).toEqual(beginning);
    expect(s.turnResetUsed).toBe(true);
    expect(s.turnStart).toBeUndefined();
    for(const input of moves) expect(applyCombatInput(s,input)).toBe(true);
    expect(current(s)).toEqual(result);
    const before=wire(s);
    expect(applyCombatInput(s,{kind:'reset'})).toBe(false);
    expect(s).toEqual(before);
    expect(applyCombatInput(s,{kind:'end'})).toBe(true);
    expect(s.turn).toBe(2);
    expect(canResetTurn(s)).toBe(false);
  });

  it('takes the next opening after enemy movement, boss mechanics, relics and draw have all resolved',()=>{
    const boss=makeEnemy(enemyCatalog.get('chrono-maw')!,{x:4,y:0});
    const s=createCombat(84,{enemies:[boss],relics:['refracting-hourglass']});
    const first=wire(s.turnStart);
    expect(applyCombatInput(s,{kind:'end'})).toBe(true);
    expect(s.turn).toBe(2);
    expect(s.turnStart!.position.units).toEqual(s.units);
    expect([...s.hand,...s.drawPile].some(c=>c.shardDue===3)).toBe(true);
    expect(s.turnStart).not.toEqual(first);
    expect(s.turnStart!.position).not.toHaveProperty('turnStart');
    expect(s.turnStart!.position).not.toHaveProperty('log');
    const opening=current(s), logLength=s.log.length;
    expect(applyCombatInput(s,{kind:'step',pos:{x:0,y:1}})).toBe(true);
    expect(s.afterimages).toHaveLength(1);
    expect(resetTurn(s)).toBe(true);
    expect(current(s)).toEqual(opening);
    expect(s.log).toHaveLength(logLength);
    expect(s.hourglassTurn).toBeUndefined();
  });

  it('restores the authored puzzle hand, reserve and marks, and the persisted attempt still spends its reset',()=>{
    const attempt=startPuzzle('p20'), start=current(attempt.state);
    const move=cast(attempt.state,attempt.state.hand[0].id);
    expect(commitPuzzle(attempt,move)).toBe(true);
    expect(current(attempt.state)).not.toEqual(start);
    expect(commitPuzzle(attempt,{kind:'reset'})).toBe(true);
    expect(current(attempt.state)).toEqual(start);
    const restored=readPuzzle(writePuzzle(attempt))!;
    expect(restored).toEqual(attempt);
    expect(commitPuzzle(restored,{kind:'reset'})).toBe(false);
  });

  it('restores sacrificed and newly summoned pieces, statuses, terrain and optional fields on independent clones',()=>{
    const s=createPuzzleBattle('p07'), start=current(s),copy=cloneCombat(s);
    expect(copy.turnStart).toBe(s.turnStart);
    expect(applyCombatInput(copy,cast(copy,'loose-core'))).toBe(true);
    expect(copy.units.length).toBeGreaterThan(s.units.length);
    copy.units[1].hp=0;copy.units[1].status={chill:4};copy.tiles[0]='CHASM';
    copy.starRewardPending=true;copy.landingStrike=7;copy.bonusGold=5;
    expect(resetTurn(copy)).toBe(true);
    expect(current(copy)).toEqual(start);
    expect(canResetTurn(s)).toBe(true);
    expect(current(s)).toEqual(start);
    copy.units[0].pos.x=4;
    expect(getHero(s).pos.x).toBe(0);
  });

  it('requires an active battle and a checkpoint from this turn',()=>{
    const s=createPuzzleBattle('p01');
    expect(applyCombatInput(s,cast(s,'strike'))).toBe(true);
    expect(s.outcome).toBe('victory');
    expect(resetTurn(s)).toBe(false);
    const late=createCombat(924);
    late.turn++;
    expect(resetTurn(late)).toBe(false);
    late.outcome='defeat';
    captureTurnStart(late);
    expect(canResetTurn(late)).toBe(false);
  });
});

describe('portable RD1 reset accounting',()=>{
  it('restores the genuine opening after midturn import, then keeps it spent through reload and the next turn',()=>{
    const run=realBattle(),begin=current(run.combat!);
    expect(applyCombatInput(run.combat!,{kind:'step',pos:{x:0,y:1}})).toBe(true);
    const restored=importRun(shareRun(run))!;
    expect(restored).toEqual(run);
    expect(resetTurn(restored.combat!)).toBe(true);
    expect(current(restored.combat!)).toEqual(begin);
    const spent=importRun(shareRun(restored))!;
    expect(canResetTurn(spent.combat!)).toBe(false);
    expect(applyCombatInput(spent.combat!,{kind:'end'})).toBe(true);
    expect(canResetTurn(importRun(shareRun(spent))!.combat!)).toBe(false);
    expect(canResetTurn(realBattle().combat!)).toBe(true);
  });

  it('can safely capture an untouched legacy opening after its automatic draw',()=>{
    const run=realBattle(),opening=wire(run.combat!.turnStart);
    delete run.combat!.turnStart;
    const migrated=importRun(shareRun(run))!;
    expect(migrated.combat!.turnStart).toEqual(opening);
    expect(canResetTurn(migrated.combat!)).toBe(true);
  });

  it('waits for the next genuine turn when an older midcombat save has no opening',()=>{
    const run=realBattle(),s=run.combat!;
    expect(applyCombatInput(s,{kind:'step',pos:{x:0,y:1}})).toBe(true);
    delete s.turnStart;
    const legacy=importRun(shareRun(run))!;
    expect(canResetTurn(legacy.combat!)).toBe(false);
    expect(applyCombatInput(legacy.combat!,{kind:'end'})).toBe(true);
    expect(canResetTurn(legacy.combat!)).toBe(true);
    expect(legacy.combat!.turnStart!.position.turn).toBe(2);
  });

  it('rejects recursive, malformed, foreign-turn or conflicting saved checkpoints',()=>{
    const run=realBattle(),s=run.combat!,opening=s.turnStart!;
    const invalid:unknown[]=[
      {...s,turnResetUsed:false},{...s,turnResetUsed:true},{...s,turnStart:[]},
      {...opening,logLength:-1},{...opening,logLength:s.log.length+1},
      {...opening,position:{...opening.position,turnStart:opening}},
      {...opening,position:{...opening.position,turnResetUsed:true}},
      {...opening,position:{...opening.position,log:[]}},
      {...opening,position:{...opening.position,turn:s.turn+1}},
      {...opening,position:{...opening.position,units:[]}},
      {...opening,position:{...opening.position,tiles:[]}},
      {...opening,position:{...opening.position,hand:[{id:'incorrect'}]}},
    ];
    for(const item of invalid) {
      const combat=item && typeof item==='object' && 'tiles' in item?item:{...s,turnStart:item};
      expect(deserializeRun(JSON.stringify({...run,combat}))).toBeUndefined();
    }
  });
});
