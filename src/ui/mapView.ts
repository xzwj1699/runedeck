import { beltView } from './charmBelt';
import { keyRing, riftMap } from './riftView';
import { mapBossMarker,mapBossPreview } from './mapBossPreview';
import { mutators } from '../engine/run/challenges';
import { actNames, roomNames, type MapNode } from '../engine/run/mapGen';
import { availableNodes, type RunState } from '../engine/run/runState';
import { relicStrip } from './relicStrip';
import { escape, tr, type Lang } from './i18n';
import { icon } from './runes';

export const actName = (act: number,lang: Lang) => actNames[act-1][lang];
export function runBar(run: RunState,lang: Lang): string {
  const t = tr(lang);
  const hero = run.combat?.units.find(u => u.kind === 'hero');
  const daily=run.daily;
  const challenge=daily ? `<details class="run-challenge"><summary>${t('每日','Daily')} · ${escape(daily.date)}</summary><ul>${daily.mutators.map(id=>`<li><b>${escape(mutators[id].name[lang])}</b> · ${escape(mutators[id].description[lang])}</li>`).join('')}</ul></details>` : run.ascension ? `<span>${t('进阶','Ascension')} ${run.ascension}</span>` : '';
  return `<div class="run-bar">${challenge}<span>${icon('heart')} <span data-run-hp>${hero?.hp ?? run.hp} / ${run.maxHp}</span></span><span>◈ ${run.gold} ${t('金币','gold')}</span>${run.tower?'':keyRing(run,lang)}${run.phase==='defeat'||run.phase==='victory'?'':relicStrip(run.relics,lang,run.phase==='combat'?run.combat:undefined)}</div>`+(run.phase==='combat' || run.phase==='defeat' || run.phase==='victory'?'':beltView(run.belt,run.relics,lang,false));
}
const marks = {battle:'⚔',elite:'♜',event:'?',shop:'◈',campfire:'♨',forge:'⚒',treasure:'✧',boss:'♛'};
const legendNames={...roomNames,battle:{zh:'战斗',en:'Battle'},campfire:{zh:'篝火',en:'Camp'},
  treasure:{zh:'宝藏',en:'Loot'},boss:{zh:'首领',en:'Boss'}};
export function roomLabel(type:MapNode['type'],act:number,lang:Lang):string {
  return type==='forge' && act>=2 ? tr(lang)('远古熔炉','Ancient Forge') : roomNames[type][lang];
}
export function mapView(run: RunState,lang: Lang): string {
  const boss=mapBossMarker(run,lang),bossPreview=mapBossPreview(run,lang,boss);
  if(run.act===4) return riftMap(run,lang,bossPreview);
  const t = tr(lang);
  const choices=availableNodes(run).slice().sort((a,b)=>a.lane-b.lane);
  const available=new Set(choices.map(n=>n.id));
  // Keep branching options in sight by centering on an actual node in the middle lane of this fork.
  const anchor=choices[Math.floor((choices.length-1)/2)];
  const nodes = new Map(run.map.map(n => [n.id,n]));
  const x = (n: MapNode) => (n.row+.5)*100, y = (n: MapNode) => (n.lane+.5)*75;
  const routes = run.map.flatMap(n => n.next.map(id => {
    const to = nodes.get(id)!;
    return `<line data-from="${escape(n.id)}" data-to="${escape(id)}" x1="${x(n)}" y1="${y(n)}" x2="${x(to)}" y2="${y(to)}" class="${run.visited.includes(n.id) && (available.has(id) || run.visited.includes(id)) ? 'traveled' : ''}"/>`;
  })).join('');
  const points=run.map.map(n=>{
    const canEnter=available.has(n.id),visited=run.visited.includes(n.id);
    const tag=canEnter?'button':'span';
    const state=canEnter?t('可前往','Reachable'):visited?t('已踏足','Visited'):t('仅查看','Inspect only');
    const label=roomLabel(n.type,run.act,lang);
    const intel=n.type==='boss'?escape([boss.name,boss.law,boss.counter].join(' · ')):'';
    const mark=n.type==='boss'?boss.art:marks[n.type];
    return `<${tag} data-node="${escape(n.id)}"${n===anchor?' data-map-anchor':''} data-room-type="${n.type}" data-row="${n.row}" data-lane="${n.lane}" class="map-node ${visited?'visited':''}" style="left:${x(n)/12}%;top:${y(n)/3}%" ${canEnter?'type="button"':'role="button" aria-disabled="true" tabindex="0"'} aria-label="${t('第','Row ')}${n.row+1}${t('层','')}, ${label} · ${state}${intel?' · '+intel:''}" ${intel?'title="'+intel+'"':''}><b aria-hidden="true">${mark}</b><small>${label}</small></${tag}>`;
  }).join('');
  const symbols=(Object.keys(marks) as MapNode['type'][]).map(type=>
    `<span data-legend-room="${type}" title="${roomLabel(type,run.act,lang)}"><b aria-hidden="true">${marks[type]}</b>${legendNames[type][lang]}</span>`).join('');
  return `<div class="encounter-head"><div><p class="act-line"><span></span>${t('第','Act ')}${run.act}${t('幕 · 分支星图',' · Star map')}</p><h1>${actName(run.act,lang)}</h1></div>${bossPreview}</div>
    <section class="panel chart"><h2>${icon('map')}${t('选择下一站','Choose your next room')}${anchor?`<small>${t('第 ','Floor ')}${anchor.row+1} / 12${t(' 层','')}</small>`:''}</h2><div class="chart-scroll" tabindex="0" role="region" aria-label="${t('分支星图','Branching star map')}"><div class="chart-sheet"><div class="chart-track"><svg viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">${routes}</svg>
      ${points}</div></div></div></section>
    <div class="chart-legend route-legend"><div class="room-symbols" tabindex="0" role="region" aria-label="${t('房间图例','Room legend')}">${symbols}</div>
      <div class="route-guide"><span><i class="route-up-key"></i>${t('上游','Approaches')}</span><span><i class="route-down-key"></i>${t('下游','Onward routes')}</span>
      <span class="route-key-help">${t('悬停或用方向键查看 · Home 返回可选层','Hover or use arrow keys to inspect · Home returns to the current floor')}</span>
      <span class="route-touch-help">${t('点节点查看 · 可前往的节点短按进入，长按查看','Tap to inspect · For reachable rooms, tap to enter or hold to inspect')}</span>
      <small>${t('种子','Seed')} ${run.seed}</small></div></div>`;
}
