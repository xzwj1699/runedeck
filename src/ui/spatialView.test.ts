import { describe, expect, it } from 'vitest';
import { allCards } from '../engine/cards/catalog';
import { vanguardCards } from '../engine/cards/vanguard';
import { freeStep, previewFreeStep } from '../engine/combat/freeStep';
import { previewCardPlay } from '../engine/combat/preview';
import { createCombat, getHero } from '../engine/combat/state';
import { battleTargets, tileAim } from './battleControls';
import { handView } from './handView';
import { previewView } from './previewView';
import { outOfRangeText, rangeBadge, stepControlView, stepSummary } from './spatialView';

function duel() {
  const state=createCombat(17);
  state.units=state.units.filter(u=>u.kind==='hero'||u.templateId==='raider');
  state.hand=[vanguardCards.find(c=>c.id==='strike')!];
  return state;
}
describe('spatial combat controls',()=>{
  it('allows inspecting a melee card with no direct hit and marks the exact step which enables it',()=>{
    const state=duel(),enemy=state.units[1],card=state.hand[0];
    const plan=battleTargets(state,0);
    expect(plan.legal).toEqual([]);
    expect(plan.outside).toContainEqual(enemy.pos);
    expect(tileAim(plan,enemy.pos)).toEqual({kind:'outside',pos:enemy.pos});
    expect(outOfRangeText(state,enemy.pos,'zh')).toBe('超出射程（当前距离 2）');
    const rowCard={...card,range:'HERO_ROW' as const};
    expect(outOfRangeText(state,{x:enemy.pos.x,y:0},'zh',rowCard)).toBe('不在同一横行');
    state.units.push({...enemy,id:'blocker',kind:'construct',name:{zh:'符文炮台',en:'Glimmer Turret'},pos:{x:2,y:1}});
    expect(outOfRangeText(state,enemy.pos,'zh',rowCard)).toBe('被 C2 的符文炮台阻挡视线');
    expect(outOfRangeText(state,enemy.pos,'en',rowCard)).toBe('Blocked by Glimmer Turret at C2');
    state.units.pop();
    const approach=plan.enables.find(s=>s.targets.some(p=>p.x===enemy.pos.x&&p.y===enemy.pos.y))!;
    expect(approach.step).toEqual({x:2,y:1});
    expect(tileAim(plan,approach.step)?.kind).toBe('step');
    expect(freeStep(state,approach.step)).toBe(true);
    expect(state.hand[0]).toBe(card);
    expect(tileAim(battleTargets(state,0),enemy.pos)?.kind).toBe('cast');
  });
  it('distinguishes casting onto an adjacent tile from deliberately stepping onto that same tile',()=>{
    const state=duel();
    state.hand=[{...state.hand[0],range:'MELEE',targeting:'ANY_TILE'}];
    const plan=battleTargets(state,0),pos={x:1,y:0};
    expect(tileAim(plan,pos)?.kind).toBe('cast');
    expect(tileAim(plan,pos,true)?.kind).toBe('step');
    expect(stepControlView(state,'en')).toContain('data-step-direction="up"');
  });
  it('previews landing terrain, traps and avoided intents in both languages without spending a step',()=>{
    const state=duel(),pos={x:1,y:0},hero=getHero(state);
    state.tiles[1]='SPIKE';
    const preview=previewFreeStep(state,pos)!;
    expect(preview.threatsBefore).toContain(state.units[1].id);
    expect(stepSummary(state,preview,'en')).toContain('Evade intent');
    expect(stepSummary(state,preview,'zh')).toContain('尖刺');
    expect(previewView(state,preview,'zh').summary).toContain(hero.hp+'→'+(hero.hp-5));
    expect(stepControlView(state,'en')).toContain('1/1');
  });
  it('renders a localized range badge for every card and reports the rear attack bonus with the actual HP delta',()=>{
    for(const lang of ['zh','en'] as const) for(const card of allCards) {
      expect(handView([card],9,lang)).toContain(rangeBadge(card,lang));
    }
    const state=duel(),enemy=state.units[1];
    getHero(state).pos={x:4,y:1};
    const preview=previewCardPlay(state,0,enemy.pos)!;
    expect(previewView(state,preview,'zh').summary).toContain('背刺 +30%');
    const damage=preview.units.find(u=>u.id===enemy.id)!.hpDelta;
    expect(previewView(state,preview,'en').summary).toContain(enemy.hp+'→'+(enemy.hp+damage));
  });
});
