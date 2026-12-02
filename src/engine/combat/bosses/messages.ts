import type { Text } from '../../types';

const words = (zh:string,en:string):Text => ({zh,en});

export const bossMessages:Record<string,Text|undefined> = {
  'shell-break':words('岩壳崩解','Shell shattered'),
  'intent-interrupted':words('重击中断','Heavy strike interrupted'),
  'quake-spike':words('边缘地刺','Rim spikes'),
  'quake-chasm':words('边缘裂隙','Rim fissure'),
  'crucible-overload':words('炉心过载','Core overloaded'),
  'crucible-eruption':words('熔炉崩灭','Crucible eruption'),
  'crucible-charge':words('炉心蓄能','Core charging'),
  'crucible-polarity':words('炉核转极','Polarity shift'),
  'star-power':words('星力 · 能量 +1，伤害 +4','Star power · +1 Energy and +4 damage'),
  'star-seal':words('天元封印','Celestial seal'),
  'claim-seal':words('夺取天元','Seal claimed'),
  'absorb-seal':words('首领吸收天元','Boss absorbs the seal'),
  'grandmaster-reply':words('棋手回应 · 格挡 +6','Gambit reply · +6 Block'),
  'star-laser':words('星轨激光','Starline laser'),
  'cut-laser':words('切断星轨','Starline severed'),
};
