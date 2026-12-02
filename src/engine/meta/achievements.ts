import type { RunState } from '../run/runState';
import type { Text } from '../types';
import type { Profile } from './profile';

export interface Achievement { id: string; name: Text; description: Text }
interface Rule extends Achievement { earned: (run: RunState, profile: Profile) => boolean }

const rule = (id:string, zh:string, en:string, detailZh:string, detailEn:string, earned:Rule['earned']): Rule =>
  ({ id, name:{zh,en}, description:{zh:detailZh,en:detailEn}, earned });
const collision = (run: RunState, detail: string) => run.combat?.log.some(e=>e.kind==='collision' && e.detail===detail) ?? false;

export const achievements: Rule[] = [
  rule('trailhead','第一步','First Footfall','进入第一个星图节点。','Enter your first room.',r=>r.visited.length>0),
  rule('spoils','战利品','Spoils','赢得一场战斗，来到奖励界面。','Reach a combat reward.',r=>r.phase==='reward'),
  rule('wall','借壁之力','Wall Work','在战斗中触发一次撞墙。','Cause or witness a wall collision.',r=>collision(r,'wall')),
  rule('impact','相撞','Crossfire','在战斗中触发一次单位相撞。','Cause or witness a unit collision.',r=>collision(r,'unit')),
  rule('shatter','冰裂声','Icebreaker','在战斗中触发碎冰。','Trigger or witness Shatter.',(_,p)=>p.discovered.includes('reaction:SHATTER')),
  rule('spectrum','五色谱','Fivefold Spectrum','在不同远征中集齐五种元素反应记录。','Record all five elemental reactions across expeditions.',
    (_,p)=>p.discovered.filter(key=>key.startsWith('reaction:')).length>=5),
  rule('alloy','初次合锻','First Alloy','在牌组中持有一张融合牌。','Own a fused card.',r=>r.deck.some(c=>!!c.fusedFrom)),
  rule('two-marks','双重印痕','Double Mark','在牌组中持有一张带两个印记的牌。','Own a card with two sigils.',r=>r.deck.some(c=>c.sigils.length===2)),
  rule('overclock','超频工匠','Overclocker','让友方机关同时持有至少两层充能。','Build up at least two charges on one allied construct.',
    r=>r.combat?.units.some(u=>u.kind==='construct' && u.hp>0 && (u.charge??0)>=2) ?? false),
  rule('workshop','前线工坊','Field Workshop','让三个友方机关同时在场。','Keep three allied constructs on the board at once.',
    r=>(r.combat?.units.filter(u=>u.kind==='construct' && u.hp>0).length??0)>=3),
  rule('bastion','铁壁','Bastion','英雄在战斗中持有至少 20 点格挡。','Reach 20 Block on your hero.',
    r=>r.combat?.units.some(u=>u.kind==='hero' && u.block>=20) ?? false),
  rule('opening','一回合制胜','Opening Gambit','在第一回合结束战斗并获胜。','Win a battle on turn one.',r=>r.combat?.turn===1 && r.combat.outcome==='victory'),
  rule('elite','精英猎手','Elite Hunter','击败一场精英遭遇。','Defeat an elite encounter.',r=>r.phase==='reward' && r.map.some(n=>n.id===r.nodeId && n.type==='elite')),
  rule('purse','沉甸甸的钱袋','Deep Pockets','同时持有 180 金币。','Hold 180 gold.',r=>r.gold>=180),
  rule('kiln','熔炉访客','Into the Crucible','进入第二幕。','Reach Act II.',r=>r.act>=2),
  rule('sanctum','圣殿访客','At the Sanctum','进入第三幕。','Reach Act III.',r=>r.act>=3),
  rule('victory','破局','Checkmate','击败第三幕首领并完成远征。','Finish a victorious three-act expedition.',r=>r.phase==='victory'),
  rule('riftfall','裂隙归寂','Riftfall','击败隐藏第四幕的裂隙主宰，达成真结局。','Defeat the Rift Sovereign in the hidden fourth act and reach the true ending.',
    r=>r.phase==='victory' && r.act===4),
  rule('trinity','三途同归','Three Paths','使用三个职业各完成一次胜利远征。','Win an expedition with each hero.',
    (_,p)=>new Set(p.history.filter(h=>h.outcome==='victory').map(h=>h.hero)).size>=3),
  rule('daily-laurel','当日桂冠','Daily Laurel','赢得一场每日挑战。','Win a daily challenge.',r=>!!r.daily && r.phase==='victory'),
  rule('summit','十阶登顶','At the Summit','在进阶十级赢得一场普通远征。','Win a standard expedition at Ascension 10.',r=>!r.daily && r.ascension===10 && r.phase==='victory'),
];
