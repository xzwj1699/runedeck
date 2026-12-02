import { describe,expect,it } from 'vitest';
import { canFuse,fuseCards } from '../cards/fusion';
import { previewFreeStep,stepsToReach } from '../combat/freeStep';
import { previewCardPlay } from '../combat/preview';
import { validTargets } from '../combat/resolver';
import { getHero,type CombatState } from '../combat/state';
import { actInLesson,forgedLessonCard,lessonMaterials,readLesson,retryLesson,startLesson,writeLesson } from './lesson';

const step={kind:'step',pos:{x:2,y:1}} as const;
const target={x:3,y:1},spikes={x:4,y:1};
const shove={kind:'play',index:0,cardId:'shove',pos:target} as const;
const trainingId='training-raider';

describe('three-step live lesson',()=>{
  it('requires a genuine approach into melee and preserves the underlying range, terrain and energy costs',()=>{
    const l=startLesson(),s=l.battle;
    expect(getHero(s).pos).toEqual({x:1,y:1});
    expect(validTargets(s,0)).toEqual([]);
    expect(stepsToReach(s,0)).toEqual([{step:step.pos,targets:[target]}]);
    expect(actInLesson(l,shove)).toBe(false);
    expect(l.actions).toEqual([]);
    const p=previewFreeStep(s,step.pos)!;
    expect(p.cost).toBe(0);
    expect(actInLesson(l,step)).toBe(true);
    expect(l.phase).toBe('shove');
    expect(getHero(s).pos).toEqual(p.landing);
    expect(s.freeSteps).toBe(p.remaining);
    expect(validTargets(s,0)).toContainEqual(target);
  });
  it('plays the printed card and deals attack, spike and wall damage in that order, exactly as previewed',()=>{
    const l=startLesson('shove'),s=l.battle,before=s.log.length;
    let prediction:CombatState|undefined;
    const p=previewCardPlay(s,0,target,sim=>{prediction=sim;})!;
    expect(p.units.find(u=>u.id===trainingId)).toMatchObject({hpDelta:-13,lethal:true,to:spikes});
    expect(p.events.filter(e=>e.kind==='damage' && e.unitId===trainingId).map(e=>e.amount)).toEqual([4,5,4]);
    expect(p.events).toContainEqual(expect.objectContaining({kind:'collision',detail:'wall',to:spikes}));
    expect(actInLesson(l,shove)).toBe(true);
    expect(s.log.slice(before)).toEqual(p.events);
    expect(s).toEqual(prediction);
    expect(l.phase).toBe('forge');
    expect(actInLesson(l,{kind:'end'})).toBe(false);
  });
  it.each([false,true])('fuses the selected pair with real ordered effects and requires a resolving Melt, swapped=%s',swapped=>{
    const l=startLesson('forge');
    if(swapped) expect(actInLesson(l,{kind:'swap-materials'})).toBe(true);
    const [base,catalyst]=lessonMaterials(swapped),expected=fuseCards(base,catalyst);
    expect(canFuse(base,catalyst)).toBe(true);
    expect(forgedLessonCard(swapped)).toEqual(expected);
    expect(actInLesson(l,{kind:'fuse-materials'})).toBe(true);
    expect(l.battle.hand).toEqual([expected]);
    expect(actInLesson(l,{kind:'fuse-materials'})).toBe(false);
    expect(actInLesson(l,{...shove,cardId:expected.id,pos:{x:0,y:0}})).toBe(false);
    expect(l.phase).toBe('fusion');
    const s=l.battle,from=s.log.length;
    const p=previewCardPlay(s,0,target)!;
    expect(p.events).toContainEqual(expect.objectContaining({kind:'reaction',detail:'MELT',unitId:trainingId}));
    expect(actInLesson(l,{...shove,cardId:expected.id})).toBe(true);
    expect(s.log.slice(from)).toEqual(p.events);
    expect(l.phase).toBe('complete');
    expect(actInLesson(l,{kind:'end'})).toBe(false);
    expect(readLesson(writeLesson(l))).toEqual(l);
  });
  it('allows off-route steps, ending turns, restoring a turn and replaying the current checkpoint',()=>{
    const l=startLesson();
    expect(actInLesson(l,{kind:'step',pos:{x:1,y:0}})).toBe(true);
    expect(l.phase).toBe('walk');
    expect(actInLesson(l,{kind:'end'})).toBe(true);
    expect(l.battle.turn).toBe(2);
    expect(readLesson(writeLesson(l))).toEqual(l);
    expect(retryLesson(l)).toEqual(startLesson());
    const shifted=startLesson('shove');
    expect(actInLesson(shifted,{kind:'reset'})).toBe(true);
    expect(shifted.phase).toBe('walk');
    expect(getHero(shifted.battle).pos).toEqual({x:1,y:1});
    const forge=startLesson('forge');
    actInLesson(forge,{kind:'swap-materials'});
    expect(readLesson(writeLesson(forge))).toEqual(forge);
    actInLesson(forge,{kind:'fuse-materials'});
    expect(retryLesson(forge)).toEqual(startLesson('forge'));
  });
  it.each(['null','{}','{"v":2,"opening":"walk","actions":[]}','{"v":1,"opening":"forge","actions":[{"kind":"end"}]}','{"v":1,"opening":"walk","actions":[{"kind":"fuse-materials"}]}','{"v":1,"opening":"shove","actions":[{"kind":"step","pos":{"x":8,"y":1}}]}'])('rejects an invalid trace %s',raw=>{
    expect(readLesson(raw)).toBeUndefined();
  });
});
