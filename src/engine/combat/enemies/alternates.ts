import { foe, move as m, type EnemyDef } from './library';

export const alternateBosses: EnemyDef[] = [
  {
    ...foe('chain-warden',1,'铁链典狱长','Chain Warden',112,
      '蓄钩时锁住英雄所在行，将首个目标拖向陷阱。推拉典狱长或与他易位可扯断铁锚，清空格挡、使其眩晕并施加 2 易伤。',
      'Locks the hero’s row while winding its hook and drags the first target into a trap. Displace or swap the Warden to break its anchor, clear Block, stun it and apply 2 Vulnerable.',
      m('line','囚钩穿刺','Gaoler’s hook',8,5),m('guard','收链护身','Reel and brace',10),
      m('line','火索回拖','Cinder hook',9,5),m('area','重枷震荡','Shackle shock',12,2)),
    rank:'boss',phaseTwo:[m('line','灼链绞索','Scorching winch',12,5),m('area','碎铁荡','Iron sweep',16,3)],
  },
  {
    ...foe('voltaic-loom',2,'雷霆织机','Voltaic Loom',172,
      '铜网蓄力一回合后在下一次行动向连通区放电。用火或冰覆盖关键节点，可中断行动并反噬织机 18 伤害；二阶段反噬增至 24。',
      'The copper mesh charges for one turn and discharges on the next action. Paint the marked junction with Fire or Frost to interrupt the loom and deal 18 backlash damage, or 24 in phase two.',
      m('line','引电梭','Arc shuttle',9,5),m('guard','磁壳','Magnetic ward',10)),
    rank:'boss',phaseTwo:[m('sweep','双梭走线','Twin shuttles',12,4),m('area','织心震荡','Warp pulse',12,2)],
  },
];
