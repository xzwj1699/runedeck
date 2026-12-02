import { charmCatalog } from '../engine/charms/catalog';
import { getHero,type CombatState } from '../engine/combat/state';
import { combatDifference } from '../engine/combat/preview';
import type { BattleReplay } from '../engine/replay/recording';
import { boardView } from './boardView';
import { coord } from './intentView';
import { escape, tr, type Lang } from './i18n';
import { actName } from './mapView';
import { previewView } from './previewView';
import { icon } from './runes';
import type { Highlight } from './replayShelf';

export interface ReplayViewState {
  record?:BattleReplay; frame?:CombatState; previous?:CombatState;
  cursor:number; speed:number; playing:boolean; code:string; error:boolean;
}

function battleName(record:BattleReplay,lang:Lang):string {
  const boss=record.initial.units.find(u=>u.boss);
  const enemy=boss??record.initial.units.find(u=>u.kind==='enemy' && u.hp>0);
  return escape(getHero(record.initial).name[lang])+' · '+escape(enemy?.name[lang]??actName(record.act,lang));
}

export function currentFrame(view:ReplayViewState,lang:Lang):string {
  const t=tr(lang),{record,frame,previous,cursor}=view;
  if(!record || !frame) return '<p class="replay-empty">'+t('完成一场战斗，或贴入 RR1 回放码。','Finish a battle or import an RR1 replay code.')+'</p>';
  const input=record.actions[cursor-1];
  const action=!input?t('起始局面','Opening position'):input.kind==='end'?t('结束回合','End turn'):
    input.kind==='approach'?t('迈步接牌','Approach')+' → '+coord(input.pos):
    input.kind==='undo-approach'?t('撤销步移','Undo approach'):
    input.kind==='reset'?t('重置本回合','Reset turn'):
    input.kind==='charm'?t('使用','Use')+' '+charmCatalog.get(input.charmId)!.name[lang]+' → '+coord(input.pos):
    input.kind==='discard-charm'?t('丢弃','Discard')+' '+charmCatalog.get(input.charmId)!.name[lang]:
    input.kind==='step'?t('战术步移','Free step')+' → '+coord(input.pos):
    (previous?.hand[input.index]?.name[lang]??input.cardId)+' → '+coord(input.pos);
  const summary=input?.kind==='undo-approach'?t('已回到本次步移之前。','Restored the position before this step.'):input?.kind==='reset'?t('已还原回合起点，本场重置次数已用尽。','Turn opening restored. This battle’s reset has been spent.'):
    previous?previewView(previous,combatDifference(previous,frame),lang).summary:'';
  const total=record.actions.length;
  const outcome=frame.outcome==='victory'?t('胜利','Victory'):frame.outcome==='defeat'?t('落败','Defeat'):t('交战中','In battle');
  return `<section class="replay-position"><div class="replay-heading"><h3>${battleName(record,lang)}</h3><span>${actName(record.act,lang)} · ${t('回合','Turn')} ${frame.turn} · ${outcome}</span></div>
    <div data-replay-board>${boardView(frame,lang,record.act)}</div>
    <div class="replay-readout" role="status"><strong data-replay-cursor="${cursor}">${t('行动','Action')} ${cursor} / ${total}</strong>
    <span>${escape(action)} · ${t('能量','Energy')} ${frame.energy} · ${t('步移','Steps')} ${frame.custom?.includes('endless-steps')?'∞':frame.freeSteps}</span></div>
    <div class="replay-transport"><button data-replay-reset ${cursor?'':'disabled'}>${t('回到开局','Restart')}</button><button data-replay-prev ${cursor?'':'disabled'}>${t('上一步','Previous')}</button>
    <button data-replay-play class="primary" aria-pressed="${view.playing}" ${total?'':'disabled'}>${view.playing?t('暂停','Pause'):t('播放','Play')}</button><button data-replay-next ${cursor<total?'':'disabled'}>${t('下一步','Next')}</button>
    <label>${t('速度','Speed')} <select data-replay-speed>${[1,2,4].map(n=>`<option value="${n}" ${view.speed===n?'selected':''}>${n}×</option>`).join('')}</select></label></div>
    <p data-replay-delta>${escape(summary)}</p><p class="replay-hand">${t('手牌','Hand')} · ${frame.hand.map(c=>escape(c.name[lang])).join(' · ')||'—'}</p></section>`;
}

export function replayBody(view:ReplayViewState,entries:Highlight[],lang:Lang,unsaved:boolean):string {
  const t=tr(lang);
  return `<div class="section-head"><h2 id="replay-title">${icon('rune')}${t('战局回放','Battle replays')}</h2>
    <div class="journal-tools"><button data-book-lang aria-label="${t('切换语言','Switch language')}">中 / EN</button><button data-close aria-label="${t('关闭回放','Close replays')}">${icon('close')}</button></div></div>
    <div class="replay-layout">${currentFrame(view,lang)}<aside class="replay-library">${entries.length?'<h3>'+t('最近战斗与高光','Recent battles and highlights')+'</h3>':''}
    <div class="replay-entries">${entries.map(({record},i)=>`<button data-replay-entry="${i}" aria-pressed="${view.record===record}"><strong>${battleName(record,lang)}</strong>
      <small>${record.final.outcome==='victory'?t('胜利','Victory'):t('落败','Defeat')} · ${record.actions.length} ${t('次行动','actions')}</small></button>`).join('')}</div>
    <label class="replay-code">${t('回放码','Replay code')}<textarea data-replay-code rows="2" placeholder="RR1:…" spellcheck="false">${escape(view.code)}</textarea></label>
    <div class="replay-share"><button data-replay-export ${view.record?'':'disabled'}>${t('导出回放码','Export code')}</button><button data-replay-import>${t('导入回放','Import replay')}</button></div>
    <p data-replay-error role="status">${view.error?t('回放码无效或规则版本不兼容。','Invalid replay or incompatible rules version.'):''}</p>
    ${unsaved?`<p>${t('本地回放存储不足或不可用，可导出本页回放码。','Local replay storage is unavailable or full. Export a code to keep this replay.')}</p>`:''}</aside></div>`;
}
