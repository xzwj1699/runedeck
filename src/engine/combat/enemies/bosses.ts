import { foe, move as m, type EnemyDef } from './library';

export const bosses: EnemyDef[] = [
  {
    ...foe('monolith-warden',1,'巨岩守卫','Monolith Warden',85,
      '巨岩守卫先立石柱再砸击三格。半血后它撞开掩体，展开横扫。',
      'The Warden raises a pillar before a three-tile slam. At half health, it charges and sweeps.',
      m('pillar','断梁落柱','Falling pillar',10,2),m('line','三格岩槌','Three-tile slam',12,3)),
    rank: 'boss', phaseTwo: [m('charge','崩山冲','Landslide',10,3),m('pillar','落岩阵','Rockfall',9,2),m('sweep','碎廊横扫','Shatter sweep',12,3)],
  },
  {
    ...foe('twin-crucible',2,'双生熔炉核心','Twin Crucible',130,
      '双炉交替吐出火流和霜潮。熔壳开裂后，两次喷发之间会引爆周边格。',
      'Twin chambers alternate fire and frost floods. Once the shell cracks, they blast surrounding tiles between floods.',
      m('flood','阳炉·赤流','Sol chamber · fire tide',0,5,'FIRE'),m('flood','阴炉·霜流','Luna chamber · frost tide',0,5,'FROST')),
    rank: 'boss', phaseTwo: [m('flood','赤炉沸腾','Boiling core',0,5,'FIRE'),m('area','熔壳引爆','Crucible blast',11,2),
      m('flood','幽炉凝霜','Frozen core',0,5,'FROST'),m('area','裂冰脉冲','Rime pulse',11,2)],
  },
  {
    ...foe('astral-grandmaster',3,'星穹织弈者','Astral Grandmaster',185,
      '织弈者轮转地纹，用镜像棋子记录印记。残局时它以星爆封锁近处。',
      'Rotates the runes and records sigils with mirror pieces. Its endgame closes nearby squares with nova bursts.',
      m('shift','星盘易位','Sidereal rotation',0,5),m('mirror','镜像落子','Mirror gambit',8,2),m('line','天元星线','Tengen ray',13,5)),
    rank: 'boss', phaseTwo: [m('area','天元星爆','Tengen nova',16,3),m('shift','群星重排','Realign stars',0,5),
      m('mirror','星镜复写','Astral reflection',10,2),m('sweep','终局割线','Endgame cut',14,4)],
  },
];
