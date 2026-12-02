import {describe,it,expect} from 'vitest';
import {cardCatalog} from '../cards/catalog';
import {createRun,availableNodes,enterRoom} from '../run/runState';
import {serializeRun,deserializeRun} from '../run/serialization';
import {startLesson,actInLesson,writeLesson,readLesson} from '../tutorial/lesson';
import {commitPuzzle,readPuzzle,startPuzzle,writePuzzle} from '../puzzles/session';
import {applyCombatInput,type CombatInput} from './input';
import {captureTurnStart} from './turnReset';
import {stepsToReach,approachAims,previewFreeStep} from './freeStep';
import {getHero} from './state';
import {previewCardPlay} from './preview';

const copy=<T>(value:T):T=>JSON.parse(JSON.stringify(value));
const step={kind:'approach',index:0,cardId:'shove',pos:{x:2,y:1}} as const;
const undo={kind:'undo-approach'} as const;
function expedition(){
  const run=createRun(9,'chronoblade');
  enterRoom(run,availableNodes(run)[0].id);
  const battle=run.combat!,hero=getHero(battle);
  battle.hand=['shove','guard'].map(id=>cardCatalog.get(id)!);
  battle.tiles.fill('NORMAL');battle.tiles[7]='SPIKE';
  hero.status={chill:1};battle.energy=5;
  delete battle.turnStart;captureTurnStart(battle);
  expect(applyCombatInput(battle,{kind:'play',index:1,cardId:'guard',pos:hero.pos})).toBe(true);
  return run;
}
describe('aiming a selected card by approaching one square',()=>{
  it('refunds precisely the landing, Chill, afterimage, allowance and log, after RD1 reload',()=>{
    const run=expedition(),battle=run.combat!,before=copy(battle);
    expect(stepsToReach(battle,0).map(r=>r.step)).toContainEqual(step.pos);
    const exact=previewFreeStep(battle,step.pos)!;
    expect(exact.cost).toBe(1);
    expect(applyCombatInput(battle,step)).toBe(true);
    expect(battle.log.slice(before.log.length)).toEqual(exact.events);
    expect(battle.afterimages?.length).toBeGreaterThan(0);
    expect(battle.hand[0].id).toBe(step.cardId);
    const aimed=approachAims(battle,0);
    expect(aimed).toHaveLength(1);
    expect(previewCardPlay(battle,0,aimed[0])).toBeDefined();
    const loaded=deserializeRun(serializeRun(run))!.combat!;
    expect(applyCombatInput(loaded,undo)).toBe(true);
    expect(loaded).toEqual(before);
    expect(loaded.turnResetUsed).toBeUndefined();
    expect(applyCombatInput(loaded,undo)).toBe(false);
    expect(loaded.discardPile.some(c=>c.id==='guard')).toBe(true);
    expect(applyCombatInput(loaded,{kind:'reset'})).toBe(true);
    expect(loaded.hand.some(c=>c.id==='guard')).toBe(true);
  });
  it('rejects stale cards and ordinary green squares without spending resources',()=>{
    const battle=expedition().combat!,before=copy(battle);
    for(const action of [{...step,cardId:'wrong'}, {...step,index:1}, {...step,pos:{x:1,y:0}},undo]){
      expect(applyCombatInput(battle,action)).toBe(false);
      expect(battle).toEqual(before);
    }
  });
  it('retains the checkpoint on rejected inputs and clears it on the next committed action',()=>{
    const battle=expedition().combat!;
    expect(applyCombatInput(battle,step)).toBe(true);
    expect(applyCombatInput(battle,{kind:'play',index:0,cardId:'wrong',pos:{x:3,y:1}})).toBe(false);
    expect(battle.approachUndo).toBeDefined();
    const pos=approachAims(battle,0)[0],preview=previewCardPlay(battle,0,pos)!;
    const log=battle.log.length;
    expect(applyCombatInput(battle,{kind:'play',index:0,cardId:'shove',pos})).toBe(true);
    expect(battle.log.slice(log)).toEqual(preview.events);
    expect(battle.approachUndo).toBeUndefined();
    expect(applyCombatInput(battle,undo)).toBe(false);
  });
  it('does not reopen a spent turn reset or embed prior checkpoints',()=>{
    const battle=expedition().combat!;
    expect(applyCombatInput(battle,{kind:'reset'})).toBe(true);
    const before=copy(battle);
    expect(applyCombatInput(battle,step)).toBe(true);
    expect(battle.approachUndo!.position).not.toHaveProperty('turnStart');
    expect(applyCombatInput(battle,undo)).toBe(true);
    expect(battle).toEqual(before);
    expect(applyCombatInput(battle,{kind:'reset'})).toBe(false);
  });
  it('rejects corrupt, nested or stale saved approach checkpoints',()=>{
    const run=expedition();
    applyCombatInput(run.combat!,step);
    for(const alter of [{endLogLength:0},{index:234},{logLength:1},{cardId:'wrong'},{position:{...run.combat!.approachUndo!.position,approachUndo:{}}}]){
      const corrupted=copy(run);Object.assign(corrupted.combat!.approachUndo!,alter);
      expect(deserializeRun(serializeRun(corrupted))).toBeUndefined();
    }
  });
  it('normalizes older card and movement fields in the position restored by RD1 undo',()=>{
    const run=expedition();applyCombatInput(run.combat!,step);
    const position=run.combat!.approachUndo!.position;
    Reflect.deleteProperty(position,'maxFreeSteps');Reflect.deleteProperty(position,'freeSteps');
    position.hand=position.hand.map(c=>{const legacy={...c};Reflect.deleteProperty(legacy,'range');return legacy;});
    const saved=deserializeRun(serializeRun(run))!.combat!;
    expect(applyCombatInput(saved,undo)).toBe(true);
    expect(saved.hand[0].range).toBeDefined();
    expect(applyCombatInput(saved,{kind:'step',pos:step.pos})).toBe(true);
    expect(saved.freeSteps).toBe(0);
  });
  it('restores the puzzle and the tutorial phase through their normal action sequences',()=>{
    const puzzle=startPuzzle('p02');
    const input:CombatInput={...step,pos:{x:3,y:1}};
    expect(commitPuzzle(puzzle,input)).toBe(true);
    expect(commitPuzzle(puzzle,undo)).toBe(true);
    expect(readPuzzle(writePuzzle(puzzle))).toEqual(puzzle);
    expect(puzzle.state).toEqual(startPuzzle('p02').state);
    const lesson=startLesson();
    expect(actInLesson(lesson,step)).toBe(true);
    expect(lesson.phase).toBe('shove');
    expect(actInLesson(lesson,undo)).toBe(true);
    expect(lesson.phase).toBe('walk');
    expect(readLesson(writeLesson(lesson))).toEqual(lesson);
  });
});
