import { revealBattleBoard } from './battleViewport';
import type { CombatState } from '../engine/combat/state';
import type { TurnFrame } from '../engine/combat/turnSequence';
import type { Lang } from './i18n';
import { escape,tr } from './i18n';
import { beatReport, friendlyTargets, resultMarkup, turnSummary, type BattleResult } from './turnReport';
import './battlePlayback.css';

export function clearBeat(root:HTMLElement):void {
  for(const node of root.querySelectorAll('[data-enemy-sequence],.enemy-beam,[data-impact-continuation],[data-battle-result],[data-enemy-summary]')) node.remove();
  for(const attr of ['data-beat-source','data-beat-target','data-beat-friendly','data-beat-actor']){
    for(const node of root.querySelectorAll('['+attr+']')) node.removeAttribute(attr);
  }
}
export function showBeat(root:HTMLElement,frame:TurnFrame,lang:Lang,index:number,count:number,focus=false):void {
  const keepFocus=root.querySelector('[data-beat-skip]')===document.activeElement;
  clearBeat(root);
  const {actor}=frame,arena=root.querySelector('.arena'),grid=arena?.querySelector('.grid');
  if(!arena || !grid) return;
  const t=tr(lang);
  const id=escape(actor?.id??frame.stage);
  arena.insertAdjacentHTML('afterbegin',`<div class="enemy-playback" data-enemy-sequence data-enemy-beat="${id}">
    <span role="status"><b>${t('敌方阶段','Enemy phase')} ${index}/${count}</b> · ${escape(beatReport(frame,lang))}</span>
    <button type="button" data-beat-skip>${t('跳过','Skip')} <kbd>↵</kbd></button></div>`);
  if(focus || keepFocus) root.querySelector<HTMLElement>('[data-beat-skip]')?.focus({preventScroll:true});
  if(!actor) return;
  const unit=frame.state.units.find(u=>u.id===actor.id);
  const cell=(p:{x:number;y:number})=>grid.querySelector('[data-cell="'+(p.y*5+p.x)+'"]');
  cell(unit?.pos??actor.from)?.setAttribute('data-beat-source','');
  for(const p of actor.targets) cell(p)?.setAttribute('data-beat-target','');
  for(const node of root.querySelectorAll<HTMLElement>('.enemy-row')) if(node.dataset.inspect===actor.id) node.setAttribute('data-beat-actor','');
  for(const id of friendlyTargets(frame)){
    const victim=frame.state.units.find(u=>u.id===id);
    if(victim) cell(victim.pos)?.setAttribute('data-beat-friendly','');
  }
  const target=actor.targets.at(-1);
  if(target && actor.intent && ['line','charge','push','sweep','paint'].includes(actor.intent.kind)){
    grid.insertAdjacentHTML('beforeend',`<svg class="enemy-beam" data-beat-ray aria-hidden="true" viewBox="0 0 500 300" preserveAspectRatio="none"><line
      x1="${actor.from.x*100+50}" y1="${actor.from.y*100+50}" x2="${target.x*100+50}" y2="${target.y*100+50}"/></svg>`);
  }
}

export function showImpactSkip(root:HTMLElement,lang:Lang):void {
  if(root.querySelector('[data-impact-continuation]')) return;
  root.querySelector('.arena')?.insertAdjacentHTML('beforeend',`<button type="button" data-impact-continuation>${tr(lang)('继续','Continue')} <kbd>↵</kbd></button>`);
}
export function showResult(root:HTMLElement,s:CombatState,result:BattleResult,lang:Lang,label?:string,focus=true,turnsPlayed=s.turn):void {
  clearBeat(root);
  const arena=root.querySelector('.arena');
  arena?.insertAdjacentHTML('beforeend',resultMarkup(s,result,lang,label,turnsPlayed));
  if(focus){
    revealBattleBoard(root);
    arena?.querySelector<HTMLElement>('[data-battle-continue]')?.focus({preventScroll:true});
  }
}
export function showSummary(root:HTMLElement,frames:readonly TurnFrame[],lang:Lang):void {
  const old=root.querySelector<HTMLDetailsElement>('[data-enemy-summary]');
  if(old?.lang===lang) return;
  const open=old ? old.open : true;
  old?.remove();
  const side=window.matchMedia('(min-width:641px)').matches && root.querySelector('[data-battle-sidebar]');
  if(side) side.insertAdjacentHTML('beforeend',turnSummary(frames,lang));
  else root.querySelector('.arena')?.insertAdjacentHTML('afterend',turnSummary(frames,lang));
  const summary=root.querySelector<HTMLDetailsElement>('[data-enemy-summary]');
  if(summary){summary.lang=lang;summary.open=open;}
}
