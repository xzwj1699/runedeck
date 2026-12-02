import './style.css';
import { getHero } from './engine/combat/state';
import { cardEnergyCost, endTurn, playCard, validTargets } from './engine/combat/resolver';
import { previewCardPlay } from './engine/combat/preview';
import { fuseDeck, imprintDeck } from './engine/cards/fusion';
import { sigilIds } from './engine/cards/sigils';
import { createGalleryCombat, galleryDeck } from './engine/combat/gallery';
import { paintPreview, previewView } from './ui/previewView';
import { WIDTH } from './engine/grid';
import type { Pos } from './engine/types';
import { boardView, coord, enemiesView, statusText } from './ui/boardView';
import { defaultChoice, forgeView, legalChoice, type ForgeChoice } from './ui/forgeView';
import { cardName, handView, sigilList } from './ui/handView';
import { escape, tr, type Lang } from './ui/i18n';
import { icon, tokenArt } from './ui/runes';

const root = document.querySelector<HTMLDivElement>('#app')!;
const permanentDeck = galleryDeck();
let state = createGalleryCombat(2026,permanentDeck);
let forge: ForgeChoice | null = null;
let lang: Lang = 'zh';
let selected = -1;
let targets: Pos[] = [];
let targetIndex = 0;
let pile: 'draw' | 'discard' | 'deck' | null = null;

function clearSelection(): void {
  selected = -1;
  targetIndex = 0;
  targets = [];
}
function renderSelection(): void {
  const current = targets[targetIndex];
  root.querySelectorAll<HTMLElement>('[data-card]').forEach(el => {
    el.setAttribute('aria-pressed', String(Number(el.dataset.card) === selected));
  });
  root.querySelectorAll<HTMLElement>('[data-cell]').forEach(el => {
    const index = Number(el.dataset.cell);
    el.classList.toggle('legal', targets.some(p => p.x + WIDTH * p.y === index));
    el.classList.toggle('aim', !!current && current.x + WIDTH * current.y === index);
  });
  const hint = root.querySelector('.aim-readout');
  const t = tr(lang);
  const preview = current && previewCardPlay(state, selected, current);
  const view = preview ? previewView(state, preview, lang) : undefined;
  paintPreview(root, view);
  if (hint) hint.textContent = view ? state.hand[selected].name[lang] + ' → ' + coord(current) + ' · ' + view.summary : t('选择手牌以瞄准目标', 'Choose a card to aim');
}
function selectCard(index: number): void {
  if (index === selected || pile || forge || state.outcome !== 'active') return;
  const legal = validTargets(state, index);
  if (!legal.length) return;
  selected = index;
  targets = legal;
  targetIndex = 0;
  renderSelection();
}
function resolve(): void {
  if (targets[targetIndex] && playCard(state, selected, targets[targetIndex])) {
    clearSelection();
    render();
  }
}
function finishTurn(): void {
  if (state.outcome !== 'active') return;
  clearSelection();
  endTurn(state);
  render();
}

function overlay(): string {
  const t = tr(lang);
  if (forge) return `<dialog class="pile-dialog forge-dialog" aria-labelledby="forge-title"><div class="section-head"><h2 id="forge-title">${icon('rune')}${t('符文熔炉','Rune forge')}</h2><button data-close-forge aria-label="${t('关闭','Close')}">${icon('close')}</button></div>${forgeView(permanentDeck,forge,lang,t('锻造并重新挑战','Craft and restart encounter'))}</dialog>`;
  if (!pile) return '';
  const groups = { draw: t('抽牌堆','Draw pile'), discard: t('弃牌堆','Discard pile'), deck: t('整副牌组','Full deck') };
  const cards = pile === 'draw' ? state.drawPile : pile === 'discard' ? state.discardPile : [...state.hand, ...state.drawPile, ...state.discardPile];
  return `<dialog class="pile-dialog"><div class="section-head"><h2>${icon('deck')}${t('牌组', 'Deck')}</h2><button data-close aria-label="${t('关闭','Close')}">${icon('close')}</button></div><div class="tabs">${Object.entries(groups).map(([id,label]) => `<button data-pile="${id}" aria-pressed="${id === pile}">${label}</button>`).join('')}</div><div class="pile-list">${cards.map(c => `<div><strong>${cardName(c,lang)}</strong><small>${escape(c.description[lang])}${sigilList(c,lang,true)}</small><b>${c.cost}</b></div>`).join('') || t('暂无卡牌', 'No cards')}</div></dialog>`;
}
function render(): void {
  const t = tr(lang), hero = getHero(state);
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  root.innerHTML = `<header class="mast"><div class="mast-inner"><div class="brand">${icon('brand')}<div>弈界牌阵<small>RUNEDECK</small></div></div>
    <div class="header-actions"><button data-open-forge>${icon('rune')} ${t('熔炉','Forge')}</button><button data-pile="deck">${icon('deck')} ${t('牌组','Deck')} <kbd>U</kbd></button><button data-lang aria-label="${t('切换语言','Switch language')}"><b>中</b> / EN</button></div></div></header>
    <main class="shell"><div class="encounter-head"><div><p class="act-line"><span></span>${t('第一幕','ACT I')} &nbsp; / &nbsp; ${t('遭遇战','Encounter')}</p><h1>${t('碎石回廊','The Shattered Gallery')}</h1></div>
      <div class="turn"><i></i>${t('回合','Turn')} <b>${String(state.turn).padStart(2,'0')}</b></div></div>
    <div class="battle-layout"><div class="battle"><div class="board-heading"><h2>${icon('map')}${t('战术棋盘','Tactical board')}</h2><small><i class="dot ally"></i>${t('我方','Allies')}<i class="dot hostile"></i>${t('敌方','Enemies')}</small></div>
      ${boardView(state,lang)}<div class="aim-bar">${icon('target')}<span class="aim-readout" role="status"></span></div></div>
      <aside><section class="panel hero-panel"><div class="hero-title"><span class="hero-portrait">${tokenArt(hero.templateId,true)}</span><div><small>${t('当前英雄','Active hero')}</small><h2>${escape(hero.name[lang])}</h2></div></div>
        <div class="stat">${icon('heart')}${t('生命','Health')}<b>${hero.hp} / ${hero.maxHp}</b></div><div class="hp-track"><i style="width:${Math.max(0,hero.hp/hero.maxHp)*100}%"></i></div>
        <div class="stat">${icon('shield')}${t('格挡','Block')}<b>${hero.block}</b></div>
        <div class="stat energy">${icon('spark')}${t('能量','Energy')}<b>${state.energy} / ${state.maxEnergy}</b></div>${statusText(hero,lang) ? `<small class="status-line">${statusText(hero,lang)}</small>` : ''}</section>${enemiesView(state,lang)}</aside></div>
    <section class="hand"><div class="section-head"><h2>${icon('deck')}${t('手牌','Hand')} <small>${state.hand.length}</small></h2><div class="piles"><button data-pile="draw">${t('抽牌堆','Draw')} <b>${state.drawPile.length}</b></button><button data-pile="discard">${t('弃牌堆','Discard')} <b>${state.discardPile.length}</b></button></div></div>
      <div class="hand-cards">${handView(state.hand,state.energy,lang,card => cardEnergyCost(state,card))}</div></section>
    <footer><div class="hotkeys"><kbd>1–9</kbd> ${t('选牌','Select')} <kbd>← →</kbd> ${t('选目标','Aim')} <kbd>↵</kbd> ${t('出牌','Play')} <kbd>Esc</kbd> ${t('取消','Cancel')}</div>
    ${state.outcome === 'active' ? `<button class="primary" data-end>${t('结束回合','End turn')} <kbd>E</kbd> ${icon('arrow')}</button>` : `<div class="result" role="status"><b>${state.outcome === 'victory' ? t('战斗胜利','Victory') : t('战斗失败','Defeat')}</b> <button class="primary" data-restart>${t('再次挑战','Play again')}</button></div>`}</footer></main>${overlay()}`;
  renderSelection();
  root.querySelector('dialog')?.showModal();
}
function closePile(): void {
  pile = null;
  render();
  root.querySelector<HTMLElement>('.header-actions [data-pile]')?.focus();
}

function closeForge(): void {
  forge = null;
  render();
  root.querySelector<HTMLElement>('[data-open-forge]')?.focus();
}
root.addEventListener('change', event => {
  const select = event.target;
  if (!(select instanceof HTMLSelectElement) || !forge) return;
  const input = select.dataset.forgeInput;
  if (input === 'sigil') {
    const sigil = sigilIds.find(id => id === select.value);
    if (sigil) forge.sigil = sigil;
  } else if (input === 'base' || input === 'catalyst') forge[input] = Number(select.value);
  else return;
  forge = legalChoice(permanentDeck,forge);
  render();
  root.querySelector<HTMLElement>(`[data-forge-input="${input}"]`)?.focus();
});
root.addEventListener('click', event => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button');
  if (!button) return;
  const d = button.dataset;
  if ('lang' in d) { lang = lang === 'zh' ? 'en' : 'zh'; render(); root.querySelector<HTMLElement>('[data-lang]')?.focus(); }
  else if (d.pile === 'draw' || d.pile === 'discard' || d.pile === 'deck') { pile = d.pile; render(); }
  else if ('openForge' in d) { clearSelection(); forge = legalChoice(permanentDeck,defaultChoice()); render(); }
  else if ('closeForge' in d) closeForge();
  else if (forge && (d.forgeMode === 'fuse' || d.forgeMode === 'imprint')) {
    forge = legalChoice(permanentDeck,{...forge, mode:d.forgeMode}); render();
    root.querySelector<HTMLElement>(`[data-forge-mode="${d.forgeMode}"]`)?.focus();
  } else if (forge && 'forgeConfirm' in d) {
    const made = forge.mode === 'fuse' ? fuseDeck(permanentDeck,forge.base,forge.catalyst) : imprintDeck(permanentDeck,forge.base,forge.sigil);
    if (made) { state = createGalleryCombat(2026,permanentDeck); closeForge(); }
  } else if ('close' in d) closePile();
  else if ('restart' in d) { state = createGalleryCombat(2026,permanentDeck); clearSelection(); render(); }
  else if ('end' in d) finishTurn();
  else if (d.card !== undefined) selectCard(Number(d.card));
  else if (d.cell !== undefined) {
    const i = targets.findIndex(p => p.x + WIDTH*p.y === Number(d.cell));
    if (i >= 0) { targetIndex = i; resolve(); }
  }
});
function aimFromElement(element: EventTarget | null): void {
  if (!(element instanceof Element) || pile || forge) return;
  const card = element.closest<HTMLElement>('[data-card]');
  if (card) { selectCard(Number(card.dataset.card)); return; }
  const cell = element.closest<HTMLElement>('[data-cell]');
  if (!cell) return;
  const i = targets.findIndex(p => p.x + WIDTH*p.y === Number(cell.dataset.cell));
  if (i >= 0 && targetIndex !== i) { targetIndex = i; renderSelection(); }
}
root.addEventListener('pointerover', e => aimFromElement(e.target));
root.addEventListener('focusin', e => aimFromElement(e.target));
window.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
  const key = e.key.toLowerCase();
  if (forge) {
    if (key === 'escape') { e.preventDefault(); closeForge(); }
    return;
  }
  if (key === 'u' || (pile && key === 'escape')) {
    e.preventDefault();
    if (pile) closePile(); else { pile = 'deck'; render(); }
    return;
  }
  if (pile || state.outcome !== 'active') return;
  if (/^[1-9]$/.test(key)) { e.preventDefault(); selectCard(Number(key)-1); }
  else if (key === 'e') { e.preventDefault(); finishTurn(); }
  else if (key === 'escape') { clearSelection(); renderSelection(); }
  else if (selected >= 0 && (key.startsWith('arrow') || key === 'tab')) {
    e.preventDefault();
    const back = key === 'arrowleft' || key === 'arrowup' || e.shiftKey;
    targetIndex = (targetIndex + (back ? -1 : 1) + targets.length) % targets.length;
    renderSelection();
  } else if (selected >= 0 && (key === 'enter' || key === ' ')) { e.preventDefault(); resolve(); }
});
render();
