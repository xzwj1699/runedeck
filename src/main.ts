import { bindOpeningBattleKeys } from './ui/openingBattleKeys';
import { createGameFeatures } from './ui/gameFeatures';
import { forgeSelectionSound,roomReceiptSound } from './ui/forgeAudio';
import { syncPageMetadata } from './ui/pageMetadata';
import { createReferenceKeys } from './ui/quickReference';
import { createCustomSetup,customSummary } from './ui/customSetup';
import { createTutorialModel } from './ui/tutorialModel';
import './style.css';
import './ui/expedition.css';
import './ui/motion.css';
import './ui/boss.css';
import './ui/afterimage.css';
import './ui/modes.css';
import { applyCombatInput } from './engine/combat/input';
import { towerStatus } from './ui/towerView';
import { clearCombo, translateCombo } from './ui/combo';
import { clearBossFeedback, translateBossFeedback } from './ui/bossFeedback';
import { bindBossLaws } from './ui/bossView';
import { cancelMotion } from './ui/motion';
import { createPresentation,eventSounds } from './ui/presentation';
import { settingsView } from './ui/settingsView';
import { localCalendarDay, createJournal } from './ui/journal';
import { beginAttempt } from './engine/meta/profile';
import { dailyChallenge } from './engine/run/challenges';
import { createExpeditionSetup,freshSeed } from './ui/expeditionSetup';
import { canResume,createRunSlots,expeditionSlot } from './ui/runSlots';
import { requestExpeditionStart } from './ui/overwriteDialog';
import { restartRun } from './engine/run/runEnding';
import { finishBattle, type RunState } from './engine/run/runState';
import { importRun, shareRun } from './engine/run/serialization';
import { exitSpentForge } from './engine/run/roomChoices';
import { createRoomReturn } from './ui/roomReturn';
import { createPageViewport } from './ui/pageViewport';
import { resultFor,resultAction,type BattleMode } from './ui/battleConclusion';
import type { CombatState } from './engine/combat/state';
import { lazyFeature } from './ui/lazyFeature';
import { pileDialog } from './ui/pileDialog';
import { defaultChoice, roomChoice } from './ui/forgeChoice';
import { tr, type Lang } from './ui/i18n';
import { masthead } from './ui/masthead';
import { shareView, titleView } from './ui/titleView';

const root = document.querySelector<HTMLDivElement>('#app')!;
const referenceKeys=createReferenceKeys(root);
bindBossLaws(root);
const presentation = createPresentation();
const journal = createJournal();
const slots=createRunSlots(()=>localStorage);
const heroSetup=createExpeditionSetup(root,journal.profile,render,startExpedition);
let puzzlePage:'puzzles'|'puzzle'|undefined;
let lang: Lang = 'zh';
let side:'custom'|'workshop'|'tutorial'|undefined;
const tutorial=createTutorialModel(root,()=>lang,render,(...args)=>features.tutorial.current!.tutorialView(...args));
const features=createGameFeatures(root,journal,()=>lang,render,presentation,()=>{storageFailed=true;},()=>run);
const lesson=()=>side==='workshop'?features.workshop.current:side==='tutorial'?tutorial:undefined;
const customSetup=createCustomSetup(root,()=>lang,render,startExpedition);
let run: RunState | undefined;
let introCombat:RunState['combat'];
const roomReturn=createRoomReturn(root,()=>lang,presentation.reduced,render);
const viewport=createPageViewport();
let storageFailed = false;
let restoreFeature:'puzzle'|'puzzles'|'workshop'|undefined;
try {
  const screen=sessionStorage.getItem('runedeck.screen');
  if(screen==='run' || screen==='custom-run') run=slots.read(screen==='run'?'standard':'custom');
  if(screen==='tutorial' || screen==='custom') side=screen;
  if(screen==='puzzle' || screen==='puzzles' || screen==='workshop')restoreFeature=screen;
  lang = localStorage.getItem('runedeck.language') === 'en' ? 'en' : 'zh';
  archiveEnding(slots.read('standard'));
} catch { storageFailed = true; }
let forge = defaultChoice();
let riftReward:number|null=null;
type Panel = 'draw' | 'discard' | 'deck' | 'share' | 'settings' | 'codex' | 'replay';
let panel: Panel | null = null;
let pileOpener='.header-actions [data-pile]';

const activePuzzle=()=>puzzlePage==='puzzle'?features.puzzles.current?.attempt:undefined;
const pendingResult=()=>{
  const practice=lesson(),attempt=activePuzzle();
  if(practice) return practice.pending();
  if(attempt) return attempt.awaitingResult?attempt.state:undefined;
  const state=run?.phase==='combat'?run.combat:undefined;
  return state?.outcome!=='active'?state:undefined;
};
const mode=():BattleMode=>side==='tutorial' || side==='workshop'?side:activePuzzle()?'puzzle':'expedition';
function activeCombat() {
  if((recorderRequired() && !features.shelf.current) || !battle.current)return;
  const attempt=activePuzzle();
  return lesson()?.state() ?? (attempt && features.puzzles.current!.result(attempt)==='active'?attempt.state:undefined)
    ?? (run?.phase==='combat'?run.combat:undefined) ?? pendingResult();
}
const terminal=(state:CombatState)=>resultFor(mode(),state,!!tutorial.pending());
const battle=lazyFeature(async()=>{
  const ui=await import('./ui/battleFeature');
  return {...ui.createBattleControls(root,{
  state:activeCombat,lang:()=>lang,inPanel:()=>!!panel,terminal,
  renderFrame:state=>ui.paintBattleFrame(root,state,run?.act??1,lang),
  turnsPlayed:state=>side==='workshop' || activePuzzle()?Math.min(1,state.turn):state.turn,
  continueLabel:state=>resultAction(mode(),terminal(state),run?.act,lang),
  continueResult:()=>{
    if(!pendingResult()) return;
    const practice=lesson(),attempt=activePuzzle();
    if(practice) practice.acknowledge();
    else if(attempt) delete attempt.awaitingResult;
    else if(run) finishBattle(run);
    afterAction();
    root.querySelector<HTMLElement>('[data-puzzle-next],[data-puzzle-retry],[data-ws-edit],[data-tutorial-fuse],[data-tutorial-complete] [data-home],[data-tutorial-retry],[data-reward="0"],[data-rift-card],[data-retry-seed],main [data-home]')?.focus({preventScroll:true});
  },
  commit:(input,observe)=>{
    const practice=lesson();
    if(practice) return practice.commit(input,observe);
    const attempt=activePuzzle();
    if(attempt) return features.shelf.current!.commit({mode:'puzzle',key:attempt.id,act:1},attempt.state,input,()=>features.puzzles.current!.commit(attempt,input,observe));
    const state=run?.combat;
    if(!state || !run) return false;
    const key=[...(run.custom?['custom',...run.custom]:[]),run.seed,run.hero,run.journalId,run.ascension,run.nodeId].join('/');
    return features.shelf.current!.commit({mode:'expedition',key,act:run.act},state,input,()=>applyCombatInput(state,input,observe));
  },
  afterAction:(redraw=true)=>{introCombat=undefined;afterAction(true,redraw);},presentation,
  }),view:ui.battleView};
});
const openingKeys=bindOpeningBattleKeys(root,()=>lesson()?.state()??activePuzzle()?.state??run?.combat,event=>{
  battle.current?.enterKeyboardMode();battle.current?.keyboard(event);
});
/** The result checkpoint can repair a journal write interrupted before a reload. */
function archiveEnding(ending?:RunState):boolean {
  if(!ending || canResume(ending) || ending.custom) return true;
  try {journal.observe(ending,lang);journal.save();return true;}
  catch {storageFailed=true;return false;}
}
function startExpedition(next:RunState):void {
  const current=()=>slots.read(expeditionSlot(next));
  requestExpeditionStart(root,current,lang,()=>{
    const previous=current();
    if(!archiveEnding(run) || (previous!==run && !archiveEnding(previous))){
      run=run??previous;side=undefined;heroSetup.close();render();return;
    }
    side=undefined;heroSetup.close();run=next;introCombat=undefined;forge=defaultChoice();
    roomReturn.clear();beginAttempt(journal.profile,next);afterAction();
  });
}
function save(): void {
  if (!side && !puzzlePage && !run) return;
  storageFailed=false;
  try {if(!side && !run?.custom) journal.save();} catch {storageFailed=true;}
  try {
    if(puzzlePage){
      features.puzzles.current?.save();
    }else if(run) slots.write(run);
    sessionStorage.setItem('runedeck.screen',side??puzzlePage??(run?.custom?'custom-run':'run'));
  } catch { storageFailed = true; }
}
function afterAction(keepAim=false,redraw=true): void {
  if(!keepAim) battle.current?.clear();
  if(puzzlePage==='puzzle')features.puzzles.current?.recordWin();
  if(run) {exitSpentForge(run);journal.observe(run,lang);}
  if(run?.phase!=='reward') riftReward=null;
  save();
  if(redraw) render();
}
function openPuzzle(id?:string,fresh=false,restore?:'puzzle'|'puzzles'):void {
  features.open(features.puzzles,library=>{
    lesson()?.leave();side=undefined;run=undefined;heroSetup.close();panel=null;introCombat=undefined;
    battle.current?.clear();cancelMotion();clearBossFeedback();clearCombo();
    puzzlePage=restore ? (restore==='puzzle' && library.attempt?'puzzle':'puzzles') : library.open(id,fresh);
    save();render();
    if(puzzlePage==='puzzles')(root.querySelector<HTMLElement>('[data-puzzle-resume]')??root.querySelector<HTMLElement>('[data-puzzle]'))?.focus({preventScroll:true});
    else if(features.shelf.current)root.querySelector<HTMLElement>('.puzzle-tools summary')?.focus({preventScroll:true});
  });
}
function openWorkshop():void {
  features.open(features.workshop,workshop=>{
    run=undefined;puzzlePage=undefined;heroSetup.close();battle.current?.clear();panel=null;side='workshop';
    workshop.open();save();render();focusHeading();
  });
}
function focusHeading(){
  const h=root.querySelector<HTMLElement>('main h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
}
const recorderRequired=()=>run?.phase==='combat' || puzzlePage==='puzzle';
function overlay(): string {
  if (!panel) return '';
  if (panel === 'replay') return features.replay.current!.markup();
  if (panel === 'codex') return features.book.current!.view();
  if (panel === 'settings') return settingsView(presentation.prefs,lang);
  if (panel === 'share') return shareView(run ? shareRun(run) : '',lang);
  return pileDialog(panel,lang,run,activeCombat());
}
function render(): void {
  const offsets=viewport.capture(root);
  roomReturn.cancel();
  presentation.scene(run);
  const oldHint=root.querySelector<HTMLDetailsElement>('[data-puzzle-hint]');
  const hintOpen=oldHint?.open && oldHint.dataset.puzzleHint===activePuzzle()?.id;
  const t = tr(lang);
  syncPageMetadata(lang);
  let body: string;
  const practice=lesson();
  const loading=features.loadingView([...(side==='tutorial'?[features.tutorial]:[]),...(run?[features.rooms]:[]),...(recorderRequired()?[features.shelf]:[]),
    ...(recorderRequired() || practice?.state() || practice?.pending()?[battle]:[])]);
  if(loading)body=loading;
  else if(practice) body=practice.view();
  else if(side==='custom') body=customSetup.view();
  else if(puzzlePage)body=features.puzzles.current!.view(puzzlePage,lang);
  else if (!run) body = heroSetup.choosing() ? heroSetup.view(lang)
    : titleView(lang,slots.read('standard'),dailyChallenge(localCalendarDay()),slots.read('custom'),tutorial.entry());
  else if (run.phase === 'map') body = features.rooms.current!.mapView(run,lang);
  else if (run.phase === 'combat' && run.combat) body = battle.current!.view(run.combat,run.act,lang,introCombat===run.combat);
  else {
    if (run.phase === 'forge' || run.phase === 'campfire') forge = roomChoice(run,forge);
    body = features.rooms.current!.roomView(run,lang,forge,riftReward);
  }
  body=roomReturn.banner(run)+body;
  root.innerHTML = `${masthead(lang,!!run,!!(run || activeCombat()))}<main class="shell" data-screen="${loading ? 'loading' : side ?? puzzlePage ?? run?.phase ?? (heroSetup.choosing() ? 'heroes' : 'title')}">${run && features.rooms.current ? features.rooms.current.runBar(run,lang)+towerStatus(run,lang)+customSummary(run,lang) : ''}${body}${storageFailed ? `<p role="status">${puzzlePage?t('本地存储不可用，本次残局仅保留在当前页面。','Storage is unavailable. This puzzle will last for the current page session.'):t('本地存储不可用，可使用分享码保留进度。','Storage is unavailable. Use a share code to keep your progress.')}</p>` : ''}</main>${overlay()}`;
  features.rooms.current?.sync();features.refreshNotice();
  const hint=root.querySelector<HTMLDetailsElement>('[data-puzzle-hint]');
  if(hint && hintOpen) hint.open=true;
  const seedInput = root.querySelector<HTMLInputElement>('[data-seed]');
  if (seedInput) seedInput.value = heroSetup.seed();
  const main=root.querySelector<HTMLElement>('main')!;
  const arrived=viewport.enter(main,run?.nodeId,activeCombat()??run,presentation.reduced());
  const ending=!loading && pendingResult();
  if(battle.current?.busy()) battle.current?.refreshPresentation();
  else if(ending) battle.current?.restoreResult(ending);
  else battle.current?.sync();
  if(arrived) main.querySelector<HTMLElement>('[data-retry-seed]')?.focus({preventScroll:true});
  else viewport.restore(main,offsets);
  root.querySelector('dialog')?.showModal();
  if(panel==='codex') features.book.current!.mount();
  openingKeys.ready();
}
function closePanel(): void {
  if(panel==='replay') {features.replay.current!.pause();cancelMotion();}
  const focus = panel==='replay' ? '[data-replays]' : panel === 'codex' ? '[data-open-codex]' : panel === 'settings' ? '[data-settings]' : panel === 'share' ? '[data-share]' : pileOpener;
  panel = null; render();
  if(referenceKeys.restore()) return;
  root.querySelector<HTMLElement>(pendingResult()?'[data-battle-result] button':focus)?.focus();
}
function serviceIndex(id: string): number {
  const field = [...root.querySelectorAll<HTMLSelectElement>('[data-service]')].find(s=>s.dataset.service === id);
  return field ? Number(field.value) : -1;
}
root.addEventListener('input', event => {
  if (panel === 'settings' && event.target instanceof HTMLInputElement) presentation.change(event.target);
});
function selectForge(next:typeof forge) {
  const sound=run && forgeSelectionSound(run,forge,next);
  if(sound)presentation.audio.play(sound);
  forge=next;render();
}
root.addEventListener('change',e=>{
  const select=e.target;
  if (!(select instanceof HTMLSelectElement) || !run) return;
  if('riftCard' in select.dataset){
    riftReward=select.value==='skip'?null:Number(select.value);
    render(); root.querySelector<HTMLElement>('[data-rift-card]')?.focus(); return;
  }
  const next=features.rooms.current?.editForgeOption(forge,select);
  if(next){
    selectForge(next);root.querySelector<HTMLElement>(`[data-forge-input="${select.dataset.forgeInput}"]`)?.focus();
  }
});
root.addEventListener('click',e=>{
  if(battle.current?.busy() && !panel && (e.target as Element).closest('main')) {
    e.preventDefault();battle.current?.skip();return;
  }
  const button=(e.target as Element).closest<HTMLButtonElement>('button');
  if (!button || button.disabled) return;
  const d=button.dataset;
  if(!('lang' in d || 'bookLang' in d)){features.cancel();openingKeys.clear();}
  if('reloadFeature' in d){location.reload();return;}
  if ('replays' in d) {features.open(features.replay,player=>{cancelMotion();player.open();panel='replay';render();});return;}
  if (panel==='replay' && !('close' in d) && !('bookLang' in d)) {features.replay.current!.click(button);return;}
  if ('openCodex' in d) {features.open(features.book,()=>{panel='codex';render();});return;}
  if (d.codexTab) {features.selectJournalTab(d.codexTab);return;}
  if ('eventManageBelt' in d) {root.querySelector<HTMLElement>('[data-charm-discard]')?.focus();return;}
  if ('settings' in d) { cancelMotion(); panel='settings'; render(); return; }
  if ('lang' in d || 'bookLang' in d) {
    lang=lang==='zh'?'en':'zh';
    translateBossFeedback(lang); translateCombo(lang);
    try { localStorage.setItem('runedeck.language',lang); } catch { storageFailed=true; }
    render(); root.querySelector<HTMLElement>((panel==='codex'||panel==='replay'||panel==='settings')?'[data-book-lang]':'[data-lang]')?.focus(); return;
  }
  if ('home' in d || 'backTitle' in d) {
    try {
      sessionStorage.setItem('runedeck.screen','menu');
      if(run && archiveEnding(run)) slots.clearFinished(run);
    } catch { storageFailed=true; }
    battle.current?.cancelPresentation();lesson()?.leave();side=undefined;
    clearBossFeedback(); clearCombo(); puzzlePage=undefined; riftReward=null; heroSetup.close();run=undefined; introCombat=undefined; battle.current?.clear(); panel=null;
    render(); return;
  }
  if ('puzzles' in d || 'puzzleList' in d) {openPuzzle();return;}
  if('dismissTutorial' in d){tutorial.dismiss();render();root.querySelector<HTMLElement>('[data-tutorial]')?.focus();return;}
  if('continue' in d || 'customContinue' in d){
    const current=slots.read('customContinue' in d?'custom':'standard');
    if(canResume(current)){run=current;side=undefined;afterAction();}else render();
    return;
  }
  if(run && ('retrySeed' in d || 'retryHero' in d)){
    const fresh=restartRun(run,'retryHero' in d?freshSeed(run.seed):undefined);
    if(fresh) startExpedition(fresh);
    return;
  }
  if('workshop' in d){openWorkshop();return;}
  if('custom' in d || 'tutorial' in d){
    const seed=root.querySelector<HTMLInputElement>('[data-seed]')?.value??'';
    side='custom' in d?'custom':'tutorial';
    run=undefined;puzzlePage=undefined;heroSetup.close();battle.current?.clear();panel=null;
    if(side==='custom') customSetup.open(seed);else lesson()?.open();
    save();render();
    focusHeading();return;
  }
  if(!panel && (side==='custom'?customSetup.click(button):lesson()?.click(button))) return;
  if (d.puzzle) {openPuzzle(d.puzzle);return;}
  if (d.puzzleNext && puzzlePage==='puzzle') {openPuzzle(d.puzzleNext,true);return;}
  const puzzle=features.puzzles.current?.attempt;
  if (puzzle && 'puzzleResume' in d) {openPuzzle(puzzle.id);return;}
  if (puzzle && puzzlePage==='puzzle' && 'puzzleRetry' in d) {openPuzzle(puzzle.id,true);return;}
  if(heroSetup.click(d)) return;
  if ('share' in d) { panel='share'; render(); root.querySelector<HTMLTextAreaElement>('[data-code]')?.select(); return; }
  if ('import' in d) {
    const imported=importRun(root.querySelector<HTMLTextAreaElement>('[data-code]')?.value.trim() ?? '');
    if (imported) { battle.current?.cancelPresentation();lesson()?.leave();side=undefined;puzzlePage=undefined;roomReturn.clear();run=imported;riftReward=null;panel=null;afterAction(); }
    else { const error=root.querySelector('[data-code-error]'); if(error) error.textContent=tr(lang)('此分享码无效。','Invalid share code.'); }
    return;
  }
  if ('close' in d) { closePanel(); return; }
  if (d.pile==='draw'||d.pile==='discard'||d.pile==='deck') {
    if(!panel) pileOpener=button.closest('[data-room-receipt]')?'[data-room-receipt] [data-pile]':
      button.closest('.piles')?'.piles [data-pile="'+d.pile+'"]':'.header-actions [data-pile]';
    panel=d.pile; render(); return;
  }
  if(!run) {if(activeCombat()) battle.current?.activate(button,e.detail);return;}
  if(features.rooms.current?.forgeControl(run,forge,button,selectForge,root))return;
  const released=d.charmDiscard!==undefined && run.phase==='event' ? root.querySelector<HTMLElement>('[data-event][aria-describedby="event-belt-hint"]')?.dataset.event : undefined;
  const result=features.rooms.current?.roomAction(run,d,forge,riftReward,serviceIndex);
  if(!result){battle.current?.activate(button,e.detail);return;}
  if(!result.changed) return;
  if(d.node) {forge=defaultChoice();roomReturn.clear();}
  if(d.node && run.combat) {
    introCombat=run.combat;
    for(const cue of eventSounds(run.combat.log,run.combat.units))presentation.audio.play(cue);
  }
  if(result.receipt) {
    presentation.audio.play(roomReceiptSound(run,result.receipt));
    afterAction(false,false);
    if(!roomReturn.present(run,result.receipt)) {
      render();
      if(result.receipt.room!=='reward') root.querySelector<HTMLElement>('main [data-forge-confirm]:enabled,[data-room-receipt] button')?.focus({preventScroll:true});
    }
    return;
  }
  afterAction();
  if(released!==undefined) root.querySelector<HTMLElement>(`[data-event="${released}"]:enabled`)?.focus();
});
window.addEventListener('keydown',e=>{
  if(referenceKeys.handle(e,panel)) return;
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing || openingKeys.capture(e)) return;
  if(battle.current?.busy() && !panel && !(e.target instanceof Element && e.target.closest('header.mast'))){
    battle.current?.keyboard(e);return;
  }
  battle.current?.enterKeyboardMode();
  const key=e.key.toLowerCase();
  if(key==='escape' && features.cancel()){e.preventDefault();return;}
  if(panel && key==='escape'){e.preventDefault();closePanel();return;}
  if(panel==='replay'){features.replay.current!.keyboard(e);return;}
  if(e.target instanceof Element && e.target.matches('input,textarea,select')) return;
  if(key==='u' && (run || activeCombat()) && (!panel || panel==='deck'||panel==='draw'||panel==='discard')){e.preventDefault();if(panel) closePanel();else{pileOpener='.header-actions [data-pile]';panel='deck';render();}return;}
  battle.current?.keyboard(e);
});
if(side==='custom') customSetup.restore();
else if(side==='tutorial') tutorial.open(true);
if(run && exitSpentForge(run)) save();
render();
if(restoreFeature==='workshop')openWorkshop();
else if(restoreFeature)openPuzzle(undefined,false,restoreFeature);
