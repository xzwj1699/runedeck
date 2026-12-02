import type { Lesson } from '../engine/tutorial/lesson';
import { tr,type Lang } from './i18n';

export function tutorialEntry(lang:Lang,seen:boolean,draft?:Lesson):string {
  const t=tr(lang);
  if(seen){
    const resume=draft && draft.phase!=='complete';
    return `<div class="tutorial-revisit"><button data-tutorial>${resume?t('继续实战教程','Resume tutorial'):t('重温实战教程','Replay tutorial')}</button></div>`;
  }
  return `<section class="tutorial-invite" data-tutorial-invite><div><h2>${t('30 秒实战教程','30-second tutorial')}</h2>
    <p>${t('走近敌人，击退撞墙，再亲手融合一张牌。','Step into range, knock an enemy into a wall, then forge a card.')}</p></div>
    <div class="tutorial-actions"><button class="primary" data-tutorial>${t('开始练习','Start tutorial')}</button><button data-dismiss-tutorial>${t('跳过教程','Skip tutorial')}</button></div></section>`;
}
