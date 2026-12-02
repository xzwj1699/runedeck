import { astralPlays, STAR_LASER_DAMAGE } from '../engine/combat/bosses/astral';
import { openingFloor } from '../engine/combat/bosses/openingWard';
import { sovereignForecast } from '../engine/combat/bosses/sovereign';
import { stoneDirectMultiplier } from '../engine/combat/bosses/stone';
import type { CombatState } from '../engine/combat/state';
import type { Text, Unit } from '../engine/types';
import { escape, tr, type Lang } from './i18n';
import { coord } from './intentView';
import { icon, tokenArt } from './runes';

const words=(zh:string,en:string):Text=>({zh,en});
const laws:Record<string,{name:Text; counter:Text; rule:Text}> = {
  'monolith-warden':{
    name:words('共振岩壳','Resonant shell'),
    counter:words('把守卫与共振石柱撞在一起，击碎岩壳并打断重击。','Ram the Warden into its pillar, or the pillar into the Warden, to break its shell and interrupt a heavy strike.'),
    rule:words('岩壳抵消 40% 普通直伤。撞柱造成 14 穿甲、施加 2 易伤，岩壳到下回合结束才恢复。半血后当心地震产生的边缘尖刺与裂隙。','The intact shell cuts direct physical damage by 40%. A pillar impact deals 14 piercing and applies 2 Vulnerable, leaving the shell open through the next turn. Below half HP, quakes fracture the board edges.'),
  },
  'chain-warden':{
    name:words('铁链封行','Shackled row'),
    counter:words('推动或换位典狱长，扯断铁锚，解除锁行与钩击。','Push or swap the Warden to snap its anchor, free the row and interrupt the hook.'),
    rule:words('钩击时锁住英雄所在横行，沿链拖向陷阱。锁行期间位移首领可清空其格挡并施加 2 易伤。','The hook locks the hero’s row and reels its first target toward a trap. Displacing the Warden while the row is locked removes its Block and applies 2 Vulnerable.'),
  },
  'twin-crucible':{
    name:words('双极炉心','Polar furnace'),
    counter:words('将反极炉核撞向熔炉，或在首领格触发克制反应，清空炉心蓄能。','Ram the opposite core into the Crucible or trigger a counter-reaction on its tile to empty the charge.'),
    rule:words('熔炉每回合交替火冰极性，免疫同极伤害，异极及融化增伤 50%。反极融化或雷触发的过载／超导可使炉心过载，造成 22 穿甲并清空全场格挡。蓄满三格会爆发 18 点全场伤害。','Polarity alternates each turn. Matching elements deal zero damage, opposite elements and Melt deal 50% more. Counter-Melt or a Shock-triggered Overload/Superconduct on the Crucible discharges it for 22 piercing and clears all Block. Three charges unleash an 18-damage eruption.'),
  },
  'voltaic-loom':{
    name:words('铜网回路','Copper circuit'),
    counter:words('用火或冰覆盖标记的铜网节点，切断放电并反噬织机。','Paint Fire or Frost over the marked junction to interrupt the discharge and damage the Loom.'),
    rule:words('每两回合对首领连通铜网上的单位放电。第一阶段放电 14、断路反噬 18，第二阶段升为 20 和 24。','Every second turn the Loom discharges through its connected mesh. Discharge deals 14 and a circuit break deals 18 in Phase I, rising to 20 and 24 in Phase II.'),
  },
  'astral-grandmaster':{
    name:words('星轨与天元','Starline and seals'),
    counter:words('推歪任一星镜切断星轨，或把织弈者送入两镜之间承受激光。','Push either mirror out of alignment to sever the starline, or move the Grandmaster between the mirrors to take its own beam.'),
    rule:words('回合末，两镜间的所有单位受到 '+STAR_LASER_DAMAGE+' 伤害。单回合每第 5 张牌让首领获得 6 格挡并改写脚下地纹。第二阶段，英雄或造物占住任一天元格后，下回合能量 +1、主动伤害 +4。无人占领时首领恢复 6 生命并强化攻击。','At turn end, all units between aligned mirrors take '+STAR_LASER_DAMAGE+' damage. Every fifth card each turn gives the boss 6 Block and rewrites its tile. In Phase II, finish the turn with the hero or a construct on either seal for +1 Energy and +4 active damage next turn. An unclaimed seal instead heals the boss for 6 and strengthens its attacks.'),
  },
  'chrono-maw':{
    name:words('时砂逆流','Chronal recoil'),
    counter:words('把吞噬者推入时砂裂隙，或打出传奇牌，击破时盾。','Push the Maw into the time rift or play a Mythic card to break its shield.'),
    rule:words('每回合首次反噬清空首领格挡并造成 14 穿甲。首领每回合注入一张定时碎片，下回合结束前可花 1 能量拆除，否则从任意牌堆引爆，造成 6 穿甲。','The first recoil each turn clears the boss’s Block and deals 14 piercing. One timed shard enters your deck every turn. Spend 1 Energy to disarm it by the end of the following turn or take 6 piercing from any pile.'),
  },
  'rift-sovereign':{
    name:words('终极星盘','Sovereign astrolabe'),
    counter:words('让英雄踏上星盘锚点，击穿星盾并锁盘一回合，随后锚点冷却一回合。','Step onto the astrolabe anchor to break the shield and lock this turn’s board. The anchor cools down next turn.'),
    rule:words('未锁定的星盘会在回合末循环移动全场棋子并改写一条地纹。占锚破盾并反噬 14，下一回合锚点冷却，无法连续锁盘。伤害额度限制所有伤害来源，前两回合还受生命下限保护。','An unlocked astrolabe shifts all pieces and rewrites one strip of terrain at turn end. Claim the anchor to break the shield and deal 14 damage. The anchor cools down for the following turn. The turn budget applies to all damage, with additional HP floors on turns one and two.'),
  },
};

export function polarityName(p:Unit['polarity'],lang:Lang):string {
  const t=tr(lang);
  return p==='FIRE'?t('赤阳 · 火','Solar · Fire'):t('玄阴 · 冰','Lunar · Frost');
}

function wardText(state:CombatState,boss:Unit,lang:Lang):string {
  const floor=openingFloor(state,boss) || (boss.templateId==='rift-sovereign'?sovereignForecast(state,boss).floor:0);
  return floor ? tr(lang)('本回合生命下限 '+floor,'HP floor this turn '+floor) : '';
}

function liveLaw(state:CombatState,boss:Unit,lang:Lang):string {
  const t=tr(lang);
  if(boss.templateId==='monolith-warden') return stoneDirectMultiplier(state,boss)<1?t('岩壳完整','Shell intact'):t('岩壳已破','Shell open');
  if(boss.templateId==='twin-crucible') {
    const charge=boss.charge??0;
    return polarityName(boss.polarity,lang)+' · '+t('蓄能','Charge')+' '+charge+'/3 <span class="charge-pips" data-core-charge aria-hidden="true">'+[1,2,3].map(i=>'<i data-filled="'+(i<=charge)+'"></i>').join('')+'</span>';
  }
  if(boss.templateId==='astral-grandmaster'){
    const reply=t('棋手回应','Gambit reply')+' '+astralPlays(state)%5+'/5';
    return state.starPowerTurn===state.turn ? reply+' · '+t('天元之力 · 主动伤害 +4','Star power · active damage +4') : reply;
  }
  if(boss.templateId==='chain-warden') return boss.lockedRow===undefined?t('无锁行','No row shackled'):t('锁定第 '+(boss.lockedRow+1)+' 行','Row '+(boss.lockedRow+1)+' shackled');
  if(boss.templateId==='voltaic-loom') return boss.circuitNode?t('节点','Junction')+' '+coord(boss.circuitNode)+' · '+t('蓄能','Charge')+' '+(boss.charge??0)+'/2':t('铜网断路','Circuit broken');
  if(boss.templateId==='chrono-maw') return boss.timeRift?t('时砂裂隙','Time rift')+' '+coord(boss.timeRift):'';
  const law=sovereignForecast(state,boss);
  return law.claimed?t('星盘已锁','Astrolabe locked'):t('本回合剩余额度','HP budget remaining')+' '+law.remaining;
}

export function bossIntro(state:CombatState,boss:Unit,lang:Lang):string {
  const law=laws[boss.templateId],t=tr(lang);
  if(!law) return '';
  const ward=wardText(state,boss,lang);
  return `<section class="boss-intro" data-boss-intro="${escape(boss.templateId)}" aria-label="${t('首领登场','Boss entrance')}"><div class="boss-portrait">${tokenArt(boss.templateId,false)}</div><div><small>${t('首领登场','Boss entrance')} · ${law.name[lang]}</small><h2>${escape(boss.name[lang])}</h2><p>${law.counter[lang]}</p>${ward?'<small>'+ward+'</small>':''}</div></section>`;
}

export function bossLawView(state:CombatState,boss:Unit,lang:Lang):string {
  const law=laws[boss.templateId],t=tr(lang);
  if(!law) return '';
  const ward=wardText(state,boss,lang);
  return `<section class="boss-law" data-boss-law="${escape(boss.templateId)}"><div class="boss-health"><span>${icon('heart')} ${boss.hp} / ${boss.maxHp}</span><div role="meter" aria-label="${escape(boss.name[lang])}" aria-valuenow="${boss.hp}" aria-valuemin="0" aria-valuemax="${boss.maxHp}"><i style="width:${100*boss.hp/boss.maxHp}%"></i></div></div>
    <div class="law-control"><button type="button" class="law-trigger" data-law-trigger aria-expanded="false" aria-controls="boss-law-text">${icon('rune')}${t('法则','Law')} · ${law.name[lang]}</button><small class="law-live">${liveLaw(state,boss,lang)}${ward?' · '+ward:''}</small></div>
    <div id="boss-law-text" data-law-text hidden><strong>${law.counter[lang]}</strong><p>${law.rule[lang]}</p>${ward?'<small>'+ward+'</small>':''}</div></section>`;
}

/** Focus and hover disclose the same rule. A tap or keyboard activation can pin it open. */
export function bindBossLaws(root:HTMLElement):void {
  let pinned:Element|null=null;
  const trigger=(target:EventTarget|null)=>target instanceof Element?target.closest<HTMLElement>('[data-law-trigger]'):null;
  function show(button:HTMLElement,on:boolean) {
    const text=button.closest('[data-boss-law]')?.querySelector<HTMLElement>('[data-law-text]');
    if(!text) return;
    button.setAttribute('aria-expanded',String(on));
    text.hidden=!on;
  }
  root.addEventListener('focusin',event=>{const button=trigger(event.target);if(button) show(button,true);});
  root.addEventListener('focusout',event=>{const button=trigger(event.target);if(button && pinned!==button) show(button,false);});
  root.addEventListener('pointerover',event=>{const button=trigger(event.target);if(button && event.pointerType!=='touch') show(button,true);});
  root.addEventListener('pointerout',event=>{const button=trigger(event.target);if(button && !button.contains(event.relatedTarget as Node|null) && pinned!==button && button!==document.activeElement) show(button,false);});
  root.addEventListener('click',event=>{
    const button=trigger(event.target);
    if(!button) return;
    pinned=pinned===button?null:button;
    show(button,!!pinned);
  });
  root.addEventListener('keydown',event=>{
    const button=trigger(event.target);
    if(button && event.key==='Escape'){pinned=null;show(button,false);}
  });
}
