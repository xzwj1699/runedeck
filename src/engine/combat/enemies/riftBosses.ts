import { foe, move, type EnemyDef } from './library';

export const chronoMaw: EnemyDef = {
  ...foe('chrono-maw',3,'时砂吞噬者','Chrono Maw',245,
    '窥见接下来两回合的连招。花 1 能量拆除时砂碎片；传奇牌或将首领推入自己的裂隙能反噬时盾。',
    'Read the next two combo beats. Disarm a time shard for 1 Energy. Play a Mythic or force the boss into its rift to turn its shield against it.',
    move('line','昨日之矢','Yesterday’s Arrow',13,5),move('area','暮沙坍落','Duskfall',16,2),
    move('push','逆流沙冲','Undertow',11,4)),
  rank:'boss', phaseTwo:[move('area','流年尽蚀','Eroding Years',22,4),move('charge','逆时穿刺','Reverse Hour',15,4),
    move('sweep','沙漏倾覆','Overturned Hourglass',14,5)],
};

export const riftSovereign: EnemyDef = {
  ...foe('rift-sovereign',4,'弈界本源·裂隙主宰','The Rift Sovereign',330,
    '星盘会同时移动所有棋子并改写一列或一行地形。先占锚点可破盾并阻止当回合改写，下一回合锚点冷却。前两回合各锁住一段生命，所有伤害共用每回合额度。',
    'The astrolabe shifts every piece and rewrites a terrain strip. Claim its anchor to break the shield and stop that turn’s shift. The anchor cools down the following turn. Two opening health gates and a shared damage budget bind every damage source.',
    move('line','源初射线','Primal Ray',16,5),move('area','星核回响','Stellar Echo',13,2),
    move('sweep','破境横扫','Horizon Sweep',14,5)),
  rank:'boss', phaseTwo:[move('area','裂界震荡','Riftquake',18,3),move('push','零界脉冲','Null Pulse',15,4),
    move('sweep','终极星线','Final Starline',17,5)],
};

export const riftBosses: EnemyDef[]=[chronoMaw,riftSovereign];
