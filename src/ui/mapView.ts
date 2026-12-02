import { beltView } from './charmBelt';
import { keyRing, riftMap } from './riftView';
import { mutators } from '../engine/run/challenges';
import { actNames, roomNames, type MapNode } from '../engine/run/mapGen';
import { availableNodes, type RunState } from '../engine/run/runState';
import { relicCatalog } from '../engine/relics/catalog';
import { escape, tr, type Lang } from './i18n';
import { icon } from './runes';

export const actName = (act: number,lang: Lang) => actNames[act-1][lang];
export function runBar(run: RunState,lang: Lang): string {
  const t = tr(lang);
  const hero = run.combat?.units.find(u => u.kind === 'hero');
  const daily=run.daily;
  const challenge=daily ? `<details class="run-challenge"><summary>${t('每日','Daily')} · ${escape(daily.date)}</summary><ul>${daily.mutators.map(id=>`<li><b>${escape(mutators[id].name[lang])}</b> · ${escape(mutators[id].description[lang])}</li>`).join('')}</ul></details>` : run.ascension ? `<span>${t('进阶','Ascension')} ${run.ascension}</span>` : '';
  return `<div class="run-bar">${challenge}<span>${icon('heart')} <span data-run-hp>${hero?.hp ?? run.hp} / ${run.maxHp}</span></span><span>◈ ${run.gold} ${t('金币','gold')}</span>${run.tower?'':keyRing(run,lang)}<details class="relic-bar"><summary>${icon('rune')} ${t('遗物','Relics')} · ${run.relics.length}</summary><ul>${run.relics.map(id => {
    const relic = relicCatalog.get(id);
    return relic ? `<li><b>${escape(relic.name[lang])}</b> ${escape(relic.description[lang])}</li>` : '';
  }).join('')}</ul></details></div>`+(run.phase==='combat' || run.phase==='defeat' || run.phase==='victory'?'':beltView(run.belt,run.relics,lang,false));
}
const marks = {battle:'⚔',elite:'♜',event:'?',shop:'◈',campfire:'♨',forge:'⚒',treasure:'✧',boss:'♛'};
export function roomLabel(type:MapNode['type'],act:number,lang:Lang):string {
  return type==='forge' && act>=2 ? tr(lang)('远古熔炉','Ancient Forge') : roomNames[type][lang];
}
export function mapView(run: RunState,lang: Lang): string {
  if(run.act===4) return riftMap(run,lang);
  const t = tr(lang);
  const choices=availableNodes(run).slice().sort((a,b)=>a.lane-b.lane);
  const available=new Set(choices.map(n=>n.id));
  // Keep branching options in sight by centering on an actual node in the middle lane of this fork.
  const anchor=choices[Math.floor((choices.length-1)/2)];
  const nodes = new Map(run.map.map(n => [n.id,n]));
  const x = (n: MapNode) => (n.row+.5)*100, y = (n: MapNode) => (n.lane+.5)*75;
  const routes = run.map.flatMap(n => n.next.map(id => {
    const to = nodes.get(id)!;
    return `<line x1="${x(n)}" y1="${y(n)}" x2="${x(to)}" y2="${y(to)}" class="${run.visited.includes(n.id) && (available.has(id) || run.visited.includes(id)) ? 'traveled' : ''}"/>`;
  })).join('');
  return `<div class="encounter-head"><div><p class="act-line"><span></span>${t('第','Act ')}${run.act}${t('幕 · 分支星图',' · Star map')}</p><h1>${actName(run.act,lang)}</h1></div></div>
    <section class="panel chart"><h2>${icon('map')}${t('选择下一站','Choose your next room')}${anchor?`<small>${t('第 ','Floor ')}${anchor.row+1} / 12${t(' 层','')}</small>`:''}</h2><div class="chart-scroll" tabindex="0" role="region" aria-label="${t('分支星图','Branching star map')}"><div class="chart-sheet"><div class="chart-track"><svg viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">${routes}</svg>
      ${run.map.map(n => `<button data-node="${escape(n.id)}"${n===anchor?' data-map-anchor':''} data-room-type="${n.type}" class="map-node ${run.visited.includes(n.id) ? 'visited' : ''}" style="left:${x(n)/12}%;top:${y(n)/3}%" ${available.has(n.id) ? '' : 'disabled'} aria-label="${t('第','Row ')}${n.row+1}${t('层','')}, ${roomLabel(n.type,run.act,lang)}"><b>${marks[n.type]}</b><small>${roomLabel(n.type,run.act,lang)}</small></button>`).join('')}</div></div></div></section>
    <div class="chart-legend"><span>◉ ${t('可前往','Reachable')}</span><span>● ${t('已踏足','Visited')}</span><small>${t('种子','Seed')} ${run.seed}</small></div>`;
}
