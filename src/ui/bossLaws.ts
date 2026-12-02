import { STAR_LASER_DAMAGE } from '../engine/combat/bosses/astral';
import type { Text } from '../engine/types';

const words=(zh:string,en:string):Text=>({zh,en});
export const bossLaws:Record<string,{name:Text; counter:Text; rule:Text}> = {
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
