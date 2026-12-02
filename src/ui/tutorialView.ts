import { cardCatalog } from '../engine/cards/catalog';
import { rangeTiles } from '../engine/cards/range';
import { stepsToReach } from '../engine/combat/freeStep';
import { getHero } from '../engine/combat/state';
import { forgedLessonCard,lessonMaterials,lessonNumber,type Lesson } from '../engine/tutorial/lesson';
import { battleView } from './battleView';
import { boardView } from './boardView';
import { cardArt } from './cardArt';
import { printedCost } from './handView';
import { escape,tr,type Lang } from './i18n';
import { fusedValues,resonanceTerm } from './resonanceView';
import { rangeBadge } from './spatialView';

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

function forge(lesson:Lesson,lang:Lang):string {
  const t=tr(lang),cards=lessonMaterials(lesson.swapped),product=forgedLessonCard(lesson.swapped);
  const log=lesson.battle.log;
  const start=log.map(e=>e.kind==='play' && e.detail==='shove').lastIndexOf(true);
  const hits=log.slice(start).filter(e=>e.kind==='damage' && e.unitId==='training-raider').map(e=>e.amount??0);
  const receipt=hits.join(' + ')+' = '+hits.reduce((sum,hp)=>sum+hp,0);
  return `<section class="panel tutorial-forge" data-tutorial-forge><p class="tutorial-receipt" data-tutorial-impact>${t('上一步 · 猛推 → 尖刺 → 撞墙','Last play · shove → spikes → wall')} <b>${receipt} ${t('伤害','damage')}</b></p><div class="tutorial-materials">${cards.map((c,i)=>
    `<article><div class="tutorial-art">${cardArt(c)}</div><div><small>${i?t('副牌 · 后结算','Catalyst · resolves second'):t('主牌 · 先结算','Base · resolves first')}</small>
      <h3>${escape(c.name[lang])}</h3><p>${escape(c.description[lang])}</p></div></article>`).join('')}</div>
    <button data-tutorial-swap>⇄ ${t('互换主／副','Swap materials')}</button>
    <div class="tutorial-product" data-tutorial-product><div class="tutorial-art">${cardArt(product)}</div><div><small>${t('融合预览','Fusion preview')}</small>
    <h2>${escape(product.name[lang])}</h2><p>${printedCost(product)} ${t('能量','Energy')} · ${rangeBadge(product,lang)}</p>
    ${resonanceTerm(product,lang)}${fusedValues(product,lang)}</div></div>
    <button class="primary" data-tutorial-fuse>${t('融合并试牌','Fuse and try it')}</button></section>`;
}

export function tutorialView(lesson:Lesson,lang:Lang,holding=false):string {
  const t=tr(lang),phase=holding && lesson.phase==='forge'?'shove':holding && lesson.phase==='complete'?'fusion':lesson.phase,state=lesson.battle;
  const n=lessonNumber(phase);
  const title=phase==='walk'?t('走进射程','Step into range'):phase==='shove'?t('把敌人推过尖刺','Push across the spikes'):
    phase==='forge'?t('把冰与火铸成一张牌','Forge frost and fire'):phase==='fusion'?t('用融合牌触发融化','Trigger Melt with your fusion'):t('三步练习完成','Tutorial complete');
  const context=t('实战教程','Field tutorial')+' · '+n+' / 3';
  const prompt=phase==='walk'?t('金色虚线是贴身射程。按 D 向右一步，或点两次青色 C2，让 D2 的敌人进入射程。',
      'The gold outline marks melee range. Press D or tap cyan C2 twice to bring the enemy at D2 into range.'):
    phase==='shove'?t('按 1 预览裂地猛推，按 Enter 确认。触屏点牌，再点 D2 预览，点第二次打出。留意 E2 的尖刺和它身后的墙。',
      'Press 1 to preview Tremor Shove and Enter to play. On touch, tap the card and then D2 twice. Watch the spikes at E2 and the wall behind them.'):
    phase==='forge'?t('主牌先结算，副牌随后结算。试试互换顺序，然后融合这两张牌。','The base resolves first, followed by the catalyst. Try swapping them, then fuse the pair.'):
    phase==='fusion'?t('按 1 选择融合牌，瞄准 D2 看融化预览，按 Enter 确认。触屏点牌，再点两次 D2。','Select your fusion with 1, preview Melt at D2, then press Enter. On touch, tap the card, then tap D2 twice.'):
    t('冰与火在 D2 触发了融化。','Frost and fire triggered Melt at D2.');
  const actions=`<div class="tutorial-actions">${phase==='complete'?`<button data-tutorial-restart>${t('从头练习','Practice again')}</button>`:`<button data-tutorial-retry>${t('重试本步','Retry this step')}</button>`}
    <button data-home>${phase==='complete'?t('返回标题','Return to title'):t('退出教程','Leave tutorial')}</button></div>`;
  const tools=`<section class="tutorial-guide"><p role="status">${prompt}</p>${actions}</section>`;
  const playable=phase==='walk' || phase==='shove' || phase==='fusion';
  let content:string;
  if(playable && (state.outcome==='active' || holding)){
    const card=cardCatalog.get('shove')!,index=state.hand.findIndex(c=>c.id===card.id);
    const guide=phase==='walk' || phase==='shove'?{range:rangeTiles(state,getHero(state),card),approach:stepsToReach(state,index).map(o=>o.step)}:undefined;
    content=battleView(state,1,lang,false,{title,context,tools,guide});
  }else{
    const header=`<header class="encounter-head"><div><p class="act-line"><span></span>${context}</p><h1>${title}</h1></div></header>`;
    const board=`<fieldset disabled class="puzzle-final-board"><legend>${t('结算后的棋盘','Resolved board')}</legend>${boardView(state,lang)}</fieldset>`;
    if(phase==='forge') content=header+tools+forge(lesson,lang)+board;
    else if(phase==='complete') content=header+`<section data-tutorial-complete class="tutorial-guide"><p role="status">${prompt}</p>${actions}</section>`+board;
    else content=header+`<section class="tutorial-guide"><p role="status">${t('这场练习已结束。重试本步可以继续练习。','This encounter ended. Retry this step to continue practicing.')}</p>${actions}</section>`+board;
  }
  return `<section class="tutorial-screen" data-tutorial-step="${n}" data-tutorial-phase="${phase}">${content}</section>`;
}
