import { puzzleTitles } from './titles';
import { enemy, words, type Puzzle } from './layout';

export const lessons:Puzzle[]=[
  {...puzzleTitles['p01'],hint:words('选中刻锋斩，观察邻格敌人的生命预览。','Select Etched Strike and inspect the adjacent enemy’s HP preview.'),
    hero:'vanguard',start:'B2',enemies:[enemy('C2',7)],hand:['strike','guard']},
  {...puzzleTitles['p02'],hint:words('先用步移接近。边界会截住被推出去的敌人。','Close the gap with a free step. A shove against the board edge causes impact damage.'),
    hero:'vanguard',start:'C2',enemies:[enemy('E2',8,'brute')],hand:['shove','guard']},
  {...puzzleTitles['p03'],hint:words('台剪从敌人的右侧命中时，预览会出现背刺加伤。','Bench Shear gains backstab damage from the enemy’s right side.'),
    hero:'artificer',start:'D1',enemies:[enemy('C2',11,'archer')],hand:['bench-shear','bench-cover']},
  {...puzzleTitles['p04'],hint:words('盾面重击的伤害中包含你出手时的格挡。','Shield Slam includes the Block you have when it strikes.'),
    hero:'vanguard',start:'B2',enemies:[enemy('C2',18,'toll-sentinel')],hand:['slam','brace'],energy:3},
  {...puzzleTitles['p05'],hint:words('把冰与火落在同一目标格，查看融化的额外伤害。','Place Frost and Fire on the same enemy tile to trigger Melt.'),
    hero:'elementalist',start:'A2',enemies:[enemy('D2',21,'chalk-mole')],hand:['rime-stitch','ember-stitch']},
  {...puzzleTitles['p06'],hint:words('沙环连刃以英雄为中心，寻找同时邻接两名敌人的格子。','Sandwheel Flurry strikes around its caster. Find a tile adjacent to both enemies.'),
    hero:'chronoblade',start:'B2',enemies:[enemy('C1',5,'archer'),enemy('D2',5,'flint-hound')],hand:['sand-flurry','swift-parry']},
  {...puzzleTitles['p07'],hint:words('爆裂核心可以被推动。撞上敌人的核心会在碰撞后引爆。','Deploy a Blast Core, then push it into an enemy to set it off.'),
    hero:'artificer',start:'A2',enemies:[enemy('D2',13,'toll-sentinel')],hand:['loose-core','rail-nudge']},
  {...puzzleTitles['p08'],hint:words('两处导电格之间缺了一段。接上它，第二次放电便能同时打到两端。','Bridge the gap in the conduit to hit both banks with the next discharge.'),
    hero:'elementalist',start:'A2',enemies:[enemy('C2',8,'raider'),enemy('E2',10,'archer')],hand:['spark-script','copper-stitch'],terrain:{C2:'SHOCK',E2:'SHOCK'}},
  {...puzzleTitles['p09'],hint:words('空梭眼可以在空地开裂隙。把敌人送到那里，就能无视它的护甲。','Open a chasm on an empty tile and push the armored enemy into it.'),
    hero:'elementalist',start:'A2',enemies:[enemy('D2',24,'brute',12)],hand:['void-eye','shear-wind']},
  {...puzzleTitles['p10'],hint:words('先在远处铺霜，再贴身击退。冰缓能把撞墙伤害翻倍。','Paint Frost at range before closing in. Chill doubles the wall impact.'),
    hero:'vanguard',start:'C2',enemies:[enemy('E2',12,'salt-lantern')],hand:['rime-script','shove']},
];
