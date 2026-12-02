import './style.css';
import './ui/expedition.css';
import './ui/motion.css';
import { captureMotion, playMotion, cancelMotion } from './ui/motion';
import { createPresentation, eventSounds } from './ui/presentation';
import { settingsView } from './ui/settingsView';
import { localCalendarDay, createJournal } from './ui/journal';
import { codexCategories, codexTabs, codexView, type CodexTab } from './ui/codexView';
import { beginAttempt } from './engine/meta/profile';
import { dailyChallenge } from './engine/run/challenges';
import { heroes } from './engine/heroes';
import type { HeroId } from './engine/cards/types';
import { heroView } from './ui/heroView';
import { sigilIds } from './engine/cards/sigils';
import { endTurn, playCard, validTargets } from './engine/combat/resolver';
import { previewCardPlay } from './engine/combat/preview';
import { WIDTH } from './engine/grid';
import { createRun, enterRoom, finishBattle, takeReward, resolveEvent, rest, upgrade, forgeFuse, forgeImprint, leaveRoom, type RunState } from './engine/run/runState';
import { deserializeRun, importRun, serializeRun, shareRun } from './engine/run/serialization';
import { purchase } from './engine/run/shop';
import type { Pos } from './engine/types';
import { battleView } from './ui/battleView';
import { coord } from './ui/boardView';
import { defaultChoice, legalChoice } from './ui/forgeView';
import { printedCost, cardName, sigilList } from './ui/handView';
import { escape, tr, type Lang } from './ui/i18n';
import { nextBoardFocus, paintIntent } from './ui/intentView';
import { mapView, runBar } from './ui/mapView';
import { paintPreview, previewView } from './ui/previewView';
import { icon } from './ui/runes';
import { roomView } from './ui/shopEventView';
import { shareView, titleView } from './ui/titleView';

const root = document.querySelector<HTMLDivElement>('#app')!;
const presentation = createPresentation();
const journal = createJournal();
let libraryTab: CodexTab = 'codex';
let query = '';
let category: NonNullable<Parameters<typeof codexView>[4]> = 'all';
let chosenLevel = 0;
let dailyDate: string | undefined;
const saveKey = 'runedeck.run.v1';
let lang: Lang = 'zh';
let saved: RunState | undefined;
let run: RunState | undefined;
let storageFailed = false;
try {
  saved = deserializeRun(localStorage.getItem(saveKey) ?? '');
  if (sessionStorage.getItem('runedeck.screen') === 'run') run = saved;
  lang = localStorage.getItem('runedeck.language') === 'en' ? 'en' : 'zh';
} catch { storageFailed = true; }
let choosingHero = false;
let chosenHero: HeroId = 'vanguard';
let chosenSeed = '';
let forge = defaultChoice();
let inspected: string | undefined;
let selected = -1;
let targets: Pos[] = [];
let targetIndex = 0;
let touchInput = window.matchMedia('(pointer: coarse)').matches;
let armedCell: number | undefined;
type Panel = 'draw' | 'discard' | 'deck' | 'share' | 'settings' | 'codex';
let panel: Panel | null = null;

function clearSelection(): void { selected = -1; targets = []; targetIndex = 0; armedCell = undefined; }
function renderSelection(): void {
  const state = run?.combat;
  if (!state || run?.phase !== 'combat') return;
  const current = targets[targetIndex];
  root.querySelectorAll<HTMLElement>('[data-card]').forEach(el => {
    el.setAttribute('aria-pressed', String(Number(el.dataset.card) === selected));
  });
  root.querySelectorAll<HTMLElement>('[data-cell]').forEach(el => {
    const index = Number(el.dataset.cell);
    el.classList.toggle('legal', targets.some(p => p.x + WIDTH*p.y === index));
    el.classList.toggle('aim', !!current && current.x + WIDTH*current.y === index);
  });
  const forecast = current && previewCardPlay(state,selected,current);
  const view = forecast ? previewView(state,forecast,lang) : undefined;
  paintPreview(root,view);
  const hint = root.querySelector('.aim-readout');
  const t = tr(lang);
  if (hint) hint.textContent = view ? state.hand[selected].name[lang] + ' → ' + coord(current) + ' · ' + view.summary :
    touchInput ? t('轻点手牌，再点目标查看预览','Tap a card, then a target to preview') : t('选择手牌以瞄准目标','Choose a card to aim');
  const touchHint = root.querySelector<HTMLElement>('.touch-aim-hint');
  if (touchHint) {
    touchHint.hidden = !touchInput || !current;
    if (!touchHint.hidden) touchHint.textContent = armedCell === undefined ?
      t('点目标预览，再点同格出牌','Tap a target to preview, then tap it again to play') :
      t('再点 ' + coord(current) + ' 出牌','Tap ' + coord(current) + ' again to play');
  }
}
function selectCard(index: number): void {
  const state = run?.combat;
  if (!state || index === selected || panel || run?.phase !== 'combat') return;
  const legal = validTargets(state,index);
  if (!legal.length) return;
  inspected = undefined;
  paintIntent(root,state,inspected,lang);
  presentation.audio.play('hover');
  selected = index; targets = legal; targetIndex = 0; armedCell = undefined;
  renderSelection();
}
function save(): void {
  if (!run) return;
  saved = run;
  try {
    localStorage.setItem(saveKey, serializeRun(run));
    journal.save();
    sessionStorage.setItem('runedeck.screen','run');
    storageFailed = false;
  } catch { storageFailed = true; }
}
function afterAction(): void {
  inspected = undefined;
  clearSelection();
  if (run) {
    journal.observe(run, lang);
    if (run.phase === 'combat' && run.combat?.outcome !== 'active') {
      finishBattle(run);
      journal.observe(run, lang);
    }
  }
  save(); render();
}
function battleAction(play: boolean): void {
  const state = run?.combat;
  if (!state || run?.phase !== 'combat') return;
  const start = state.log.length;
  const snapshot = presentation.reduced() ? undefined : captureMotion(root, state, play ? selected : undefined);
  if (play) {
    if (!targets[targetIndex] || !playCard(state, selected, targets[targetIndex])) return;
  } else endTurn(state);
  const events = state.log.slice(start);
  afterAction();
  for (const cue of eventSounds(events)) presentation.audio.play(cue);
  if (state.outcome === 'victory') presentation.audio.play('victory');
  if (snapshot) playMotion(snapshot, events, lang, presentation.prefs.reduceMotion);
}
function resolve(): void { battleAction(true); }
function finishTurn(): void { battleAction(false); }
function overlay(): string {
  if (!panel) return '';
  if (panel === 'codex') return codexView(journal.profile,lang,libraryTab,query,category);
  if (panel === 'settings') return settingsView(presentation.prefs,lang);
  if (panel === 'share') return shareView(run ? shareRun(run) : '',lang);
  if (!run) return '';
  const t = tr(lang);
  const groups = {draw:t('抽牌堆','Draw pile'),discard:t('弃牌堆','Discard pile'),deck:t('整副牌组','Full deck')};
  const cards = panel === 'deck' ? run.deck : panel === 'draw' ? run.combat?.drawPile ?? [] : run.combat?.discardPile ?? [];
  return `<dialog class="pile-dialog" aria-labelledby="pile-title"><div class="section-head"><h2 id="pile-title">${icon('deck')}${t('牌组','Deck')}</h2><button data-close aria-label="${t('关闭','Close')}">${icon('close')}</button></div>${run.phase==='combat' ? `<div class="tabs">${Object.entries(groups).map(([id,label])=>`<button data-pile="${id}" aria-pressed="${id===panel}">${label}</button>`).join('')}</div>` : ''}${panel === 'draw' || panel === 'discard' ? '<p class="pile-rule">' + t('每张牌每回合最多从弃牌堆回洗一次。','Each physical card can reshuffle from discard once per turn.') + '</p>' : ''}<div class="pile-list">${cards.map(c=>`<div><strong>${cardName(c,lang)}</strong><small>${escape(c.description[lang])}${sigilList(c,lang,true)}</small><b>${printedCost(c)}</b></div>`).join('') || t('暂无卡牌','No cards')}</div></dialog>`;
}
function render(): void {
  presentation.scene(run);
  const t = tr(lang);
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  let body: string;
  if (!run) body = choosingHero
    ? heroView(chosenHero,lang,{ ascension:chosenLevel, unlocked:journal.profile.ascension[chosenHero],
      daily: dailyDate ? dailyChallenge(dailyDate) : undefined })
    : titleView(lang,!!saved,dailyChallenge(localCalendarDay()));
  else if (run.phase === 'map') body = mapView(run,lang);
  else if (run.phase === 'combat' && run.combat) body = battleView(run.combat,run.act,lang);
  else {
    if (run.phase === 'campfire') forge.mode = 'fuse';
    if (run.phase === 'forge' && run.forgeUsed) {
      if (run.forgeUsed.fusion) forge.mode = 'imprint'; else if (run.forgeUsed.imprint) forge.mode = 'fuse';
    }
    if (run.phase === 'forge' || run.phase === 'campfire') forge = legalChoice(run.deck,forge);
    body = roomView(run,lang,forge);
  }
  root.innerHTML = `<header class="mast"><div class="mast-inner"><button class="brand home-brand" data-home aria-label="${t('弈界牌阵 · 主界面','RuneDeck · Main menu')}">${icon('brand')}<span>弈界牌阵<small>RUNEDECK</small></span></button>
    <div class="header-actions"><button data-open-codex>${t('图鉴','Codex')}</button><button data-settings>${t('设置','Settings')}</button>${run ? `<button data-share>${t('分享','Share')}</button><button data-pile="deck">${icon('deck')} ${t('牌组','Deck')} <kbd>U</kbd></button>` : ''}<button data-lang aria-label="${t('切换语言','Switch language')}"><b>中</b> / EN</button></div></div></header>
    <main class="shell" data-screen="${run?.phase ?? (choosingHero ? 'heroes' : 'title')}">${run ? runBar(run,lang) : ''}${body}${storageFailed ? `<p role="status">${t('本地存储不可用，可使用分享码保留进度。','Storage is unavailable. Use a share code to keep your progress.')}</p>` : ''}</main>${overlay()}`;
  const seedInput = root.querySelector<HTMLInputElement>('[data-seed]');
  if (seedInput) seedInput.value = chosenSeed;
  renderSelection();
  if (run?.combat) paintIntent(root,run.combat,inspected,lang);
  root.querySelector('dialog')?.showModal();
  if (run?.phase === 'map') {
    const node = root.querySelector<HTMLElement>('[data-node]:not(:disabled)');
    const viewport = root.querySelector<HTMLElement>('.chart-scroll');
    if (node && viewport) viewport.scrollLeft = node.offsetLeft - viewport.clientWidth / 2;
  }
}
function closePanel(): void {
  const focus = panel === 'codex' ? '[data-open-codex]' : panel === 'settings' ? '[data-settings]' : panel === 'share' ? '[data-share]' : '.header-actions [data-pile]';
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
  if ('openCodex' in d) { panel='codex'; render(); return; }
  const tab = codexTabs.find(id => id === d.codexTab);
  if (tab) {
    libraryTab=tab; render(); root.querySelector<HTMLElement>(`[data-codex-tab="${libraryTab}"]`)?.focus(); return;
  }
  if ('settings' in d) { cancelMotion(); panel='settings'; render(); return; }
  if ('lang' in d) {
    lang=lang==='zh'?'en':'zh';
    try { localStorage.setItem('runedeck.language',lang); } catch { storageFailed=true; }
    render(); root.querySelector<HTMLElement>('[data-lang]')?.focus(); return;
  }
  if ('home' in d || 'backTitle' in d) {
    choosingHero=false;run=undefined; clearSelection(); panel=null;
    try { sessionStorage.setItem('runedeck.screen','menu'); } catch { storageFailed=true; }
    render(); return;
  }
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
  if (!run) return;
  if (d.pile==='draw'||d.pile==='discard'||d.pile==='deck') { panel=d.pile; render(); return; }
  if (d.forgeMode==='fuse'||d.forgeMode==='imprint') {
    forge.mode=d.forgeMode; render(); root.querySelector<HTMLElement>(`[data-forge-mode="${d.forgeMode}"]`)?.focus(); return;
  }
  let changed=false;
  if (d.node) { changed=enterRoom(run,d.node); forge=defaultChoice(); }
  else if (d.reward!==undefined) changed=takeReward(run,d.reward==='skip'?null:Number(d.reward));
  else if (d.event!==undefined) changed=resolveEvent(run,Number(d.event));
  else if ('leave' in d) changed=leaveRoom(run);
  else if ('rest' in d) changed=rest(run);
  else if ('upgrade' in d) changed=upgrade(run,serviceIndex('upgrade'));
  else if (d.buy) changed=purchase(run,d.buy,serviceIndex(d.buy));
  else if ('forgeConfirm' in d) changed=forge.mode==='fuse'?forgeFuse(run,forge.base,forge.catalyst):forgeImprint(run,forge.base,forge.sigil);
  else if ('end' in d) finishTurn();
  else if (d.card!==undefined) selectCard(Number(d.card));
  else if (d.cell!==undefined) {
    const i=targets.findIndex(p=>p.x+WIDTH*p.y===Number(d.cell));
    if(i>=0){
      const cell = Number(d.cell);
      targetIndex = i;
      if (touchInput && e.detail > 0 && armedCell !== cell) {
        armedCell = cell;
        renderSelection();
      } else resolve();
    }
  }
  if(changed) {
    if ('forgeConfirm' in d) presentation.audio.play('forge');
    if (d.node && run.combat) presentation.audio.play('draw');
    afterAction();
  }
});
function aimFromElement(target: EventTarget|null): void {
  if (!(target instanceof Element) || panel) return;
  const card=target.closest<HTMLElement>('[data-card]');
  if (card) { selectCard(Number(card.dataset.card)); return; }
  const threat=target.closest<HTMLElement>('[data-inspect]');
  const enemyId=threat?.dataset.inspect;
  if (run?.combat && (selected<0 || threat?.classList.contains('enemy-row')) && inspected!==enemyId) {
    inspected=enemyId;
    paintIntent(root,run.combat,inspected,lang);
  }
  const cell=target.closest<HTMLElement>('[data-cell]');
  if (!cell) return;
  const i=targets.findIndex(p=>p.x+WIDTH*p.y===Number(cell.dataset.cell));
  if(i>=0 && i!==targetIndex){targetIndex=i;armedCell=undefined;renderSelection();}
}
function inputMode(touch: boolean): void {
  if (touchInput === touch) return;
  touchInput = touch;
  armedCell = undefined;
  renderSelection();
}
root.addEventListener('pointerover', e => { inputMode(e.pointerType === 'touch'); aimFromElement(e.target); });
root.addEventListener('pointerdown', e => inputMode(e.pointerType === 'touch'));
root.addEventListener('focusin',e=>aimFromElement(e.target));
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing) return;
  inputMode(false);
  const key=e.key.toLowerCase();
  if(panel && key==='escape'){e.preventDefault();closePanel();return;}
  if(e.target instanceof Element && e.target.matches('input,textarea,select')) return;
  if(key==='u' && run && (!panel || panel==='deck'||panel==='draw'||panel==='discard')){e.preventDefault();if(panel) closePanel();else{panel='deck';render();}return;}
  if(panel || run?.phase!=='combat') return;
  if(selected<0 && key.startsWith('arrow') && e.target instanceof HTMLElement && e.target.dataset.cell!==undefined){
    e.preventDefault();
    const next=nextBoardFocus(Number(e.target.dataset.cell),key);
    root.querySelector<HTMLElement>(`[data-cell="${next}"]`)?.focus();
    return;
  }
  if(/^[1-9]$/.test(key)){e.preventDefault();selectCard(Number(key)-1);}
  else if(key==='e'){e.preventDefault();finishTurn();}
  else if(key==='escape'){clearSelection();renderSelection();}
  else if(selected>=0 && (key.startsWith('arrow')||key==='tab')){
    e.preventDefault();const back=key==='arrowleft'||key==='arrowup'||e.shiftKey;
    targetIndex=(targetIndex+(back?-1:1)+targets.length)%targets.length;renderSelection();
  }else if(selected>=0 && (key==='enter'||key===' ')){e.preventDefault();resolve();}
});
render();
