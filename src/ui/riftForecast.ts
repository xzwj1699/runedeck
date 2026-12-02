import { chronoForecast, SHARD_ID } from '../engine/combat/bosses/chrono';
import { sovereignForecast } from '../engine/combat/bosses/sovereign';
import type { CombatState } from '../engine/combat/state';
import { samePos } from '../engine/board';
import { tileNames } from '../engine/terrain';
import type { Pos, Unit } from '../engine/types';
import { escape, tr, type Lang } from './i18n';
import { coord } from './intentView';

export function riftCellLabel(boss: Unit | undefined, pos: Pos, lang: Lang): string {
  const t=tr(lang);
  if (boss?.timeRift && samePos(boss.timeRift,pos)) return t('时砂裂隙','Time rift');
  if (boss?.riftAnchor && samePos(boss.riftAnchor,pos)) return t('星盘锚点','Astrolabe anchor');
  return '';
}

export function riftForecastView(state: CombatState, boss: Unit | undefined, lang: Lang): string {
  const t=tr(lang);
  if (!boss) return '';
  if (boss.templateId==='chrono-maw') {
    const turns=chronoForecast(state,boss);
    const timers=[...state.hand,...state.drawPile,...state.discardPile].filter(c=>c.id===SHARD_ID && c.shardDue).map(c=>c.shardDue!);
    const due=timers.length ? Math.min(...timers) : undefined;
    const rift=boss.timeRift ? coord(boss.timeRift) : '—';
    return `<section class="panel intents boss-forecast"><h3>${t('时砂预告','Time forecast')}</h3>
      <p>${turns.map(({turn,intent})=>t('第 '+turn+' 回合','Turn '+turn)+' · '+escape(intent.name[lang])+' ('+t('基础','base ')+intent.amount+')').join('<br>')}</p>
      <p>${t('方向在该回合开始时锁定，半血后连招改变。','Facing locks at turn start. The combo changes at half HP.')}</p>
      <p>${t('将首领推入','Push the boss into')} ${rift}${t('，或打出传奇牌。每回合首次反噬破盾并造成 14 伤害。',' or play a Mythic. The first counter each turn breaks its shield and deals 14 damage.')}</p>
      ${due ? `<p>${t('待爆碎片 '+timers.length+' 张，下次于第 '+due+' 回合末爆发；每张 6 穿甲，花 1 能量拆除。',timers.length+' timed shard(s). Next detonation at the end of turn '+due+'. Each deals 6 piercing damage. Spend 1 Energy to disarm.')}</p>` : ''}</section>`;
  }
  if (boss.templateId==='rift-sovereign') {
    const law=sovereignForecast(state,boss);
    const directions={left:t('左','left'),right:t('右','right'),up:t('上','up'),down:t('下','down')};
    const anchor=law.anchor?coord(law.anchor):'—';
    const strip=law.strip.map(coord).join(' · ');
    return `<section class="panel intents boss-forecast"><h3>${t('裂隙法则','Rift law')}</h3>
      <p>${t('本回合还能损失 '+law.remaining+' 生命。阶段额度 '+law.cap+'，当前生命下限 '+law.floor+'。','Can lose '+law.remaining+' more HP this turn. Phase budget '+law.cap+', current HP floor '+law.floor+'.')}</p>
      <p>${law.claimed ? t('已锁定星盘，本回合移位与改写取消。','Astrolabe locked. This turn’s shift and rewrite are canceled.') :
        t('全盘向'+directions[law.direction]+'循环移动 1 格；'+strip+' 改写为'+tileNames[law.rewrite].zh+'。','All pieces wrap 1 tile '+directions[law.direction]+'. '+strip+' becomes '+tileNames[law.rewrite].en+'.')}</p>
      <p>${law.anchor ? t('踏入 '+anchor+' 可破盾、反噬 14 并锁定星盘。下一回合锚点冷却。','Step onto '+anchor+' to break the shield, deal 14 and lock the astrolabe. The anchor cools down next turn.') : t('锚点冷却中。本回合会执行已预告的移位与地形改写。','Anchor cooling down. This turn’s announced shift and rewrite will resolve.')}</p></section>`;
  }
  return '';
}
