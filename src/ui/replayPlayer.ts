import './replay.css';
import { clearCombo } from './combo';
import { exportReplay, frameAt, importReplay, type BattleReplay } from '../engine/replay/recording';
import { currentFrame,replayBody, type ReplayViewState } from './replayView';
import type { Highlight } from './replayShelf';
import { captureMotion, cancelMotion, playMotion } from './motion';
import { approachSound,eventSounds, type createPresentation } from './presentation';
import type { Lang } from './i18n';

export function createReplayPlayer(root:HTMLElement,lang:()=>Lang,list:()=>Highlight[],unsaved:()=>boolean,
  presentation:ReturnType<typeof createPresentation>){
  const view:ReplayViewState={cursor:0,speed:1,playing:false,code:'',error:false};
  let timer:number|undefined;
  const dialog=()=>root.querySelector<HTMLDialogElement>('[data-replay-view]');
  const body=()=>replayBody(view,list(),lang(),unsaved());
  function pause() {
    window.clearTimeout(timer);
    view.playing=false;
  }
  function draw(focus?:string,frameOnly=false) {
    const shell=dialog();
    if(!shell) return;
    const scroll=shell.scrollTop;
    const position=frameOnly && shell.querySelector('.replay-position');
    if(position) position.outerHTML=currentFrame(view,lang());
    else shell.innerHTML=body();
    if(focus) {
      const preferred=shell.querySelector<HTMLElement>(focus);
      const target=preferred?.matches(':disabled') ? shell.querySelector<HTMLElement>('[data-replay-play]') : preferred;
      target?.focus({preventScroll:true});
    }
    shell.scrollTop=scroll;
  }
  function select(record?:BattleReplay) {
    pause();clearCombo();view.record=record;view.cursor=0;view.frame=record && frameAt(record,0);
    view.previous=undefined;view.error=false;view.code='';
  }
  function seek(cursor:number) {
    const r=view.record;
    if(!r || cursor<0 || cursor>r.actions.length) return;
    view.previous=cursor===0 ? undefined : cursor===view.cursor+1 ? view.frame : frameAt(r,cursor-1);
    view.frame=frameAt(r,cursor);
    view.cursor=cursor;
  }
  function forward(focus?:string) {
    const shell=dialog(),from=view.frame,record=view.record;
    if(!shell || !from || !record || view.cursor>=record.actions.length) return;
    const snapshot=presentation.reduced()?undefined:captureMotion(shell,from);
    seek(view.cursor+1);
    if(view.cursor>=record.actions.length) pause();
    draw(focus,true);
    const events=view.frame!.log.slice(from.log.length);
    presentation.combo(view.frame!,events,lang());
    const step=approachSound(record.actions[view.cursor-1].kind);
    if(step) presentation.audio.play(step);
    for(const cue of eventSounds(events,view.frame!.units)) presentation.audio.play(cue);
    if(snapshot) playMotion(snapshot,events,lang(),presentation.prefs.reduceMotion);
  }
  function schedule() {
    window.clearTimeout(timer);
    timer=window.setTimeout(()=>{
      if(!dialog() || !view.playing){pause();return;}
      const active=document.activeElement;
      const transport=['play','speed','prev','next','reset'].map(action=>'[data-replay-'+action+']');
      forward(transport.find(selector=>active?.matches(selector)));
      if(view.playing) schedule();
    },1000/view.speed);
  }
  function click(control:HTMLButtonElement) {
    const d=control.dataset;
    if(d.replayEntry!==undefined){select(list()[Number(d.replayEntry)]?.record);draw('[data-replay-entry="'+Number(d.replayEntry)+'"]');}
    if('replayNext' in d || 'replayPrev' in d || 'replayReset' in d){
      pause();
      if('replayNext' in d) forward('[data-replay-next]');
      else {
        clearCombo();cancelMotion();
        seek('replayPrev' in d?view.cursor-1:0);
        draw('replayPrev' in d?'[data-replay-prev]':'[data-replay-reset]');
      }
    }
    if('replayPlay' in d && view.record) {
      if(view.playing) pause();
      else {if(view.cursor===view.record.actions.length) seek(0);view.playing=true;schedule();}
      draw('[data-replay-play]');
    }
    if('replayExport' in d && view.record) {
      pause();view.code=exportReplay(view.record);view.error=false;draw('[data-replay-code]');
      dialog()?.querySelector<HTMLTextAreaElement>('[data-replay-code]')?.select();
    }
    if('replayImport' in d) {
      pause();const imported=importReplay(view.code);
      if(imported) select(imported);else view.error=true;
      draw(imported?'[data-replay-next]':'[data-replay-code]');
    }
  }
  function pauseForEditing() {
    if(!view.playing) return;
    pause(); draw(undefined,true);
  }
  root.addEventListener('focusin',e=>{
    if(e.target instanceof HTMLTextAreaElement && e.target.matches('[data-replay-code]')) pauseForEditing();
  });
  root.addEventListener('input',e=>{
    if(e.target instanceof HTMLTextAreaElement && e.target.matches('[data-replay-code]')){
      pauseForEditing();
      view.code=e.target.value;
    }
  });
  root.addEventListener('change',e=>{
    if(e.target instanceof HTMLSelectElement && e.target.matches('[data-replay-speed]')){
      const n=Number(e.target.value);
      if([1,2,4].includes(n)) view.speed=n;
      if(view.playing) schedule();
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden && view.playing){pause();draw(undefined,true);}});
  window.addEventListener('pagehide',pause);
  return {
    open(){select(list()[0]?.record);},
    markup:()=>`<dialog data-replay-view class="pile-dialog replay-dialog" aria-labelledby="replay-title">${body()}</dialog>`,
    click,pause,
    keyboard(e:KeyboardEvent){
      if(e.target instanceof Element && e.target.matches('textarea,select,input')) return;
      if(e.key!=='ArrowRight' && e.key!=='ArrowLeft')return;
      e.preventDefault();pause();
      if(e.key==='ArrowRight') forward('[data-replay-next]');
      else {clearCombo();cancelMotion();seek(view.cursor-1);draw('[data-replay-prev]');}
    }
  };
}
