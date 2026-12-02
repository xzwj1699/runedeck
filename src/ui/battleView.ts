import './desktopBattle.css';
import { beltView } from './charmBelt';
import { afterimagePanel } from './afterimageView';
import { bossIntro, bossLawView } from './bossView';
import { riftForecastView } from './riftForecast';
import { stepControlView } from './spatialView';
import { getHero, type CombatState } from '../engine/combat/state';
import { canResetTurn } from '../engine/combat/turnReset';
import { cardEnergyCost } from '../engine/combat/resolver';
import { boardView, enemiesView, statusText,type RangeGuide } from './boardView';
import { handView } from './handView';
import { escape, tr, type Lang } from './i18n';
import { icon, tokenArt } from './runes';
import { actName } from './actName';

export function battleView(state: CombatState, act: number, lang: Lang, showIntro=false, heading?:{title:string;context:string;tools:string;guide?:RangeGuide}): string {
  const t = tr(lang), hero = getHero(state);
  const resetText=t('每场一次，恢复本回合开局的棋盘、手牌、能量和行动记录。','Once per battle, restore the opening board, hand, Energy and action log of this turn.');
  const resetHint=!state.turnResetUsed && !canResetTurn(state)?t('从下回合开始可用。','Available from the start of next turn.'):resetText;
  const boss = state.units.find(u => u.boss && (u.hp>0 || state.outcome!=='active'));
  const elite = state.units.some(u => u.affix && (u.hp>0 || state.outcome!=='active'));
  const label = boss ? t('首领战','Boss battle') : elite ? t('精英战','Elite encounter') : t('遭遇战','Encounter');
  return `<section class="battle-table" data-battle-table><div class="battle-top"><div class="encounter-head"><div><p class="act-line"><span></span>${heading ? escape(heading.context) : t('第','Act ')+act+t('幕','')+' &nbsp; / &nbsp; '+label}</p><h1>${heading ? escape(heading.title) : boss ? escape(boss.name[lang]) : actName(act,lang)}</h1></div>
      <div class="turn"><i></i>${t('回合','Turn')} <b>${String(state.turn).padStart(2,'0')}</b></div></div>
    ${beltView(state.belt,state.relics,lang,true)}</div>${heading?.tools??''}
    <div class="battle-layout"><div class="battle"><div class="board-heading"><h2>${icon('map')}${t('战术棋盘','Tactical board')}</h2><small><i class="dot ally"></i>${t('我方','Allies')}<i class="dot hostile"></i>${t('敌方','Enemies')}</small></div>
      <span hidden data-context-home></span><div data-battle-context>${boss && showIntro ? bossIntro(state,boss,lang) : ''}${boss ? bossLawView(state,boss,lang) : ''}${afterimagePanel(state,lang)}</div>${boardView(state,lang,act,heading?.guide)}${stepControlView(state,lang)}<div class="battle-readouts" tabindex="0" role="region" aria-label="${t('行动与意图预览','Action and intent previews')}"><div class="aim-bar">${icon('target')}<div><span class="aim-readout" role="status"></span><small class="approach-hint" hidden></small><small class="touch-aim-hint" hidden></small></div></div><div class="threat-readout" role="status" hidden></div></div></div>
      <aside class="battle-dossier"><div class="battle-side-list" data-battle-sidebar tabindex="0" role="region" aria-label="${t('战场情报','Battle intel')}"><span hidden data-context-dock></span><section class="panel hero-panel"><div class="hero-title"><span class="hero-portrait">${tokenArt(hero.templateId,true)}</span><div><small>${t('当前英雄','Active hero')}</small><h2>${escape(hero.name[lang])}</h2></div></div>
        <div class="stat">${icon('heart')}${t('生命','Health')}<b>${hero.hp} / ${hero.maxHp}</b></div><div class="hp-track"><i style="width:${Math.max(0,hero.hp/hero.maxHp)*100}%"></i></div>
        <div class="stat">${icon('shield')}${t('格挡','Block')}<b>${hero.block}</b></div>
        <div class="stat energy">${icon('spark')}${t('能量','Energy')}<b>${state.energy} / ${state.maxEnergy}</b></div>${state.charmEcho?`<small data-charm-echo>${t('待用回响 · 下张牌重复结算','Echo ready · repeat the next card')}</small>`:''}${state.landingStrike?`<small class="resonance-term">${t('下次直接攻击穿甲并加伤','Next direct hit pierces and gains')} +${state.landingStrike}</small>`:''}${statusText(hero,lang) ? `<small class="status-line">${statusText(hero,lang)}</small>` : ''}</section>${enemiesView(state,lang)}${boss && boss.hp>0?riftForecastView(state,boss,lang):''}</div><span hidden data-keywords-dock></span></aside></div>
    <section class="hand" data-battle-hand><div class="section-head"><h2>${icon('deck')}${t('手牌','Hand')} <small>${state.hand.length}</small></h2><div class="piles"><button data-pile="draw">${t('抽牌堆','Draw')} <b>${state.drawPile.length}</b></button><button data-pile="discard">${t('弃牌堆','Discard')} <b>${state.discardPile.length}</b></button></div></div>
      <div class="hand-cards" style="--hand-count:${Math.max(1,state.hand.length)}">${handView(state.hand,state.energy,lang,card => cardEnergyCost(state,card),state.relics)}</div><span hidden data-keywords-home></span><div id="card-keyword-details" class="card-keywords" data-card-keywords role="region" aria-label="${t('卡牌关键词','Card keywords')}" aria-keyshortcuts="K" tabindex="0" hidden></div></section>
    <footer><div class="hotkeys"><kbd>${state.custom?.includes('deep-hand')?'1–9 · 0 · −':'1–9'}</kbd> ${t('选牌','Select')} <kbd>Tab</kbd> ${t('选目标','Aim')} <kbd>↵</kbd> ${t('出牌','Play')} <kbd>WASD</kbd> ${t('步移','Step')} <kbd>M</kbd> ${t('预览步移','Inspect step')} <kbd>?</kbd> ${t('帮助','Help')} <kbd>Esc</kbd> ${t('取消','Cancel')}</div>
    <div class="turn-actions"><button type="button" data-turn-reset aria-keyshortcuts="R" ${canResetTurn(state)?'':'disabled'} title="${resetHint}">${t('回溯本回合（','Rewind turn (')}${state.turnResetUsed?0:1}/1${t('）',')')} <kbd>R</kbd></button><button class="primary" data-end>${t('结束回合','End turn')} <kbd>E</kbd> ${icon('arrow')}</button></div></footer></section>`;
}
