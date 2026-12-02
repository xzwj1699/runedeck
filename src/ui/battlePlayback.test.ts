import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {applyCombatInput} from '../engine/combat/input';
import {cloneCombat,createCombat} from '../engine/combat/state';
import type {TurnFrame} from '../engine/combat/turnSequence';
import {createBattlePlayback,ENEMY_BEAT_MS,FINISH_MS} from './battlePlayback';
import {friendlyTargets} from './turnReport';
import {playMotion} from './motion';
import {showBeat,showResult,showSummary} from './playbackView';

vi.mock('./battleViewport',()=>({revealBattleBoard:vi.fn(()=>0)}));
vi.mock('./motion',()=>({cancelMotion:vi.fn(),captureMotion:vi.fn(()=>({units:[]})),playMotion:vi.fn((...args:Parameters<typeof playMotion>)=>args[5]?.())}));
vi.mock('./combo',async importOriginal=>({...await importOriginal<typeof import('./combo')>(),clearCombo:vi.fn()}));
vi.mock('./bossFeedback',async importOriginal=>({...await importOriginal<typeof import('./bossFeedback')>(),clearBossFeedback:vi.fn(),presentBossFeedback:vi.fn()}));
vi.mock('./playbackView',()=>({clearBeat:vi.fn(),showBeat:vi.fn(),showImpactSkip:vi.fn(),showResult:vi.fn(),showSummary:vi.fn()}));

function setup(reduced=false){
  const state=createCombat(7),initial=cloneCombat(state);
  const root={} as HTMLElement;
  let panel=false;
  const host={state:()=>state,lang:()=> 'zh' as const,inPanel:()=>panel,afterAction:vi.fn(),renderFrame:vi.fn(),continueResult:vi.fn(),
    presentation:{prefs:{reduceMotion:reduced},reduced:()=>reduced,combo:vi.fn(),audio:{play:vi.fn(),stopEffects:vi.fn()}}};
  const player=createBattlePlayback(root,host);
  function end(){
    const opening=cloneCombat(state),frames:TurnFrame[]=[];
    expect(applyCombatInput(state,{kind:'end'},f=>frames.push(f))).toBe(true);
    const finalBytes=JSON.stringify(state);
    expect(player.start({state,initial:opening,frames,events:state.log.slice(opening.log.length)})).toBe(true);
    return {frames,finalBytes};
  }
  function lethal(){
    state.outcome='victory';
    const events=[{kind:'play' as const},{kind:'damage' as const,unitId:state.units[1].id,amount:4},
      {kind:'reaction' as const,detail:'MELT'}];
    state.log.push(...events);
    player.start({state,events,frames:[],snapshot:{root,units:initial.units}});
  }
  return {root,host,player,initial,state,end,lethal,openPanel:()=>{panel=true;}};
}
describe('single-commit battle presentation',()=>{
  beforeEach(()=>{vi.useFakeTimers();vi.clearAllMocks();});
  afterEach(()=>vi.useRealTimers());
  it('starts the full lethal motion in the mounted arena before painting the terminal board; manual claim follows 650ms later',()=>{
    const x=setup();x.lethal();
    expect(x.host.afterAction).toHaveBeenCalledWith(false);
    expect(playMotion).toHaveBeenCalledTimes(1);
    expect(vi.mocked(playMotion).mock.invocationCallOrder[0]).toBeLessThan(x.host.renderFrame.mock.invocationCallOrder[0]);
    expect(x.host.presentation.audio.play).toHaveBeenCalledWith('victory');
    vi.advanceTimersByTime(FINISH_MS-1);
    expect(showResult).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(showResult).toHaveBeenCalledWith(x.root,x.state,'victory','zh',undefined,true,x.state.turn);
    expect(x.host.continueResult).not.toHaveBeenCalled();
    expect(x.host.renderFrame).toHaveBeenCalledTimes(1);
    expect(x.player.skip()).toBe(true);
    expect(x.player.skip()).toBe(false);
    expect(x.host.continueResult).toHaveBeenCalledTimes(1);
  });
  it('allows immediate continuation during the impact, cancels scheduled sounds, and cannot reopen or claim twice',()=>{
    const x=setup();x.lethal();
    expect(x.player.skip()).toBe(true);
    const soundCount=x.host.presentation.audio.play.mock.calls.length;
    vi.runAllTimers();
    expect(x.host.presentation.audio.play).toHaveBeenCalledTimes(soundCount);
    expect(showResult).not.toHaveBeenCalled();
    expect(x.host.continueResult).toHaveBeenCalledTimes(1);
    expect(x.player.busy()).toBe(false);
  });
  it('shows the actual successive states one enemy per quarter second and retains the final action report',()=>{
    const x=setup(),{frames,finalBytes}=x.end();
    const enemies=frames.filter(f=>f.stage==='enemy');
    expect(enemies.length).toBeGreaterThan(1);
    const current=()=>vi.mocked(showBeat).mock.calls.at(-1)?.[1].actor?.id;
    expect(current()).toBe(enemies[0].actor?.id);
    vi.advanceTimersByTime(ENEMY_BEAT_MS-1);
    expect(current()).toBe(enemies[0].actor?.id);
    vi.advanceTimersByTime(1);
    expect(current()).toBe(enemies[1].actor?.id);
    expect(x.host.renderFrame).toHaveBeenCalledWith(enemies[1].state);
    vi.runAllTimers();
    expect(x.player.busy()).toBe(false);
    expect(showSummary).toHaveBeenCalledWith(x.root,frames,'zh');
    expect(JSON.stringify(x.state)).toBe(finalBytes);
  });
  it('holds the lethal attacker and its friendly-fire sweep for at least one beat during the skippable last impact',()=>{
    const x=setup(),[hero,enemy,interceptor]=x.state.units;
    hero.hp=1;hero.pos={x:1,y:1};enemy.pos={x:4,y:1};interceptor.pos={x:3,y:1};
    enemy.intent={kind:'sweep',name:{zh:'贯穿',en:'Piercing sweep'},direction:'left',amount:12,range:5};
    const {frames}=x.end(),lethal=frames.at(-1)!;
    expect(lethal.state.outcome).toBe('defeat');
    expect(vi.mocked(showBeat).mock.calls.at(-1)?.[1]).toBe(lethal);
    expect(lethal.actor?.id).toBe(enemy.id);
    expect(lethal.actor?.targets).toContainEqual(hero.pos);
    expect(friendlyTargets(lethal)).toContain(interceptor.id);
    vi.advanceTimersByTime(ENEMY_BEAT_MS);
    expect(showResult).not.toHaveBeenCalled();
    expect(vi.mocked(showBeat).mock.calls.at(-1)?.[1]).toBe(lethal);
    expect(x.player.skip()).toBe(true);
    expect(x.host.continueResult).toHaveBeenCalledTimes(1);
    vi.runAllTimers();
    expect(showResult).not.toHaveBeenCalled();
  });
  it('skips the rest of a sequence immediately and routes neither a second end nor an outcome claim',()=>{
    const x=setup(),{frames,finalBytes}=x.end(),shown=vi.mocked(showBeat).mock.calls.length;
    expect(x.player.skip()).toBe(true);
    vi.runAllTimers();
    expect(showBeat).toHaveBeenCalledTimes(shown);
    expect(showSummary).toHaveBeenCalledWith(x.root,frames,'zh');
    expect(x.host.continueResult).not.toHaveBeenCalled();
    expect(JSON.stringify(x.state)).toBe(finalBytes);
    expect(x.player.skip()).toBe(false);
  });
  it('reduced motion renders the decision immediately, with a static enemy record or a visible result',()=>{
    const x=setup(true),{frames}=x.end();
    expect(showSummary).toHaveBeenCalledWith(x.root,frames,'zh');
    expect(showBeat).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    x.lethal();
    expect(showResult).toHaveBeenCalledWith(x.root,x.state,'victory','zh',undefined,true,x.state.turn);
    expect(x.host.continueResult).not.toHaveBeenCalled();
  });
  it('cancels pending beats on exit and restores a saved epilogue statically without stealing modal focus or replaying the horn',()=>{
    const x=setup();x.end();x.player.cancelPresentation();
    const count=x.host.renderFrame.mock.calls.length;
    vi.runAllTimers();
    expect(x.host.renderFrame).toHaveBeenCalledTimes(count);
    x.state.outcome='defeat';
    x.openPanel();
    x.player.restoreResult(x.state);
    expect(showResult).toHaveBeenCalledWith(x.root,x.state,'defeat','zh',undefined,false,x.state.turn);
    expect(x.host.presentation.audio.play).not.toHaveBeenCalledWith('defeat');
    x.player.skip();
    expect(x.host.continueResult).toHaveBeenCalledTimes(1);
  });
});
