import { puzzleTitles } from '../engine/puzzles/titles';
import type { Profile } from '../engine/meta/profile';
import { tr,escape,type Lang } from './i18n';
import { icon } from './runes';

const puzzles=Object.values(puzzleTitles);
function score(n:number|undefined,lang:Lang):string {
  const t=tr(lang);
  return n===undefined?t('尚未破解','Unsolved'):t('最佳 '+n+' 次行动','Best · '+n+(n===1?' action':' actions'));
}
export function modeRecords(profile:Profile,lang:Lang):string {
  const t=tr(lang),best=profile.towerBest;
  return `<section class="mode-records"><h3>${icon('map')}${t('无尽星塔','Endless Star Tower')}</h3><p data-tower-best>${best.cycle ?
    t('最高第 '+((best.cycle-1)*3+best.act)+' 层 · 第 '+best.cycle+' 轮，第 '+best.act+' 幕，已进入 '+best.rooms+' 间房。','Best floor '+((best.cycle-1)*3+best.act)+' · cycle '+best.cycle+', act '+best.act+', '+best.rooms+' rooms entered.') : t('暂无攀塔纪录。完成普通或真结局后可进入星塔。','No tower record yet. Enter the tower after a standard or true ending.')}</p>
    <h3>${icon('target')}${t('大师残局','Master puzzles')} · ${Object.keys(profile.puzzleBests).length} / ${puzzles.length}</h3><ol>${puzzles.map(p=>`<li data-puzzle-best="${p.id}"><span>${escape(p.name[lang])}</span><b>${score(profile.puzzleBests[p.id],lang)}</b></li>`).join('')}</ol></section>`;
}
