import { describe,expect,it } from 'vitest';
import { commitPuzzle,startPuzzle,puzzleResult } from '../engine/puzzles/session';
import { createCombat } from '../engine/combat/state';
import type { TurnFrame } from '../engine/combat/turnSequence';
import type { CombatEvent } from '../engine/types';
import { eventSounds } from './presentation';
import { motionCues } from './motion';
import { actionReport, battleHighlights, beatReport,friendlyTargets,resultMarkup,turnSummary } from './turnReport';

describe('battle reports from committed events',()=>{
  it('shows the peak within a single turn and counts breaks and reactions in the saved log',()=>{
    const s=createCombat(),log:CombatEvent[]=[{kind:'turn',amount:1},{kind:'collision'},{kind:'reaction',detail:'MELT'},
      {kind:'boss',detail:'cut-laser'},{kind:'turn',amount:2},{kind:'reaction',detail:'MELT'},{kind:'afterimage',detail:'strike'}];
    s.log=log;s.turn=2;
    expect(battleHighlights(log).best).toBe(3);
    for(const text of ['胜利','最高连击 ×3','回合 2','融化 ×2','切断星轨','领取战利品']) expect(resultMarkup(s,'victory','zh')).toContain(text);
    expect(resultMarkup(s,'defeat','en')).toContain('View results');
    expect(resultMarkup(s,'defeat','zh','重试 & 结算')).toContain('重试 &amp; 结算');
  });
  it('reports one spent turn for a real failed one-turn challenge despite the engine already opening turn two',()=>{
    const puzzle=startPuzzle('p01');
    expect(commitPuzzle(puzzle,{kind:'end'})).toBe(true);
    expect(puzzleResult(puzzle)).toBe('failed');
    expect(puzzle.state.turn).toBe(2);
    expect(resultMarkup(puzzle.state,'defeat','zh','查看结算',1)).toContain('回合 1 ·');
    expect(resultMarkup(puzzle.state,'defeat','en')).toContain('Turns 2 ·');
  });
  it('distinguishes enemy damage due to a reflected attack, a direct friendly hit, and effects with no intent',()=>{
    const s=createCombat(),[hero,caster,target]=s.units;
    s.log=[{kind:'damage',unitId:caster.id,amount:3},{kind:'intent',unitId:caster.id,detail:'line'},
      {kind:'damage',unitId:target.id,amount:4},{kind:'damage',unitId:caster.id,amount:2},{kind:'move',unitId:hero.id,to:{x:1,y:2}}];
    const f:TurnFrame={stage:'enemy',state:s,start:0,actor:{id:caster.id,from:caster.pos,name:caster.name,intent:caster.intent,targets:[target.pos]}};
    expect(friendlyTargets(f)).toEqual([target.id]);
    expect(beatReport(f,'zh')).toContain('误伤 '+target.name.zh+' −4 HP');
    expect(beatReport(f,'en')).toContain('→ B3');
    expect(turnSummary([f],'zh')).toContain('data-enemy-summary open');
    expect(friendlyTargets({...f,start:2})).toEqual([]);
    const playLog:CombatEvent[]=[{kind:'damage',unitId:target.id,amount:7},{kind:'status',unitId:target.id,detail:'poison',amount:2},{kind:'death',unitId:target.id},{kind:'draw',amount:1}];
    expect(actionReport(s,playLog,'铆钉射击 → D2','zh')).toBe('刚刚 · 铆钉射击 → D2：'+target.name.zh+' −7 HP · '+target.name.zh+' 中毒 +2 · 击倒 '+target.name.zh+' · 抽牌 +1');
    expect(actionReport(s,playLog,'Rivet Shot → D2','en')).toContain('Defeated '+target.name.en);
  });
  it('gives lethal bosses their own procedural shatter, synthesizes shadow strikes and ignores ordinary deaths',()=>{
    const s=createCombat(),boss=s.units[1];boss.boss=true;
    const death:CombatEvent={kind:'death',unitId:boss.id,to:boss.pos};
    const events:CombatEvent[]=[{kind:'afterimage',detail:'strike',from:{x:3,y:0},to:boss.pos},death];
    expect(motionCues(events,s.units,false).map(c=>c.kind)).toEqual(['afterimage','boss-death']);
    expect(eventSounds(events,s.units)).toEqual(['shadow-strike','boss-shatter']);
    expect(motionCues(events,s.units,true)).toEqual([]);
    boss.boss=false;
    expect(motionCues([death],s.units,false)).toEqual([]);
    expect(eventSounds([death],s.units)).toEqual([]);
  });
});
