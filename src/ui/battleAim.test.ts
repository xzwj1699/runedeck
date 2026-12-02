import { describe,expect,it } from 'vitest';
import { allCards } from '../engine/cards/catalog';
import { vanguardCards } from '../engine/cards/vanguard';
import { applyCombatInput } from '../engine/combat/input';
import { validTargets } from '../engine/combat/resolver';
import { samePos } from '../engine/grid';
import { previewCardPlay } from '../engine/combat/preview';
import { createCombat,getHero } from '../engine/combat/state';
import { battleTargets,cycleAim,defaultAim,tileAim } from './battleAim';
import { stepControlView } from './spatialView';

function duel(multiple=false) {
  const state=createCombat(17);
  const enemy=state.units.find(u=>u.templateId==='raider')!;
  const extra=state.units.find(u=>u.templateId==='brute')!;
  state.units=[getHero(state),enemy,...(multiple?[extra]:[])];
  enemy.pos={x:3,y:1};
  extra.pos={x:2,y:0};
  state.hand=[vanguardCards.find(c=>c.id==='shove')!];
  return state;
}
const landing={x:2,y:1};

describe('连续步移后的瞄准',()=>{
  it('单敌自动对准真实可打位置，撤步恢复青格与完整初态',()=>{
    const state=duel(),before=JSON.stringify(state),card=state.hand[0];
    expect(stepControlView(state,'zh')).toMatch(/data-undo-approach[^>]*\bdisabled\b/);
    expect(tileAim(battleTargets(state,0),landing)).toEqual({kind:'step',pos:landing});
    expect(applyCombatInput(state,{kind:'approach',index:0,cardId:card.id,pos:landing})).toBe(true);
    const plan=battleTargets(state,0);
    expect(plan.pending).toBe(true);
    const aim=defaultAim(plan)!;
    expect(aim).toEqual({kind:'cast',pos:{x:3,y:1}});
    expect(previewCardPlay(state,0,aim.pos)?.units[0].hpDelta).toBeLessThan(0);
    expect(stepControlView(state,'en')).toContain('Undo step');
    expect(stepControlView(state,'en')).not.toMatch(/data-undo-approach[^>]*\bdisabled\b/);
    expect(applyCombatInput(state,{kind:'undo-approach'})).toBe(true);
    expect(JSON.stringify(state)).toBe(before);
  });
  it('两敌保留全部有效瞄点，方向键可正反向起选并循环，确认前不改变生命或行动',()=>{
    const state=duel(true);
    expect(applyCombatInput(state,{kind:'approach',index:0,cardId:'shove',pos:landing})).toBe(true);
    const before=JSON.stringify(state),plan=battleTargets(state,0);
    expect(plan.legal).toHaveLength(2);
    expect(defaultAim(plan)).toBeUndefined();
    const first=cycleAim(plan,undefined,false)!,last=cycleAim(plan,undefined,true)!;
    expect(first.pos).not.toEqual(last.pos);
    expect(cycleAim(plan,last,false)).toEqual(first);
    expect(cycleAim(plan,first,true)).toEqual(last);
    expect(JSON.stringify(state)).toBe(before);
  });
  it('真实牌的施法格与青格重合时可切换两种动作，并始终可使用方向步移',()=>{
    const state=createCombat(17);
    state.hand=[allCards.find(c=>c.id==='wick')!];
    const plan=battleTargets(state,0),overlap={x:1,y:0};
    expect(plan.overlaps).toBe(true);
    expect(tileAim(plan,overlap)?.kind).toBe('step');
    expect(tileAim(plan,overlap,false,true)?.kind).toBe('cast');
    expect(tileAim(plan,overlap,true,true)?.kind).toBe('step');
    expect(previewCardPlay(state,0,overlap)).toBeDefined();
  });
  it('推荐命中格只决定自动瞄准，点击与键盘仍能选择每个合法地格',()=>{
    const state=createCombat(17);
    state.hand=[allCards.find(c=>c.id==='wick')!];
    expect(applyCombatInput(state,{kind:'approach',index:0,cardId:'wick',pos:{x:1,y:0}})).toBe(true);
    const plan=battleTargets(state,0),targets=validTargets(state,0);
    expect(plan.legal).toEqual(targets);
    expect(plan.recommended.length).toBeLessThan(targets.length);
    const blank=targets.find(p=>!plan.recommended.some(hit=>samePos(p,hit)))!;
    expect(tileAim(plan,blank)).toEqual({kind:'cast',pos:blank});
    const order=[];
    let aim=defaultAim(plan);
    for(let n=0;n<targets.length;n++){
      aim=cycleAim(plan,aim,false)!;
      order.push(aim.pos);
    }
    expect(order).toHaveLength(targets.length);
    expect(order).toEqual(expect.arrayContaining(targets));
    expect(previewCardPlay(state,0,blank)).toBeDefined();
  });
  it('普通选牌允许用鼠标检查射程外目标，普通方向步移不能触发撤步',()=>{
    const state=duel();
    expect(defaultAim(battleTargets(state,0))?.kind).toBe('outside');
    expect(applyCombatInput(state,{kind:'step',pos:{x:1,y:0}})).toBe(true);
    expect(battleTargets(state,0).pending).toBe(false);
    expect(applyCombatInput(state,{kind:'undo-approach'})).toBe(false);
  });
});
