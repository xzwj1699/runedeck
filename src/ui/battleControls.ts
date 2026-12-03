import { approachSound } from './presentation';
import { createBattlePlayback,type PlaybackHost } from './battlePlayback';
import type { TurnFrame, TurnObserver } from '../engine/combat/turnSequence';
import { dockBattlePanels } from './desktopBattle';
import { handHotkeys } from './handView';
import { applyCombatInput,type CombatInput } from '../engine/combat/input';
import { createCharmControls } from './charmControls';
import { keywordBody,placeKeywords } from './cardKeywords';
import { rewindUnavailable } from './afterimageView';
import { clearBossFeedback } from './bossFeedback';
import { resonanceCatalog } from '../engine/cards/resonances';
import {battleTargets,cycleAim,defaultAim,has,tileAim,type Aim,type Plan} from './battleAim';
export {battleTargets,tileAim} from './battleAim';
import { previewFreeStep } from '../engine/combat/freeStep';
import { previewCardPlay,type ActionPreview } from '../engine/combat/preview';
import { cardEnergyCost } from '../engine/combat/resolver';
import { cloneCombat, getHero, type CombatState } from '../engine/combat/state';
import { samePos, step, WIDTH } from '../engine/grid';
import type { CombatEvent, Direction, Pos, Text } from '../engine/types';
import { coord, nextBoardFocus, paintIntent } from './intentView';
import { tr } from './i18n';
import { cancelMotion, captureMotion } from './motion';
import { paintPreview, previewView } from './previewView';
import { approachReadout, indexOfPos, outOfRangeText, stepKeys, stepSummary } from './spatialView';
import { actionReport } from './turnReport';

interface Host extends PlaybackHost {
  state:()=>CombatState|undefined;
  inPanel:()=>boolean;
  commit?:(input:CombatInput,observe?:TurnObserver)=>boolean;
}

/** Browser controller for one combat. Engine calls own all legality and preview calculations. */
export function createBattleControls(root:HTMLElement,host:Host) {
  const playback=createBattlePlayback(root,host);
  const desktop=window.matchMedia('(min-width:641px)');
  const dock=()=>dockBattlePanels(root,desktop.matches);
  desktop.addEventListener('change',sync);
  let selected=-1,plan:Plan|undefined,aim:Aim|undefined,inspected:string|undefined;
  let touch=window.matchMedia('(pointer:coarse)').matches;
  let keyboardActive=false,directAim=false;
  let armed:string|undefined;
  let lastAction:{owner:CombatState;label:Text;events:CombatEvent[]}|undefined;
  let keywordCache:{panel:HTMLElement;body:string}|undefined;
  const charms=createCharmControls(root,{state:host.state,lang:host.lang,resetAim:()=>{clear();sync();},commit:resolveInput});
  let observedApproach:CombatState['approachUndo'];
  const clear=()=>{observedApproach=undefined;directAim=false;charms.clear();selected=-1;aim=undefined;inspected=undefined;armed=undefined;plan=undefined;};
  function aimCard(state:CombatState,index:number):void {
    selected=index;directAim=false;
    plan=battleTargets(state,index);
    aim=defaultAim(plan);
    armed=plan.pending && aim?.kind==='cast'?'cast:'+indexOfPos(aim.pos):undefined;
  }
  function paint():void {
    const state=host.state(),lang=host.lang(),t=tr(lang);
    if(!state || !plan) return;
    const mode=root.querySelector<HTMLButtonElement>('[data-direct-aim]');
    if(mode){mode.disabled=!plan.overlaps;mode.setAttribute('aria-pressed',String(directAim));}
    root.querySelectorAll<HTMLElement>('[data-card]').forEach(el=>{
      const active=Number(el.dataset.card)===selected;
      el.setAttribute('aria-pressed',String(active));
      if(active) el.setAttribute('aria-describedby','card-keyword-details'); else el.removeAttribute('aria-describedby');
    });
    root.querySelectorAll<HTMLElement>('[data-cell]').forEach(el=>{
      const i=Number(el.dataset.cell),p={x:i%WIDTH,y:Math.floor(i/WIDTH)};
      const direct=has(plan!.legal,p),canStep=has(plan!.steps,p);
      const approach=direct && directAim?undefined:plan!.enables.find(s=>samePos(s.step,p));
      const rewind=state.hand[selected]?.targeting==='AFTERIMAGE_TILE' && direct;
      el.toggleAttribute('data-rewind-target',rewind);
      el.classList.toggle('legal',direct);
      el.toggleAttribute('data-approach-target',has(plan!.recommended,p));
      el.classList.toggle('step-target',canStep);
      el.classList.toggle('step-enable',!!approach);
      el.classList.toggle('out-of-range',has(plan!.outside,p));
      el.classList.toggle('aim',!!aim && samePos(aim.pos,p));
      const base=el.dataset.baseLabel??el.getAttribute('aria-label')??'';
      el.dataset.baseLabel=base;
      const tag=rewind?t('回溯落点','Rewind destination'):approach?t('先步移到此格即可命中','Step here to hit')+' '+approach.targets.map(coord).join(', '):
        has(plan!.outside,p)?outOfRangeText(state,p,lang,state.hand[selected]):canStep?t('可步移','Available step'):'';
      el.setAttribute('aria-label',base+(tag?' · '+tag:''));
      const title=el.dataset.baseTitle??el.title;
      el.dataset.baseTitle=title;
      el.title=title+(tag?' · '+tag:'');
    });
    const card=state.hand[selected];
    const recent=lastAction?.owner===state?actionReport(state,lastAction.events,lastAction.label[lang],lang):'';
    let summary=card?card.name[lang]+' · '+(state.energy<cardEnergyCost(state,card)?t('能量不足','Insufficient energy'):plan.pending && plan.legal.length?t('请选择高亮目标，再确认出牌','Choose a highlighted target, then confirm'):card.targeting==='AFTERIMAGE_TILE'?rewindUnavailable(state,lang,card):t('没有合法目标','No legal targets')):
      recent || (touch?t('轻点手牌，再点目标查看预览','Tap a card, then a target to preview'):t('点击手牌或按 1–9 选牌，也可直接点绿色步移格','Click a card or press 1–9 to select, or pick a green step'));
    let forecast, cardPreview:ActionPreview|undefined, triggered=false;
    if(aim?.kind==='cast' && card){
      const exact=previewCardPlay(state,selected,aim.pos);
      if(exact){
        cardPreview=exact;
        forecast=previewView(state,exact,lang);
        triggered=exact.events.some(e=>e.kind==='resonance' && e.detail===card.resonance);
        summary=card.name[lang]+' → '+coord(aim.pos)+' · '+forecast.summary;
      }
    }else if(aim?.kind==='outside' && card){
      summary=card.name[lang]+' → '+coord(aim.pos)+' · '+outOfRangeText(state,aim.pos,lang,card);
    }else if(aim?.kind==='step'){
      const p=aim.pos,exact=previewFreeStep(state,p);
      if(exact){
        forecast=previewView(state,exact,lang);
        summary=stepSummary(state,exact,lang)+' · '+forecast.summary;
      }
    }
    if(card && state.energy<cardEnergyCost(state,card) && aim) summary=t('能量不足','Insufficient energy')+' · '+summary;
    paintPreview(root,forecast);
    const keywords=root.querySelector<HTMLElement>('[data-card-keywords]');
    if(keywords){
      keywords.hidden=!card;
      if(card){
        const body=keywordBody(card,lang,state.relics,cardPreview);
        if(keywordCache?.panel!==keywords || keywordCache.body!==body){
          keywords.innerHTML=body;
          keywordCache={panel:keywords,body};
        }
        const anchor=root.querySelector<HTMLElement>(`[data-card="${selected}"]`);
        const grid=root.querySelector<HTMLElement>('.grid');
        if(anchor && grid) placeKeywords(keywords,anchor,grid);
      }else{
        keywordCache=undefined;
        keywords.replaceChildren();
      }
    }
    const hint=root.querySelector('.aim-readout');
    if(hint) {
      hint.textContent=summary;
      if(card?.resonance && aim?.kind==='cast'){
        const name='✦ '+resonanceCatalog[card.resonance].name[lang];
        const term=document.createElement('span');
        term.className='resonance-term';
        if(triggered){
          const [first,...rest]=summary.split(name);
          hint.textContent=first;
          for(const text of rest){term.textContent=name;hint.append(term.cloneNode(true),text);}
        }else{
          term.textContent=name+' · '+t('此目标不触发','Inactive on this target');
          hint.append(' · ',term);
        }
      }
    }
    const approachHint=root.querySelector<HTMLElement>('.approach-hint');
    if(approachHint) {
      let directions=approachReadout(plan.enables,aim,lang);
      if(plan.pending) {
        const locked=plan.recommended.length===1 && aim?.kind==='cast' && samePos(aim.pos,plan.recommended[0]);
        directions=t('已步移 · ','Step taken · ')+(locked?t('已自动对准','Target acquired'):t('可命中目标','Reachable targets'))+' '+plan.recommended.map(coord).join(' / ');
        if(plan.legal.length>plan.recommended.length) directions+=t(' · 可改选其他施法格',' · Other spell tiles are available');
      }
      else if(plan.overlaps) directions+=(directions?' · ':'')+(directAim?t('施法瞄准已开启','Aiming the card'):t('点「施法瞄准」可对青格用牌','Use Aim card to cast on a teal tile'));
      approachHint.hidden=!directions;
      approachHint.textContent=directions;
    }
    const touchHint=root.querySelector<HTMLElement>('.touch-aim-hint');
    if(touchHint){
      touchHint.hidden=!touch || !aim || aim.kind==='outside';
      if(!touchHint.hidden && aim) {
        if(plan.recommended.length===1 && samePos(aim.pos,plan.recommended[0]) && aim.kind==='cast' && armed) touchHint.textContent=t('点 '+coord(aim.pos)+' 出牌','Tap '+coord(aim.pos)+' to play');
        else if(aim.kind==='cast') touchHint.textContent=armed?t('再点 '+coord(aim.pos)+' 出牌','Tap '+coord(aim.pos)+' again to play'):t('点目标预览，再点同格出牌','Tap a target to preview, then tap it again to play');
        else touchHint.textContent=!armed && plan.enables.some(s=>samePos(s.step,aim!.pos))?t('点青格步移并继续瞄准','Tap the teal tile to step and aim'):t('再点同格确认步移','Tap the same tile again to step');
      }
    }
    paintIntent(root,state,inspected,lang);
    charms.paint();
  }
  function sync():void {
    dock();
    const state=host.state();
    if(!state || playback.busy()) return;
    playback.refreshPresentation();
    if(state.approachUndo && observedApproach!==state.approachUndo){
      aimCard(state,state.approachUndo.index);
    }else{
      plan=battleTargets(state,selected);
      if(aim && !(aim.kind==='cast' && has(plan.legal,aim.pos))) aim=tileAim(plan,aim.pos,aim.kind==='step',directAim)??(selected>=0?defaultAim(plan):undefined);
    }
    observedApproach=state.approachUndo;
    paint();
  }
  function select(i:number):void {
    const state=host.state(),card=state?.hand[i];
    if(!state || !card || host.inPanel() || (i===selected && plan)) return;
    inspected=undefined;aimCard(state,i);
    if(state.energy<cardEnergyCost(state,card)) aim=undefined;
    host.presentation.audio.play('hover');
    paint();
  }
  function apply(kind:'end'|'cast'|'step'|'reset',p?:Pos):void {
    const state=host.state();
    if(!state || host.inPanel()) return;
    const chosen=state.hand[selected];
    if(kind==='end' || kind==='reset') resolveInput({kind});
    else if(kind==='step' && p){
      const approach=chosen && plan?.enables.some(s=>samePos(s.step,p));
      if(approach) resolveInput({kind:'approach',index:selected,cardId:chosen.id,pos:p});
      else resolveInput({kind:'step',pos:p});
    }
    else if(kind==='cast' && p && chosen) resolveInput({kind:'play',index:selected,cardId:chosen.id,pos:p});
  }
  function resolveInput(input:CombatInput):void {
    const state=host.state();
    if(!state || host.inPanel() || playback.busy()) return;
    const kind=input.kind,index=selected,chosen=state.hand[index],undoIndex=state.approachUndo?.index,logStart=state.log.length;
    const restoring=kind==='reset' || kind==='undo-approach';
    const snapshot=restoring||host.presentation.reduced()?undefined:captureMotion(root,state,kind==='play'?index:undefined);
    const frames:TurnFrame[]=[];
    const initial=kind==='end'?cloneCombat(state):undefined;
    const observe:TurnObserver|undefined=kind==='end'?frame=>{frames.push(frame);}:undefined;
    if(!(host.commit ? host.commit(input,observe) : applyCombatInput(state,input,observe))) return;
    const cue=approachSound(kind);
    if(cue) host.presentation.audio.play(cue);
    const events=restoring?[]:state.log.slice(logStart);
    if(restoring || kind==='end') lastAction=undefined;
    else if(kind==='play' && chosen) lastAction={owner:state,label:{zh:chosen.name.zh+' → '+coord(input.pos),en:chosen.name.en+' → '+coord(input.pos)},events};
    else if(kind==='step' || kind==='approach') lastAction={owner:state,label:{zh:'步移 → '+coord(input.pos),en:'Step → '+coord(input.pos)},events};
    else if(kind==='charm') lastAction={owner:state,label:{zh:'符石',en:'Charm'},events};
    if(restoring){cancelMotion();clearBossFeedback();}
    clear();
    if(kind==='undo-approach' && undoIndex!==undefined) aimCard(state,undoIndex);
    else if(kind==='step' && chosen && state.outcome==='active'){
      selected=state.hand.indexOf(chosen);
      plan=battleTargets(state,selected);
      if(selected>=0) aim=defaultAim(plan);
    }
    if(playback.start({state,initial,frames,events,snapshot})) return;
    host.afterAction();
    playback.fx(state,events,snapshot);
  }
  function inspect(target:EventTarget|null):void {
    const state=host.state();
    if(!state || !plan || playback.busy() || host.inPanel() || !(target instanceof Element)) return;
    if(charms.inspect(target)) return;
    if(target.closest('[data-card]')) return;
    const cell=target.closest<HTMLElement>('[data-cell]');
    const readout=root.querySelector<HTMLElement>('[data-square-readout]');
    if(readout && cell) {
      const p=Number(cell.dataset.cell);
      readout.textContent=cell.dataset.squareLaw ? coord({x:p%WIDTH,y:Math.floor(p/WIDTH)})+' · '+cell.dataset.squareLaw : '';
    }
    const button=target.closest<HTMLElement>('[data-step-direction]');
    const enemy=target.closest<HTMLElement>('[data-inspect]')?.dataset.inspect;
    const oldInspection=inspected;
    inspected=selected<0 || target.closest('.enemy-row') || cell?.querySelector('[data-elite-badge]') ? enemy : undefined;
    let next:Aim|undefined;
    if(button) next=tileAim(plan,step(getHero(state).pos,button.dataset.stepDirection as Direction),true);
    else if(cell) {
      const i=Number(cell.dataset.cell);
      next=tileAim(plan,{x:i%WIDTH,y:Math.floor(i/WIDTH)},false,directAim);
    }
    if(next && (!aim || next.kind!==aim.kind || !samePos(aim.pos,next.pos))){
      aim=next;armed=undefined;paint();
    }else if(oldInspection!==inspected) paint();
  }
  function activate(button:HTMLButtonElement,detail:number):void {
    if(playback.busy()){playback.skip();return;}
    const state=host.state();
    if(!state || !plan || playback.busy() || host.inPanel()) return;
    if(charms.activate(button)) return;
    const d=button.dataset;
    if('directAim' in d && plan.overlaps){
      directAim=!directAim;armed=undefined;
      aim=directAim?defaultAim(plan):undefined;
      paint();return;
    }
    if('undoApproach' in d){resolveInput({kind:'undo-approach'});return;}
    if('turnReset' in d){apply('reset');return;}
    if('end' in d){apply('end');return;}
    if(d.card!==undefined){const i=Number(d.card);if(i===selected){clear();sync();}else select(i);return;}
    if(button.classList.contains('enemy-row') && d.inspect){inspected=inspected===d.inspect?undefined:d.inspect;paint();return;}
    const isStep=d.stepDirection!==undefined;
    if(!isStep && d.cell===undefined) return;
    const i=Number(d.cell);
    const p=isStep?step(getHero(state).pos,d.stepDirection as Direction):{x:i%WIDTH,y:Math.floor(i/WIDTH)};
    const choice=tileAim(plan,p,isStep,directAim);
    if(!choice) return;
    aim=choice;
    if(choice.kind==='outside'){armed=undefined;paint();return;}
    const key=choice.kind+':'+indexOfPos(p);
    const directStep=!isStep && choice.kind==='step' && plan.enables.some(s=>samePos(s.step,p));
    const chooseTarget=plan.recommended.length>1 && choice.kind==='cast';
    if(detail>0 && !directStep && (touch || chooseTarget) && armed!==key){armed=key;paint();return;}
    apply(choice.kind,p);
  }
  function inputMode(isTouch:boolean):void {
    if(isTouch!==touch){
      touch=isTouch;
      if(!aim || plan?.recommended.length!==1 || !samePos(aim.pos,plan.recommended[0])) armed=undefined;
      paint();
    }
  }
  function keyboard(e:KeyboardEvent):void {
    const state=host.state(),key=e.key.toLowerCase();
    if(playback.busy()){
      if(host.inPanel() || (e.target instanceof Element && e.target.closest('header.mast'))) return;
      if(key==='enter' || key===' '){e.preventDefault();if(!e.repeat) playback.skip();}
      return;
    }
    if(!state || host.inPanel()) return;
    if(charms.keyboard(e)) return;
    const glossary=e.target instanceof Element && e.target.closest('[data-card-keywords]');
    if(glossary){
      if(key==='escape' || key==='k'){
        e.preventDefault();
        root.querySelector<HTMLElement>(`[data-card="${selected}"]`)?.focus({preventScroll:true});
      }
      return;
    }
    if(key==='k' && selected>=0){
      e.preventDefault();
      root.querySelector<HTMLElement>('[data-card-keywords]')?.focus();
      return;
    }
    const control=e.target instanceof Element ? e.target.closest('button,summary,a,input,select,textarea') : null;
    const nativeControl=control && !control.matches('[data-card],[data-cell],[data-step-direction]');
    if(nativeControl && ['enter',' ','tab'].includes(key)) return;
    if(key==='escape' && control?.matches('[data-law-trigger],[data-afterimage-panel] summary')) return;
    if((key==='z' || key==='backspace' || key==='escape') && state.approachUndo && !e.metaKey && !e.ctrlKey && !e.altKey && !control?.matches('input,textarea,select')){
      e.preventDefault();if(!e.repeat) resolveInput({kind:'undo-approach'});return;
    }
    if(key==='m' && plan?.steps.length){
      e.preventDefault();
      const i=aim?.kind==='step'?plan.steps.findIndex(p=>samePos(p,aim!.pos)):-1;
      const pos=plan.steps[(i+1)%plan.steps.length];
      aim={kind:'step',pos};armed=undefined;
      const direction=Object.values(stepKeys).find(d=>samePos(step(getHero(state).pos,d),pos));
      root.querySelector<HTMLElement>(`[data-step-direction="${direction}"]`)?.focus();
      paint();
    }else if(key==='v' && plan?.outside.length){
      e.preventDefault();
      const i=aim?.kind==='outside'?plan.outside.findIndex(p=>samePos(p,aim!.pos)):-1;
      aim={kind:'outside',pos:plan.outside[(i+1)%plan.outside.length]};armed=undefined;paint();
    }else if(key in stepKeys){
      e.preventDefault();
      if(!e.repeat) apply('step',step(getHero(state).pos,stepKeys[key as keyof typeof stepKeys]));
    }else if(handHotkeys.includes(key)){
      e.preventDefault();
      const index=handHotkeys.indexOf(key);
      if(nativeControl) root.querySelector<HTMLElement>(`[data-card="${index}"]`)?.focus({preventScroll:true});
      select(index);
    }
    else if(key==='r'){e.preventDefault();if(!e.repeat) apply('reset');}
    else if(key==='e'){e.preventDefault();if(!e.repeat) apply('end');}
    else if(key==='escape'){clear();sync();}
    else if(e.shiftKey && key.startsWith('arrow') && e.target instanceof HTMLElement && e.target.dataset.cell!==undefined){
      e.preventDefault();
      root.querySelector<HTMLElement>(`[data-cell="${nextBoardFocus(Number(e.target.dataset.cell),key)}"]`)?.focus();
    }else if(selected>=0 && (key.startsWith('arrow')||key==='tab') && plan){
      const next=cycleAim(plan,aim,key==='arrowleft'||key==='arrowup'||e.shiftKey);
      if(!next) return;
      e.preventDefault();aim=next;armed=undefined;paint();
    }else if(plan?.pending && !aim && (key==='enter' || key===' ')){
      e.preventDefault();
    }else if(selected<0 && ['arrowup','arrowdown','arrowleft','arrowright'].includes(key) &&
      !(e.target instanceof Element && e.target.closest('header.mast,.battle-readouts,[data-battle-sidebar]'))){
      e.preventDefault();
      if(!e.repeat) apply('step',step(getHero(state).pos,key.slice(5) as Direction));
    }else if((key==='enter'||key===' ') && aim && (selected>=0 || (e.target instanceof HTMLElement && e.target.matches('[data-cell],[data-step-direction]')))){
      e.preventDefault();
      if(!e.repeat && aim.kind!=='outside') apply(aim.kind,aim.pos);
    }
  }
  root.addEventListener('pointerover',e=>{
    // Focus scrolling can move stationary content under the cursor after a keyboard selection.
    if((touch || keyboardActive) && e.pointerType==='mouse') return;
    inspect(e.target);
  });
  root.addEventListener('pointermove',e=>{
    if((touch || keyboardActive) && e.pointerType==='mouse' && (e.movementX || e.movementY)){
      keyboardActive=false;inputMode(false);
      inspect(e.target);
    }
  });
  root.addEventListener('pointerdown',e=>{keyboardActive=false;inputMode(e.pointerType==='touch');inspect(e.target);});
  root.addEventListener('focusin',e=>{
    // Revealing an intent can put its text under a stationary mouse. Keep the focused enemy's readout
    // until a real pointer move or press, including when focus arrived from outside the battle.
    if(!touch && e.target instanceof Element && e.target.closest('[data-inspect]')) keyboardActive=true;
    inspect(e.target);
  });
  root.addEventListener('click',e=>{
    if(!playback.busy() || !(e.target instanceof Element) || !e.target.closest('.arena,.enemy-playback')) return;
    e.preventDefault();e.stopImmediatePropagation();playback.skip();
  },true);
  root.addEventListener('change',e=>{
    if(e.target instanceof HTMLInputElement && 'reduceMotion' in e.target.dataset && e.target.checked) playback.settleImmediately();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden) playback.settleImmediately();});
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{if(e.matches) playback.settleImmediately();});
  return {clear,sync,activate,keyboard,enterKeyboardMode(){keyboardActive=true;inputMode(false);},busy:playback.busy,skip:playback.skip,
    cancelPresentation:playback.cancelPresentation,restoreResult(state:CombatState){dock();playback.restoreResult(state);},refreshPresentation(){dock();playback.refreshPresentation();}};
}
