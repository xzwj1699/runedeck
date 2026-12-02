import { revealBattleBoard } from './battleViewport';
import type { CombatState } from '../engine/combat/state';
import type { TurnFrame } from '../engine/combat/turnSequence';
import type { CombatEvent } from '../engine/types';
import { clearBossFeedback,presentBossFeedback } from './bossFeedback';
import { clearCombo } from './combo';
import type { Lang } from './i18n';
import { cancelMotion,captureMotion,playMotion,type MotionSnapshot } from './motion';
import { clearBeat,showBeat,showImpactSkip,showResult,showSummary } from './playbackView';
import { eventSounds,type createPresentation } from './presentation';
import type { BattleResult } from './turnReport';

type Presentation=ReturnType<typeof createPresentation>;
export interface PlaybackHost {
  lang():Lang;
  state():CombatState|undefined;
  inPanel():boolean;
  presentation:Pick<Presentation,'combo'|'reduced'> & {
    prefs:Pick<Presentation['prefs'],'reduceMotion'>;
    audio:Pick<Presentation['audio'],'play'|'stopEffects'>;
  };
  afterAction(redraw?:boolean):void;
  renderFrame(state:CombatState):void;
  continueResult():void;
  terminal?(state:CombatState):BattleResult|undefined;
  continueLabel?(state:CombatState):string;
  turnsPlayed?(state:CombatState):number;
}
interface Play {
  state:CombatState;
  initial?:CombatState;
  events:CombatEvent[];
  snapshot?:MotionSnapshot;
  frames:TurnFrame[];
}
export const ENEMY_BEAT_MS=250, FINISH_MS=650;
export function createBattlePlayback(root:HTMLElement,host:PlaybackHost){
  type Phase='idle'|'enemy'|'impact'|'result';
  let phase:Phase='idle', active:Play|undefined, timer:ReturnType<typeof setTimeout>|undefined;
  let frames:TurnFrame[]=[], index=0, report:TurnFrame[]=[], result:BattleResult|undefined;
  let painting=false, terminalPainted=false, reportOwner:CombatState|undefined;
  const soundTimers=new Set<ReturnType<typeof setTimeout>>();
  function stopSounds(){for(const t of soundTimers) clearTimeout(t);soundTimers.clear();host.presentation.audio.stopEffects();}
  const terminal=(s:CombatState)=>host.terminal?host.terminal(s):s.outcome==='active'?undefined:s.outcome;
  const busy=()=>phase!=='idle';
  const stopClock=()=>{clearTimeout(timer);timer=undefined;};
  function fx(state:CombatState,events:CombatEvent[],snapshot?:MotionSnapshot,mode:'normal'|'beat'|'final'='normal',paintSettled?:()=>void){
    host.presentation.combo(state,events,host.lang());
    eventSounds(events,state.units).forEach((cue,i)=>{
      if(mode!=='final' || !i){host.presentation.audio.play(cue);return;}
      const t=setTimeout(()=>{soundTimers.delete(t);host.presentation.audio.play(cue);},Math.min(270,i*40));
      soundTimers.add(t);
    });
    if(snapshot) playMotion(snapshot,events,host.lang(),host.presentation.prefs.reduceMotion,mode,paintSettled);
    else paintSettled?.();
    presentBossFeedback(root,events,host.lang(),host.presentation.reduced());
  }
  function paintState(state:CombatState) {
    painting=true;
    try {host.renderFrame(state);} finally {painting=false;}
  }
  function paintTerminal(state:CombatState){paintState(state);terminalPainted=true;}
  function refreshPresentation(){
    if(painting) return;
    if(phase==='enemy' && frames[index]) {paintState(frames[index].state);showBeat(root,frames[index],host.lang(),index+1,frames.length);}
    else if(phase==='impact') showImpactSkip(root,host.lang());
    else if(phase==='result' && active && result) showResult(root,active.state,result,host.lang(),host.continueLabel?.(active.state),!host.inPanel(),host.turnsPlayed?.(active.state)??active.state.turn);
    else if(report.length && host.state()===reportOwner) showSummary(root,report,host.lang());
  }
  function reveal(){
    if(!active || !result) return;
    stopClock();
    phase='result';
    if(!terminalPainted) paintTerminal(active.state);
    refreshPresentation();
  }
  function finishImpact(immediate=false){
    if(!active || !result) return;
    phase='impact';
    host.presentation.audio.play(result==='victory'?'victory':'defeat');
    if(immediate || host.presentation.reduced()){reveal();return;}
    showImpactSkip(root,host.lang());
    timer=setTimeout(reveal,FINISH_MS);
  }
  function finishTurn(skipped:boolean){
    if(!active) return;
    const play=active;
    report=play.frames;reportOwner=play.state;
    const opening=report.at(-1);
    const fresh=!skipped && opening?.stage==='opening'?play.state.log.slice(opening.start):undefined;
    const before=report.at(-2)?.state??play.initial;
    const snapshot=fresh && before && !host.presentation.reduced()?captureMotion(root,before):undefined;
    if(skipped) cancelMotion();
    if(result){
      if(fresh) fx(play.state,fresh,snapshot,'final',()=>paintTerminal(play.state));
      finishImpact(skipped);
      return;
    }
    phase='idle';
    active=undefined;
    clearBeat(root);
    const returnControl=()=>{
      if(host.inPanel()) paintState(play.state);else host.afterAction();
      refreshPresentation();
    };
    if(fresh) fx(play.state,fresh,snapshot,'normal',returnControl);
    else returnControl();
  }
  function beat(){
    if(!active) return;
    const frame=frames[index];
    if(!frame){finishTurn(false);return;}
    phase='enemy';
    const rawIndex=active.frames.indexOf(frame);
    const before=active.frames[rawIndex-1]?.state??active.initial;
    const lastHit=!!result && frame===active.frames.at(-1);
    const snapshot=before?captureMotion(root,before):undefined;
    const placeFrame=()=>{
      if(lastHit) paintTerminal(frame.state);else paintState(frame.state);
      showBeat(root,frame,host.lang(),index+1,frames.length,index===0 && !host.inPanel());
    };
    fx(frame.state,frame.state.log.slice(frame.start),snapshot,lastHit?'final':'beat',placeFrame);
    if(lastHit){finishImpact();return;}
    timer=setTimeout(()=>{index++;beat();},ENEMY_BEAT_MS);
  }
  function cancelPresentation(){
    stopClock();
    phase='idle';active=undefined;result=undefined;frames=[];report=[];reportOwner=undefined;
    clearBeat(root);cancelMotion();clearBossFeedback();clearCombo();stopSounds();
  }
  function skip():boolean {
    if(!busy()) return false;
    stopClock();
    if(phase==='enemy'){
      cancelMotion();clearBossFeedback();clearCombo();stopSounds();
      finishTurn(true);
    } else {
      cancelPresentation();
      host.continueResult();
    }
    return true;
  }
  function start(play:Play):boolean {
    frames=[];report=[];reportOwner=undefined;terminalPainted=false;
    result=terminal(play.state);
    if(!result && !play.frames.length) return false;
    active=play;
    index=0;
    host.afterAction(false);
    // A hand or footer below the fold can trigger combat. Move the board into view before the first visual cue.
    const delta=host.inPanel()?0:revealBattleBoard(root);
    if(delta && play.snapshot?.source){
      const source=play.snapshot.source;
      play.snapshot={...play.snapshot,source:{x:source.x,y:Math.max(0,Math.min(window.innerHeight,source.y-delta))}};
    }
    if(play.frames.length){
      frames=play.frames.filter(f=>f.stage==='enemy' || (f.stage==='closing' && f.state.log.length>f.start));
      if(host.presentation.reduced()){
        fx(play.state,play.events);
        finishTurn(true);
      } else beat();
    } else {
      fx(play.state,play.events,play.snapshot,'final',()=>paintTerminal(play.state));
      finishImpact();
    }
    return true;
  }
  function restoreResult(state:CombatState){
    const outcome=terminal(state);
    if(!outcome) return;
    cancelPresentation();
    active={state,events:[],frames:[]};result=outcome;phase='result';
    refreshPresentation();
  }
  function settleImmediately(){
    if(phase==='enemy'){stopClock();finishTurn(true);}
    else if(phase==='impact'){cancelMotion();reveal();}
  }
  return {busy,skip,cancelPresentation,restoreResult,refreshPresentation,start,fx,settleImmediately};
}
