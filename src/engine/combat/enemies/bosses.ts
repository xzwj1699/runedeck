import { foe, move as m, type EnemyDef } from './library';

export const bosses: EnemyDef[] = [
  {
    ...foe('monolith-warden',1,'巨岩守卫','Monolith Warden',115,
      '岩壳抵消四成普通直伤。让守卫与共振石柱相撞可碎壳两回合、中断重击。半血后，地震撕裂棋盘边缘。',
      'Its shell absorbs 40% of direct physical hits. Ram it into a resonant pillar to break the shell for two turns and interrupt its strike. Quakes tear the rim in phase II.',
      m('pillar','断梁落柱','Falling pillar',10,2),m('area','岩层震荡','Strata quake',19,3),m('line','三格岩槌','Three-tile slam',15,3)),
    rank: 'boss', affix: 'barbed', phaseTwo: [m('area','碎廊震击','Shatter quake',18,3),m('charge','崩山冲','Landslide',14,3),m('area','断梁余震','Aftershock',14,2)],
  },
  {
    ...foe('twin-crucible',2,'双生熔炉核心','Twin Crucible',175,
      '每回合交换冰火极性。用克制反应或撞入元素炉核来清空三格蓄能，击碎全场格挡。',
      'Fire and Frost alternate. A counter-reaction or a core collision empties the three-charge gauge and breaks all Block.',
      m('flood','阳炉·赤流','Sol chamber · fire tide',0,5,'FIRE'),m('area','熔炉震波','Crucible wave',15,4),m('flood','阴炉·霜流','Luna chamber · frost tide',0,5,'FROST')),
    rank: 'boss', phaseTwo: [m('flood','赤炉沸腾','Boiling core',0,5,'FIRE'),m('area','熔壳引爆','Crucible blast',17,4),
      m('area','裂冰脉冲','Rime pulse',21,3),m('flood','幽炉凝霜','Frozen core',0,5,'FROST')],
  },
  {
    ...foe('astral-grandmaster',3,'星穹织弈者','Astral Grandmaster',280,
      '推歪星镜可切断星轨，推入轨道也能反伤首领。每出五张牌它就回应。半血后抢占天元格可夺取星力。',
      'Displace a mirror to break the starline or push the boss into its beam. It responds to every fifth card. Occupy a seal in phase II to claim star power.',
      m('area','星环震荡','Orbital pulse',22,3),m('shift','星盘易位','Sidereal rotation',0,5),m('push','星镜迫近','Mirror advance',8,2),m('line','天元星线','Tengen ray',13,5)),
    rank: 'boss', affix: 'barbed', phaseTwo: [m('area','天元星爆','Tengen nova',22,4),m('charge','群星逐弈','Starfall charge',18,4),
      m('charge','星镜交锋','Mirror gambit',10,2),m('area','终局震荡','Endgame wave',23,4)],
  },
];
