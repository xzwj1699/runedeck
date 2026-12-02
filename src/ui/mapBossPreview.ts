import { actBoss } from '../engine/run/actBoss';
import type { RunState } from '../engine/run/runState';
import { bossLaws } from './bossLaws';
import { escape,tr,type Lang } from './i18n';
import { tokenArt } from './runes';
import './mapBossPreview.css';

export function mapBossMarker(run:RunState,lang:Lang) {
  const boss=actBoss(run),law=bossLaws[boss.id];
  return {id:boss.id,name:boss.name[lang],law:law.name[lang],counter:law.counter[lang],art:tokenArt(boss.id,false)};
}

export function mapBossPreview(run:RunState,lang:Lang,boss=mapBossMarker(run,lang)):string {
  const t=tr(lang);
  return `<aside class="map-boss-preview" data-map-boss="${boss.id}" aria-label="${t('本幕首领','Act boss')}">
    ${boss.art}<div><small>${t('本幕首领','Act boss')}</small><strong>${escape(boss.name)}</strong>
    <p data-boss-counter><b>${escape(boss.law)}</b> · ${escape(boss.counter)}</p></div></aside>`;
}
