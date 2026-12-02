import { foe, move as m, type EnemyDef } from './library';

export const bosses: EnemyDef[] = [
  {
    ...foe('monolith-warden',1,'巨岩守卫','Monolith Warden',115,
      '守卫立柱后震荡三格内的地面，再砸击直线。半血后它冲锋并震碎石廊。',
      'After raising a pillar, it quakes nearby tiles and slams a line. At half health it charges and shatters the gallery.',
      m('pillar','断梁落柱','Falling pillar',10,2),m('area','岩层震荡','Strata quake',19,3),m('line','三格岩槌','Three-tile slam',15,3)),
    rank: 'boss', affix: 'barbed', phaseTwo: [m('area','碎廊震击','Shatter quake',18,3),m('charge','崩山冲','Landslide',14,3),m('area','断梁余震','Aftershock',14,2)],
  },
  {
    ...foe('twin-crucible',2,'双生熔炉核心','Twin Crucible',175,
      '火流和霜潮之间会引爆四格内的地面。熔壳开裂后，引爆更频繁。',
      'Between fire and frost floods, the core blasts a four-tile radius. Blasts become more frequent when its shell cracks.',
      m('flood','阳炉·赤流','Sol chamber · fire tide',0,5,'FIRE'),m('area','熔炉震波','Crucible wave',15,4),m('flood','阴炉·霜流','Luna chamber · frost tide',0,5,'FROST')),
    rank: 'boss', phaseTwo: [m('flood','赤炉沸腾','Boiling core',0,5,'FIRE'),m('area','熔壳引爆','Crucible blast',17,4),
      m('area','裂冰脉冲','Rime pulse',21,3),m('flood','幽炉凝霜','Frozen core',0,5,'FROST')],
  },
  {
    ...foe('astral-grandmaster',3,'星穹织弈者','Astral Grandmaster',280,
      '织弈者轮转地纹，用镜像棋子记录印记。每隔数手以星爆封锁近处，半血后加快节奏。',
      'Rotates the runes and records sigils with mirror pieces. Periodic novas close nearby squares and grow more frequent in the endgame.',
      m('area','星环震荡','Orbital pulse',22,3),m('shift','星盘易位','Sidereal rotation',0,5),m('mirror','镜像落子','Mirror gambit',8,2),m('line','天元星线','Tengen ray',13,5)),
    rank: 'boss', affix: 'barbed', phaseTwo: [m('area','天元星爆','Tengen nova',22,4),m('charge','群星逐弈','Starfall charge',18,4),
      m('mirror','星镜复写','Astral reflection',10,2),m('area','终局震荡','Endgame wave',23,4)],
  },
];
