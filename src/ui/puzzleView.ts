import { puzzles } from '../engine/puzzles/catalog';
import { puzzleActionCount,puzzleResult,type PuzzleAttempt } from '../engine/puzzles/session';
import type { Profile } from '../engine/meta/profile';
import { heroCatalog } from '../engine/heroes';
import { battleView } from './battleView';
import { boardView } from './boardView';
import { escape,tr,type Lang } from './i18n';
import { icon } from './runes';

const numberOf=(id:string)=>id.slice(1);
const objective=(lang:Lang)=>tr(lang)('在当前回合内击败所有敌人。每次步移、出牌或结束回合都计一次行动，行动越少，纪录越好。撤回接敌步移会扣回这一步。','Defeat every enemy this turn. Each step, card play or end turn counts as one action. Fewer actions improve your personal best. Undoing an approach removes that step from your count.');
function score(n:number|undefined,lang:Lang):string {
  const t=tr(lang);
  return n===undefined?t('尚未破解','Unsolved'):t('最佳 '+n+' 次行动','Best · '+n+(n===1?' action':' actions'));
}
export function puzzleLibrary(profile:Profile,saved:PuzzleAttempt|undefined,lang:Lang):string {
  const t=tr(lang),resume=saved && puzzleResult(saved)==='active' && puzzles.find(p=>p.id===saved.id);
  const groups=[{name:t('战术入门','Tactical lessons'),levels:puzzles.slice(0,10)},{name:t('组合试炼','Combination trials'),levels:puzzles.slice(10)}];
  return `<header class="encounter-head"><div><p class="act-line"><span></span>${t('单回合挑战','One-turn challenges')}</p><h1>${t('大师残局','Master puzzles')}</h1></div><div class="puzzle-actions"><button data-workshop>${t('残局工坊','Puzzle workshop')}</button><button data-home>${t('返回主界面','Main menu')}</button></div></header>
    <section class="panel puzzle-list"><div class="puzzle-intro"><div><h2>${t('已破解','Solved')} ${Object.keys(profile.puzzleBests).length} / ${puzzles.length}</h2><p>${objective(lang)} ${t('最近一局自动保存。','Your latest attempt saves automatically.')}</p></div>${resume?`<button data-puzzle-resume>${t('继续残局','Resume puzzle')} · ${escape(resume.name[lang])}</button>`:''}</div>
    ${groups.map(g=>`<h3>${g.name}</h3><div class="puzzle-grid">${g.levels.map(p=>`<button data-puzzle="${p.id}" data-solved="${profile.puzzleBests[p.id]!==undefined}"><small>${numberOf(p.id)} / ${puzzles.length} · ${heroCatalog[p.hero].name[lang]}</small><strong>${escape(p.name[lang])}</strong><span>${score(profile.puzzleBests[p.id],lang)}</span></button>`).join('')}</div>`).join('')}</section>`;
}

export function puzzleRoom(attempt:PuzzleAttempt,profile:Profile,lang:Lang):string {
  const i=puzzles.findIndex(p=>p.id===attempt.id),p=puzzles[i],t=tr(lang);
  const name=escape(p.name[lang]),context=t('大师残局','Master puzzles')+' · '+numberOf(p.id)+' / '+puzzles.length;
  const n=puzzleActionCount(attempt),result=puzzleResult(attempt);
  const count=`<span data-puzzle-count="${n}">${t('行动','Actions')} <b>${n}</b></span>`;
  const list=`<button data-puzzle-list>${t('关卡列表','Puzzle list')}</button>`;
  const retry=`<button data-puzzle-retry>${t('重新挑战','Try again')}</button>`;
  if(result!=='active' && !attempt.awaitingResult){
    const won=result==='won',next=puzzles[i+1];
    return `<div class="encounter-head"><div><p class="act-line"><span></span>${context}</p><h1>${name}</h1></div></div>
      <section class="panel puzzle-outcome" data-puzzle-result="${result}" role="status"><h2>${won?t('残局已解','Puzzle solved'):t('挑战失败','Attempt ended')}</h2><p>${won?t('本回合内已击败全部敌人。','All enemies defeated in one turn.'):t('英雄阵亡或回合结束时仍有敌人存活。重新挑战可恢复开局。','The hero fell or enemies survived the turn. Retry to restore the starting position.')}</p>
      <div class="puzzle-score">${count}<span>${score(profile.puzzleBests[p.id],lang)}</span></div><div class="puzzle-actions">${won&&next?`<button class="primary" data-puzzle-next="${next.id}">${t('下一关','Next puzzle')} · ${escape(next.name[lang])}</button>`:''}${retry}${list}</div></section>
      <fieldset class="puzzle-final-board" disabled><legend>${t('终局棋盘','Final position')}</legend>${boardView(attempt.state,lang)}</fieldset>`;
  }
  const tools=`<section class="puzzle-tools" data-puzzle-tools><div><p>${objective(lang)}</p><details data-puzzle-hint="${p.id}"><summary>${t('查看提示','Show hint')}</summary><p>${escape(p.hint[lang])}</p></details></div><div class="puzzle-actions">${count}${retry}${list}</div></section>`;
  return battleView(attempt.state,1,lang,false,{context,title:p.name[lang],tools});
}

export function modeRecords(profile:Profile,lang:Lang):string {
  const t=tr(lang),best=profile.towerBest;
  return `<section class="mode-records"><h3>${icon('map')}${t('无尽星塔','Endless Star Tower')}</h3><p data-tower-best>${best.cycle ?
    t('最高第 '+((best.cycle-1)*3+best.act)+' 层 · 第 '+best.cycle+' 轮，第 '+best.act+' 幕，已进入 '+best.rooms+' 间房。','Best floor '+((best.cycle-1)*3+best.act)+' · cycle '+best.cycle+', act '+best.act+', '+best.rooms+' rooms entered.') : t('暂无攀塔纪录。完成普通或真结局后可进入星塔。','No tower record yet. Enter the tower after a standard or true ending.')}</p>
    <h3>${icon('target')}${t('大师残局','Master puzzles')} · ${Object.keys(profile.puzzleBests).length} / ${puzzles.length}</h3><ol>${puzzles.map(p=>`<li data-puzzle-best="${p.id}"><span>${escape(p.name[lang])}</span><b>${score(profile.puzzleBests[p.id],lang)}</b></li>`).join('')}</ol></section>`;
}
