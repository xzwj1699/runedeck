import { canEnterTower,canRetireTower,towerFloor,towerPressure,type RunState } from '../engine/run/runState';
import { tr,type Lang } from './i18n';
import { icon } from './runes';

export function towerEntry(run:RunState,lang:Lang):string {
  if(!canEnterTower(run)) return '';
  const t=tr(lang);
  const score=run.custom?'':t('你的结局与战绩已记录。',' Your expedition ending and score are recorded.');
  return `<section class="tower-invite"><h2>${t('无尽星塔','Endless Star Tower')}</h2><p>${t('带着当前牌组、传奇和遗物再走三幕。每完成三幕，星塔升一轮，敌人继续变强。','Carry your deck, Mythics and relics into three more acts. Each three-act cycle strengthens enemies.')}${score}</p><button data-tower-enter>${icon('map')}${t('进入无尽星塔','Enter the Endless Star Tower')}</button></section>`;
}
export function towerStatus(run:RunState,lang:Lang):string {
  if(!run.tower) return '';
  const t=tr(lang),{cycle,rooms}=run.tower,pressure=towerPressure(cycle);
  return `<section class="tower-status" data-tower-status><div><strong>${t('无尽星塔','Endless Star Tower')}</strong><span>${t('第 '+towerFloor(run)+' 层 · 第 '+cycle+' 轮 · 第 '+run.act+' 幕','Floor '+towerFloor(run)+' · Cycle '+cycle+' · Act '+run.act)}</span></div>
    <details><summary>${t('升阶规则','Cycle scaling')} · ${t('敌人生命','Enemy HP')} +${pressure.hpPercent}% · ${t('力量','Strength')} +${pressure.strength}</summary><p>${t('每三幕升一轮。每轮额外增加敌人生命 30% 和力量 2，叠加在原有进阶之上。已进入 '+rooms+' 间塔内房间。','Every three acts, enemies gain another 30% HP and 2 Strength on top of the expedition difficulty. Tower rooms entered: '+rooms+'.')}</p></details>
    ${canRetireTower(run)?`<button data-tower-retire>${t('退塔并结算','Retire and record score')}</button>`:''}</section>`;
}
export function towerEnding(run:RunState,lang:Lang):string {
  const tower=run.tower;
  if(!tower) return '';
  const t=tr(lang);
  return t('本次抵达星塔第 '+towerFloor(run)+' 层，进入 '+tower.rooms+' 间房。','Reached tower floor '+towerFloor(run)+' and entered '+tower.rooms+' rooms.');
}
