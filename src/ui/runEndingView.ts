import { heroCatalog } from '../engine/heroes';
import { endingStats } from '../engine/run/runEnding';
import type { RunState } from '../engine/run/runState';
import { escape,tr,type Lang } from './i18n';
import { towerEntry,towerEnding } from './towerView';
import { buildCard } from './buildCard';
import './runEnding.css';

export function runEndingView(run:RunState,lang:Lang):string {
  const t=tr(lang),s=endingStats(run),counts=s.defeated;
  const count=(n:number|undefined)=>n===undefined?t('未记录','Unrecorded'):(counts?.partial?'≥ ':'')+n;
  const stats=[
    ['hero',t('职业','Hero'),heroCatalog[s.hero].name[lang]],
    ['seed',t('种子','Seed'),s.seed],
    ['act',run.tower?t('塔内幕数','Tower act'):t('抵达幕数','Act reached'),s.act],
    ['enemies',t('击败敌人（含首领）','Enemies defeated (including bosses)'),count(counts?.enemies)],
    ['bosses',t('击败首领','Bosses defeated'),count(counts?.bosses)],
    ['fusions',t('牌组融合牌','Fused cards in deck'),s.fusions],
    ['relics',t('持有遗物','Relics held'),s.relics],
  ];
  const legacy=counts?.partial?t('旧存档仅统计恢复后的击败数。','Defeats are counted from the point this older save was resumed.'):
    !counts?t('这份旧存档未记录击败数。','This older save has no defeat counts.'):'';
  const rift=run.phase==='victory' && run.act===4;
  const retryHint=run.daily?t('重试将保留每日挑战。同职业新局将开启普通远征。','Retry keeps this daily challenge. A fresh seed starts a standard expedition.'):
    run.custom?t('两种重开方式均保留本局自定义变律。','Both restarts keep this expedition’s custom modifiers.'):'';
  return `<section class="run-ending" data-run-ending="${run.phase}">
    ${rift?`<p class="ending-seal">✦ ${run.custom?t('三把秘钥已完成使命。裂隙主宰败退。','The three keys have served their purpose. The Rift Sovereign has fallen.'):t('三把秘钥已完成使命。裂隙主宰败退，你的图鉴已留下「裂隙归寂」徽章。','The Rift Sovereign has fallen. The Riftfall badge now marks your codex.')}</p>`:''}
    <p>${run.tower?towerEnding(run,lang):t('已踏足 ','Rooms visited · ')+s.rooms+t(' 间房','')}</p>
    <dl class="ending-stats">${stats.map(([id,label,value])=>`<div><dt>${label}</dt><dd data-ending-stat="${id}">${escape(String(value))}</dd></div>`).join('')}</dl>
    ${legacy?`<p class="ending-note">${legacy}</p>`:''}
    <div class="ending-actions"><button class="primary" data-retry-seed>${t('同种子重试','Retry same seed')}</button><button data-retry-hero>${t('同职业再来一局','New seed, same hero')}</button><button data-home>${t('返回主界面','Main menu')}</button></div>
    ${retryHint?`<p class="ending-note">${retryHint}</p>`:''}${buildCard(run,lang)}${towerEntry(run,lang)}</section>`;
}
