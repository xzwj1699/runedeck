import { createCustomSetup,customSummary } from './ui/customSetup';
import { createTutorial } from './ui/tutorial';
import { createWorkshop } from './ui/workshop';
import './style.css';
import './ui/expedition.css';
import './ui/motion.css';
import './ui/boss.css';
import './ui/afterimage.css';
import './ui/modes.css';
import './ui/replay.css';
import {createReplayShelf} from './ui/replayShelf';
import {createReplayPlayer} from './ui/replayPlayer';
import { puzzles } from './engine/puzzles/catalog';
import { commitPuzzle,puzzleResult,readPuzzle,startPuzzle,writePuzzle,type PuzzleAttempt } from './engine/puzzles/session';
import { applyCombatInput } from './engine/combat/input';
import { puzzleLibrary,puzzleRoom } from './ui/puzzleView';
import { towerStatus } from './ui/towerView';
import { clearCombo, translateCombo } from './ui/combo';
import { clearBossFeedback, translateBossFeedback } from './ui/bossFeedback';
import { bindBossLaws } from './ui/bossView';
import { cancelMotion } from './ui/motion';
import { createPresentation } from './ui/presentation';
import { settingsView } from './ui/settingsView';
import { localCalendarDay, createJournal } from './ui/journal';
import { codexCategories, codexTabs, codexView, type CodexTab } from './ui/codexView';
import { beginAttempt,recordPuzzleWin } from './engine/meta/profile';
import { dailyChallenge } from './engine/run/challenges';
import { heroes } from './engine/heroes';
import type { HeroId } from './engine/cards/types';
import { heroView } from './ui/heroView';
import { sigilIds } from './engine/cards/sigils';
import { createRun, enterRoom, enterTower, retireTower, finishBattle, takeReward, claimRewardCharm, discardRunCharm, claimKey, resolveEvent, rest, upgrade, forgeFuse, forgeImprint, forgeElevate, leaveRoom, type RunState } from './engine/run/runState';
import { deserializeRun, importRun, serializeRun, shareRun } from './engine/run/serialization';
import { purchase } from './engine/run/shop';
import { createBattleControls } from './ui/battleControls';
import { rangeBadge } from './ui/spatialView';
import { battleView } from './ui/battleView';
import { defaultChoice, roomChoice, swapForgeChoice } from './ui/forgeView';
import { fusedValues, resonanceTerm } from './ui/resonanceView';
import { printedCost, cardName, sigilList } from './ui/handView';
import { escape, tr, type Lang } from './ui/i18n';
import { mapView, runBar } from './ui/mapView';
import { icon } from './ui/runes';
import { roomView } from './ui/shopEventView';
import { shareView, titleView } from './ui/titleView';

const root = document.querySelector<HTMLDivElement>('#app')!;
bindBossLaws(root);
const presentation = createPresentation();
const journal = createJournal();
let libraryTab: CodexTab = 'codex';
let query = '';
let category: NonNullable<Parameters<typeof codexView>[4]> = 'all';
let chosenLevel = 0;
let dailyDate: string | undefined;
const saveKey = 'runedeck.run.v1';
const customSaveKey = 'runedeck.custom.v1';
const puzzleKey = 'runedeck.puzzle.v1';
let puzzle: PuzzleAttempt|undefined;
let puzzlePage:'puzzles'|'puzzle'|undefined;
let lang: Lang = 'zh';
const replayShelf=createReplayShelf(()=>localStorage);
const replayPlayer=createReplayPlayer(root,()=>lang,replayShelf.list,replayShelf.unsaved,presentation);
let saved: RunState | undefined;
let customSaved: RunState | undefined;
let side:'custom'|'workshop'|'tutorial'|undefined;
const tutorial=createTutorial(root,()=>lang,render);
const workshop=createWorkshop(root,()=>lang,render);
const lesson=()=>side==='workshop'?workshop:side==='tutorial'?tutorial:undefined;
const customSetup=createCustomSetup(root,()=>lang,render,next=>{
  if(customSaved && !['victory','defeat'].includes(customSaved.phase) && !window.confirm(tr(lang)('替换已有的自定义远征存档？','Replace your current custom expedition?'))) return;
  side=undefined;run=next;forge=defaultChoice();afterAction();
});
let run: RunState | undefined;
let introCombat:RunState['combat'];
let storageFailed = false;
try {
  saved = deserializeRun(localStorage.getItem(saveKey) ?? '');
  customSaved = deserializeRun(localStorage.getItem(customSaveKey) ?? '');
  puzzle=readPuzzle(localStorage.getItem(puzzleKey)??'');
  const screen=sessionStorage.getItem('runedeck.screen');
  if (screen === 'run') run = saved;
  if (screen === 'custom-run') run=customSaved;
  if(screen==='workshop' || screen==='tutorial' || screen==='custom') side=screen;
  if (screen === 'puzzles' || screen === 'puzzle') puzzlePage=screen==='puzzle' && puzzle?'puzzle':'puzzles';
  if (puzzle && recordPuzzleWin(journal.profile,puzzle)) journal.save();
  lang = localStorage.getItem('runedeck.language') === 'en' ? 'en' : 'zh';
} catch { storageFailed = true; }
let choosingHero = false;
let chosenHero: HeroId = 'vanguard';
let chosenSeed = '';
let forge = defaultChoice();
let riftReward:number|null=null;
type Panel = 'draw' | 'discard' | 'deck' | 'share' | 'settings' | 'codex' | 'replay';
let panel: Panel | null = null;

const activePuzzle=()=>puzzlePage==='puzzle' && puzzle && puzzleResult(puzzle)==='active' ? puzzle : undefined;
const activeCombat=()=>{
  const practice=lesson();
  return practice?practice.state():activePuzzle()?.state ?? (run?.phase==='combat'?run.combat:undefined);
};
const battle=createBattleControls(root,{
  state:activeCombat,lang:()=>lang,inPanel:()=>!!panel,
  commit:input=>{
    const practice=lesson();
    if(practice) return practice.commit(input);
    const attempt=activePuzzle();
    if(attempt) return replayShelf.commit({mode:'puzzle',key:attempt.id,act:1},attempt.state,input,()=>commitPuzzle(attempt,input));
    const state=run?.combat;
    if(!state || !run) return false;
    const key=[...(run.custom?['custom',...run.custom]:[]),run.seed,run.hero,run.journalId,run.ascension,run.nodeId].join('/');
    return replayShelf.commit({mode:'expedition',key,act:run.act},state,input,()=>applyCombatInput(state,input));
  },
  afterAction:()=>{introCombat=undefined;afterAction(true);},presentation,
});
function save(): void {
  if (!side && !puzzlePage && !run) return;
  try {
    if(puzzlePage){
      if(puzzle) localStorage.setItem(puzzleKey,writePuzzle(puzzle));
    }else if(run){
      if(run.custom) customSaved=run;else saved=run;
      localStorage.setItem(run.custom?customSaveKey:saveKey,serializeRun(run));
    }
    if(!side && !run?.custom) journal.save();
    sessionStorage.setItem('runedeck.screen',side??puzzlePage??(run?.custom?'custom-run':'run'));
    storageFailed = false;
  } catch { storageFailed = true; }
}
function afterAction(keepAim=false): void {
  if(!keepAim) battle.clear();
  if(puzzlePage==='puzzle' && puzzle) recordPuzzleWin(journal.profile,puzzle);
  if (run) {
    journal.observe(run, lang);
    if (run.phase === 'combat' && run.combat?.outcome !== 'active') {
      finishBattle(run);
      journal.observe(run, lang);
    }
  }
  riftReward=null;
  save(); render();
  if(puzzlePage==='puzzle' && puzzle && puzzleResult(puzzle)!=='active') root.querySelector<HTMLElement>('[data-puzzle-next],[data-puzzle-retry]')?.focus();
}
function openPuzzle(id?:string,fresh=false):void {
  run=undefined; choosingHero=false; panel=null; introCombat=undefined;
  battle.clear(); cancelMotion(); clearBossFeedback(); clearCombo();
  if(id && puzzles.some(p=>p.id===id)){
    if(fresh || puzzle?.id!==id || puzzleResult(puzzle)!=='active') puzzle=startPuzzle(id);
    puzzlePage='puzzle';
  }else puzzlePage='puzzles';
  save(); render();
  if(puzzlePage==='puzzles') (root.querySelector<HTMLElement>('[data-puzzle-resume]')??root.querySelector<HTMLElement>('[data-puzzle]'))?.focus();
  else root.querySelector<HTMLElement>('.puzzle-tools summary')?.focus();
}
function overlay(): string {
  if (!panel) return '';
  if (panel === 'replay') return replayPlayer.markup();
  if (panel === 'codex') return codexView(journal.profile,lang,libraryTab,query,category);
  if (panel === 'settings') return settingsView(presentation.prefs,lang);
  if (panel === 'share') return shareView(run ? shareRun(run) : '',lang);
  const combat=activeCombat();
  if (!combat && !run) return '';
  const t = tr(lang);
  const groups = {draw:t('抽牌堆','Draw pile'),discard:t('弃牌堆','Discard pile'),deck:t('整副牌组','Full deck')};
  const cards = panel === 'deck' ? run?.deck??(combat?[...combat.hand,...combat.drawPile,...combat.discardPile]:[]) : panel === 'draw' ? combat?.drawPile??[] : combat?.discardPile??[];
  return `<dialog class="pile-dialog" aria-labelledby="pile-title"><div class="section-head"><h2 id="pile-title">${icon('deck')}${t('牌组','Deck')}</h2><button data-close aria-label="${t('关闭','Close')}">${icon('close')}</button></div>${combat ? `<div class="tabs">${Object.entries(groups).map(([id,label])=>`<button data-pile="${id}" aria-pressed="${id===panel}">${label}</button>`).join('')}</div>` : ''}${panel === 'draw' || panel === 'discard' ? '<p class="pile-rule">' + t('每张牌每回合最多从弃牌堆回洗一次。','Each physical card can reshuffle from discard once per turn.') + '</p>' : ''}<div class="pile-list">${cards.map(c=>`<div class="${c.mythic?'mythic-panel':''}"><strong>${cardName(c,lang)}</strong><small>${rangeBadge(c,lang,run?.relics)} ${escape(c.description[lang])}${resonanceTerm(c,lang,true)}${fusedValues(c,lang)}${sigilList(c,lang,true)}</small><b>${printedCost(c)}</b></div>`).join('') || t('暂无卡牌','No cards')}</div></dialog>`;
}
function render(): void {
  presentation.scene(run);
  const oldHint=root.querySelector<HTMLDetailsElement>('[data-puzzle-hint]');
  const hintOpen=oldHint?.open && oldHint.dataset.puzzleHint===puzzle?.id;
  const t = tr(lang);
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  let body: string;
  const practice=lesson();
  if(practice) body=practice.view();
  else if(side==='custom') body=customSetup.view();
  else if(puzzlePage) body=puzzlePage==='puzzle' && puzzle?puzzleRoom(puzzle,journal.profile,lang):puzzleLibrary(journal.profile,puzzle,lang);
  else if (!run) body = choosingHero
    ? heroView(chosenHero,lang,{ ascension:chosenLevel, unlocked:journal.profile.ascension[chosenHero],
      daily: dailyDate ? dailyChallenge(dailyDate) : undefined })
    : titleView(lang,!!saved,dailyChallenge(localCalendarDay()),!!customSaved,tutorial.entry());
  else if (run.phase === 'map') body = mapView(run,lang);
  else if (run.phase === 'combat' && run.combat) body = battleView(run.combat,run.act,lang,introCombat===run.combat);
  else {
    if (run.phase === 'forge' || run.phase === 'campfire') forge = roomChoice(run,forge);
    body = roomView(run,lang,forge,riftReward);
  }
  root.innerHTML = `<header class="mast"><div class="mast-inner"><button class="brand home-brand" data-home aria-label="${t('弈界牌阵 · 主界面','RuneDeck · Main menu')}">${icon('brand')}<span>弈界牌阵<small>RUNEDECK</small></span></button>
    <div class="header-actions"><button data-replays>${t('回放','Replays')}</button><button data-open-codex>${t('图鉴','Codex')}</button><button data-settings>${t('设置','Settings')}</button>${run ? `<button data-share>${t('分享','Share')}</button>`:''}${run || activeCombat() ? `<button data-pile="deck">${icon('deck')} ${t('牌组','Deck')} <kbd>U</kbd></button>` : ''}<button data-lang aria-label="${t('切换语言','Switch language')}"><b>中</b> / EN</button></div></div></header>
    <main class="shell" data-screen="${side ?? puzzlePage ?? run?.phase ?? (choosingHero ? 'heroes' : 'title')}">${run ? runBar(run,lang)+towerStatus(run,lang)+customSummary(run,lang) : ''}${body}${storageFailed ? `<p role="status">${puzzlePage?t('本地存储不可用，本次残局仅保留在当前页面。','Storage is unavailable. This puzzle will last for the current page session.'):t('本地存储不可用，可使用分享码保留进度。','Storage is unavailable. Use a share code to keep your progress.')}</p>` : ''}</main>${overlay()}`;
  const hint=root.querySelector<HTMLDetailsElement>('[data-puzzle-hint]');
  if(hint && hintOpen) hint.open=true;
  const seedInput = root.querySelector<HTMLInputElement>('[data-seed]');
  if (seedInput) seedInput.value = chosenSeed;
  battle.sync();
  root.querySelector('dialog')?.showModal();
  if (run?.phase === 'map') {
    const node = root.querySelector<HTMLElement>('[data-node]:not(:disabled)');
    const viewport = root.querySelector<HTMLElement>('.chart-scroll');
    if (node && viewport) viewport.scrollLeft = node.offsetLeft - viewport.clientWidth / 2;
  }
}
function closePanel(): void {
  if(panel==='replay') {replayPlayer.pause();cancelMotion();}
  const focus = panel==='replay' ? '[data-replays]' : panel === 'codex' ? '[data-open-codex]' : panel === 'settings' ? '[data-settings]' : panel === 'share' ? '[data-share]' : '.header-actions [data-pile]';
  panel = null; render();
  root.querySelector<HTMLElement>(focus)?.focus();
}
function serviceIndex(id: string): number {
  const field = [...root.querySelectorAll<HTMLSelectElement>('[data-service]')].find(s=>s.dataset.service === id);
  return field ? Number(field.value) : -1;
}
root.addEventListener('input',e=>{
  if(e.target instanceof HTMLInputElement && e.target.hasAttribute('data-seed')) chosenSeed=e.target.value;
});
root.addEventListener('input', event => {
  if (panel === 'codex' && event.target instanceof HTMLInputElement && 'codexSearch' in event.target.dataset) {
    query = event.target.value;
    const template = document.createElement('template');
    template.innerHTML = codexView(journal.profile,lang,libraryTab,query,category);
    const results = template.content.querySelector('[data-codex-results]');
    if (results) root.querySelector('[data-codex-results]')?.replaceWith(results);
  }
  if (panel === 'settings' && event.target instanceof HTMLInputElement) presentation.change(event.target);
});
root.addEventListener('change',e=>{
  const select=e.target;
  if (select instanceof HTMLSelectElement && 'ascension' in select.dataset && choosingHero) {
    chosenLevel = Math.max(0, Math.min(journal.profile.ascension[chosenHero], Number(select.value) || 0));
    render(); root.querySelector<HTMLElement>('[data-ascension]')?.focus(); return;
  }
  if (select instanceof HTMLSelectElement && 'codexCategory' in select.dataset) {
    category = codexCategories.find(id => id === select.value) ?? 'all';
    render(); root.querySelector<HTMLElement>('[data-codex-category]')?.focus(); return;
  }
  if (select instanceof HTMLInputElement && choosingHero) {
    const hero=heroes.find(h=>h.id===select.dataset.hero);
    if(hero){chosenHero=hero.id;chosenLevel=Math.min(chosenLevel,journal.profile.ascension[chosenHero]);render();root.querySelector<HTMLElement>(`[data-hero="${chosenHero}"]`)?.focus();}
    return;
  }
  if (!(select instanceof HTMLSelectElement) || !run) return;
  if('riftCard' in select.dataset){
    riftReward=select.value==='skip'?null:Number(select.value);
    render(); root.querySelector<HTMLElement>('[data-rift-card]')?.focus(); return;
  }
  const input=select.dataset.forgeInput;
  if (input === 'sigil') {
    const sigil=sigilIds.find(id=>id===select.value);
    if (sigil) forge.sigil=sigil;
  } else if (input === 'base' || input === 'catalyst') forge[input]=Number(select.value);
  else return;
  render();
  root.querySelector<HTMLElement>(`[data-forge-input="${input}"]`)?.focus();
});
root.addEventListener('click',e=>{
  const button=(e.target as Element).closest<HTMLButtonElement>('button');
  if (!button || button.disabled) return;
  const d=button.dataset, t=tr(lang);
  if ('replays' in d) { cancelMotion();replayPlayer.open();panel='replay';render();return; }
  if (panel==='replay' && !('close' in d) && !('bookLang' in d)) {replayPlayer.click(button);return;}
  if ('openCodex' in d) { panel='codex'; render(); return; }
  const tab = codexTabs.find(id => id === d.codexTab);
  if (tab) {
    libraryTab=tab; render(); root.querySelector<HTMLElement>(`[data-codex-tab="${libraryTab}"]`)?.focus(); return;
  }
  if ('settings' in d) { cancelMotion(); panel='settings'; render(); return; }
  if ('lang' in d || 'bookLang' in d) {
    lang=lang==='zh'?'en':'zh';
    translateBossFeedback(lang); translateCombo(lang);
    try { localStorage.setItem('runedeck.language',lang); } catch { storageFailed=true; }
    render(); root.querySelector<HTMLElement>((panel==='codex'||panel==='replay')?'[data-book-lang]':'[data-lang]')?.focus(); return;
  }
  if ('home' in d || 'backTitle' in d) {
    lesson()?.leave();side=undefined;
    clearBossFeedback(); clearCombo(); puzzlePage=undefined; choosingHero=false;run=undefined; introCombat=undefined; battle.clear(); panel=null;
    try { sessionStorage.setItem('runedeck.screen','menu'); } catch { storageFailed=true; }
    render(); return;
  }
  if ('puzzles' in d || 'puzzleList' in d) {lesson()?.leave();side=undefined;openPuzzle();return;}
  if('dismissTutorial' in d){tutorial.dismiss();render();root.querySelector<HTMLElement>('[data-tutorial]')?.focus();return;}
  if('customContinue' in d && customSaved){run=customSaved;side=undefined;afterAction();return;}
  if('custom' in d || 'tutorial' in d || 'workshop' in d){
    const seed=root.querySelector<HTMLInputElement>('[data-seed]')?.value??'';
    side='custom' in d?'custom':'workshop' in d?'workshop':'tutorial';
    run=undefined;puzzlePage=undefined;choosingHero=false;battle.clear();panel=null;
    if(side==='custom') customSetup.open(seed);else lesson()?.open();
    save();render();
    root.querySelector<HTMLElement>('main h1')?.setAttribute('tabindex','-1');
    root.querySelector<HTMLElement>('main h1')?.focus();return;
  }
  if(!panel && (side==='custom'?customSetup.click(button):lesson()?.click(button))) return;
  if (d.puzzle) {openPuzzle(d.puzzle);return;}
  if (d.puzzleNext && puzzlePage==='puzzle') {openPuzzle(d.puzzleNext,true);return;}
  if (puzzle && 'puzzleResume' in d) {openPuzzle(puzzle.id);return;}
  if (puzzle && puzzlePage==='puzzle' && 'puzzleRetry' in d) {openPuzzle(puzzle.id,true);return;}
  if ('new' in d || 'daily' in d) {
    dailyDate='daily' in d ? localCalendarDay() : undefined;
    chosenLevel=0;
    const field=root.querySelector<HTMLInputElement>('[data-seed]');
    if (!dailyDate && field && !field.reportValidity()) return;
    chosenSeed=field?.value ?? '';
    choosingHero=true;
    render();
    root.querySelector<HTMLElement>(`[data-hero="${chosenHero}"]`)?.focus();
    return;
  }
  if ('start' in d && choosingHero) {
    if (saved && !['victory','defeat'].includes(saved.phase) && !window.confirm(t('开始新的远征将覆盖当前存档。继续？','Replace the current save with a new expedition?'))) return;
    const seed=chosenSeed ? Number(chosenSeed) : crypto.getRandomValues(new Uint32Array(1))[0];
    run=createRun(seed,chosenHero,{ascension:chosenLevel,daily:dailyDate}); beginAttempt(journal.profile,run); choosingHero=false; forge=defaultChoice(); afterAction(); return;
  }
  if ('continue' in d && saved) { run=saved; afterAction(); return; }
  if ('share' in d) { panel='share'; render(); root.querySelector<HTMLTextAreaElement>('[data-code]')?.select(); return; }
  if ('import' in d) {
    const imported=importRun(root.querySelector<HTMLTextAreaElement>('[data-code]')?.value.trim() ?? '');
    if (imported) { run=imported; panel=null; afterAction(); }
    else { const error=root.querySelector('[data-code-error]'); if(error) error.textContent=t('此分享码无效。','Invalid share code.'); }
    return;
  }
  if ('close' in d) { closePanel(); return; }
  if (d.pile==='draw'||d.pile==='discard'||d.pile==='deck') { panel=d.pile; render(); return; }
  if(!run) {if(activeCombat()) battle.activate(button,e.detail);return;}
  if (d.forgeMode==='fuse'||d.forgeMode==='imprint'||d.forgeMode==='mythic') {
    forge.mode=d.forgeMode; render(); root.querySelector<HTMLElement>(`[data-forge-mode="${d.forgeMode}"]`)?.focus(); return;
  }
  if ('forgeSwap' in d) {
    forge=swapForgeChoice(run.deck,forge); render(); root.querySelector<HTMLElement>('[data-forge-swap]')?.focus(); return;
  }
  if (d.refinement==='discount'||d.refinement==='power') {
    forge.refinement=d.refinement; render(); root.querySelector<HTMLElement>(`[data-refinement="${d.refinement}"]`)?.focus(); return;
  }
  let changed=false;
  if ('towerEnter' in d) changed=enterTower(run);
  else if ('towerRetire' in d) changed=retireTower(run);
  else if (d.node) { changed=enterRoom(run,d.node); forge=defaultChoice(); }
  else if (d.key==='red' || d.key==='blue' || d.key==='gold') changed=claimKey(run,d.key);
  else if ('claimCharm' in d) changed=claimRewardCharm(run);
  else if (d.charmDiscard!==undefined && run.phase!=='combat') changed=discardRunCharm(run,Number(d.charmDiscard));
  else if (d.ending==='rift' || d.ending==='standard') changed=takeReward(run,riftReward,d.ending==='rift');
  else if (d.reward!==undefined) changed=takeReward(run,d.reward==='skip'?null:Number(d.reward));
  else if (d.event!==undefined) changed=resolveEvent(run,Number(d.event));
  else if ('leave' in d) changed=leaveRoom(run);
  else if ('rest' in d) changed=rest(run);
  else if ('upgrade' in d) changed=upgrade(run,serviceIndex('upgrade'));
  else if (d.buy) changed=purchase(run,d.buy,serviceIndex(d.buy));
  else if ('forgeConfirm' in d) changed=forge.mode==='fuse'?forgeFuse(run,forge.base,forge.catalyst,forge.refinement):forge.mode==='mythic'?forgeElevate(run,forge.base):forgeImprint(run,forge.base,forge.sigil);
  else battle.activate(button,e.detail);
  if(changed) {
    if ('forgeConfirm' in d) presentation.audio.play('forge');
    if (d.node && run.combat) { introCombat=run.combat; presentation.audio.play('draw'); }
    afterAction();
  }
});
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing) return;
  battle.inputMode(false);
  const key=e.key.toLowerCase();
  if(panel && key==='escape'){e.preventDefault();closePanel();return;}
  if(panel==='replay'){replayPlayer.keyboard(e);return;}
  if(e.target instanceof Element && e.target.matches('input,textarea,select')) return;
  if(key==='u' && (run || activeCombat()) && (!panel || panel==='deck'||panel==='draw'||panel==='discard')){e.preventDefault();if(panel) closePanel();else{panel='deck';render();}return;}
  battle.keyboard(e);
});
if(side==='custom') customSetup.restore();
else if(side==='tutorial') tutorial.open(true);
else if(side==='workshop') workshop.open();
render();
