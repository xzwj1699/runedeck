import { describe,expect,it } from 'vitest';
import { chronobladeCards } from '../engine/cards/chronoblade';
import { copyCard } from '../engine/cards/types';
import { fuseCards } from '../engine/cards/fusion';
import { placeAfterimage } from '../engine/combat/afterimage';
import { freeStep,previewFreeStep } from '../engine/combat/freeStep';
import { previewCardPlay } from '../engine/combat/preview';
import { playCard } from '../engine/combat/resolver';
import { cloneCombat,createCombat,getHero } from '../engine/combat/state';
import { createProfile } from '../engine/meta/profile';
import { heroCatalog } from '../engine/heroes';
import { setTerrain } from '../engine/terrain';
import type { Pos,Unit } from '../engine/types';
import { afterimagePanel,rewindUnavailable } from './afterimageView';
import { battleTargets,tileAim } from './battleControls';
import { boardView } from './boardView';
import { codexView } from './codexView';
import { handView } from './handView';
import { heroView } from './heroView';
import { motionCues } from './motion';
import { previewView } from './previewView';
import { fusedValues } from './resonanceView';
import { tokenArt } from './runes';

const at=(x:number,y=1):Pos=>({x,y});
const card=(id:string)=>copyCard(chronobladeCards.find(c=>c.id===id)!);
function battle() {
  const def=heroCatalog.chronoblade;
  const hero:Unit={id:'hero',templateId:def.id,name:def.name,kind:'hero',hp:def.maxHp,maxHp:def.maxHp,block:0,pos:at(1)};
  const enemy:Unit={id:'enemy',templateId:'raider',name:{zh:'测试敌人',en:'Target'},kind:'enemy',hp:100,maxHp:100,block:0,pos:at(3)};
  return createCombat(17,{hero,enemies:[enemy],relics:[def.starterRelic]});
}
describe('Chronoblade interface',()=>{
  it('offers a 60-HP native fourth radio, the genuine starter relic, ten-card loadout and rule in both languages',()=>{
    for(const lang of ['zh','en'] as const){
      const hero=heroView('chronoblade',lang);
      expect(hero.match(/type="radio"/g)).toHaveLength(4);
      expect(hero).toContain('data-hero="chronoblade" checked');
      expect(hero).toContain(lang==='zh'?'折光沙漏':'Refracting Hourglass');
      expect(hero).toContain(lang==='zh'?'初始牌组 · 10':'Starting deck · 10');
      expect(hero).toContain(lang==='zh'?'残影与回溯':'Afterimages and rewind');
      expect(hero).toContain(tokenArt('chronoblade',true));
      expect(handView([card('split-second-cut')],3,lang)).toContain('data-school="chronoblade"');
    }
  });
  it('collects all 36 cards under their bilingual school, lists the relic, and spells out both fusion steps',()=>{
    for(const [lang,query] of [['zh','Chronoblade'],['en','时序影刃']] as const){
      const library=codexView(createProfile(),lang,'codex',query,'card');
      expect(library.match(/data-school="chronoblade"/g)).toHaveLength(36);
      expect(library).toContain('data-entry="card:split-second-cut"');
      expect(codexView(createProfile(),lang,'codex','refracting-hourglass','relic')).toContain('data-entry="relic:refracting-hourglass"');
      const fused=fuseCards(card('rewind-guard'),card('inscribe-moment'));
      const labels=fusedValues(fused,lang);
      expect(labels).toContain(lang==='zh'?'留影':'place an afterimage');
      expect(labels).toContain(lang==='zh'?'回溯':'Rewind');
    }
  });
  it('shows the exact mark before a free step, keeps it after the real step, and numbers marks oldest first',()=>{
    const state=battle(),to=at(2);
    const forecast=previewFreeStep(state,to)!;
    expect(boardView(state,'zh')).not.toContain('data-afterimage-cell');
    expect(previewView(state,forecast,'zh').summary).toContain('留影 B2');
    freeStep(state,to);
    const hero=getHero(state);
    expect(hero.pos).toEqual(to);
    expect(boardView(state,'zh')).toContain('data-cell="6" data-afterimage-cell="1"');
    expect(afterimagePanel(state,'en')).toContain('spent this turn');
    expect(afterimagePanel(state,'zh')).toContain('data-afterimage-result');
    placeAfterimage(state,to);
    const occupied=boardView(state,'en');
    expect(occupied).toContain('data-cell="7" data-afterimage-cell="2"');
    expect(occupied).toContain('Afterimage 2');
    expect(occupied).toContain('data-unit="hero"');
    placeAfterimage(state,at(1));
    expect(boardView(state,'zh')).toContain('data-cell="6" data-afterimage-cell="2"');
  });
  it('separates landed and missed repeats on the board while retaining exact total HP and actual-action feedback',()=>{
    const state=battle();
    placeAfterimage(state,at(0,0));
    placeAfterimage(state,at(4));
    state.hand=[card('split-second-cut')];
    const previous=cloneCombat(state),preview=previewCardPlay(state,0,at(3))!;
    const view=previewView(state,preview,'en');
    expect(state).toEqual(previous);
    expect(view.summary).toContain('Afterimage repeat misses A1→D2');
    expect(view.summary).toContain('Afterimage repeat E2→D2 · Target HP -7');
    expect(view.summary).toContain('Outside the image’s range');
    expect(view.summary).toContain('Backstab +30%');
    expect(view.summary).toContain('Target HP 100→87');
    expect(view.summary).toContain('Afterimages left 0');
    expect(view.trajectories).toContain('data-afterimage-path="strike"');
    expect(view.trajectories).toContain('data-afterimage-path="miss"');
    expect(playCard(state,0,at(3))).toBe(true);
    expect(afterimagePanel(state,'zh')).toContain('残影复刻 E2→D2');
    expect(boardView(state,'en')).not.toContain('data-afterimage-cell');
    expect(motionCues(preview.events,previous.units,false).filter(e=>e.kind==='afterimage')).toHaveLength(2);
    expect(motionCues(preview.events,previous.units,true)).toHaveLength(0);
  });
  it('distinguishes an obstructed shot from an image with no live target',()=>{
    const state=battle(),hero=getHero(state),foe=state.units[1];
    hero.pos=at(0,2);foe.pos=at(3,2);
    state.units.push({...foe,id:'blocker',pos:at(3,1)});
    placeAfterimage(state,at(3,0));
    state.hand=[card('minute-needle')];
    const blocked=previewView(state,previewCardPlay(state,0,foe.pos)!,'en');
    expect(blocked.summary).toContain('Line of sight blocked');
    foe.hp=1;
    const defeated=previewView(state,previewCardPlay(state,0,foe.pos)!,'zh');
    expect(defeated.summary).toContain('没有存活目标');
  });
  it('cycles only legal rewind squares, advertises the occupied mark and previews real landing damage and Block',()=>{
    const state=battle();
    placeAfterimage(state,at(2));placeAfterimage(state,at(3));
    setTerrain(state,at(2),'SPIKE');
    state.hand=[card('rewind-guard')];
    const plan=battleTargets(state,0),chosen=at(2);
    expect(plan.outside).toEqual([]);
    expect(plan.legal).toEqual([chosen]);
    expect(tileAim(plan,chosen)).toEqual({kind:'cast',pos:chosen});
    expect(rewindUnavailable(state,'en',state.hand[0])).toContain('D2 · Occupied · Target');
    const preview=previewCardPlay(state,0,chosen)!;
    const exact=previewView(state,preview,'zh');
    expect(exact.summary).toContain('回溯 B2→C2');
    expect(exact.summary).toContain('生命 62→57');
    expect(exact.summary).toContain('格挡 0→4');
    expect(exact.trajectories).toContain('data-afterimage-path="rewind"');
    playCard(state,0,chosen);
    expect(getHero(state).hp).toBe(57);
    expect(afterimagePanel(state,'en')).toContain('Rewind B2→C2');
    expect(boardView(state,'zh')).toContain('data-unit="hero" data-hp="57"');
  });
});
