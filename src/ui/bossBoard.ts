import { astralMirrors, laserTiles, sealTiles, STAR_LASER_DAMAGE } from '../engine/combat/bosses/astral';
import { loomNetwork } from '../engine/combat/bosses/loom';
import { sovereignForecast } from '../engine/combat/bosses/sovereign';
import { stoneQuakeTargets } from '../engine/combat/bosses/stone';
import type { CombatState } from '../engine/combat/state';
import { tileNames } from '../engine/terrain';
import { WIDTH } from '../engine/grid';
import type { Pos, Unit } from '../engine/types';
import { tr, type Lang } from './i18n';

export function astrolabeArt():string {
  const ticks=Array.from({length:24},(_,i)=>`<path d="M60 6v${i%3?3:7}" transform="rotate(${15*i} 60 60)"/>`).join('');
  return `<svg class="astrolabe-art" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="48" stroke-dasharray="3 4"/><g class="astrolabe-rim">${ticks}<path d="m60 18 36 63H24zM60 102 24 39h72z"/></g><g class="astrolabe-heart"><ellipse cx="60" cy="60" rx="35" ry="16" transform="rotate(-30 60 60)"/><ellipse cx="60" cy="60" rx="35" ry="16" transform="rotate(60 60 60)"/><path d="m60 44 7 12 9 4-11 7-5 10-5-12-11-5 12-5z"/></g></g></svg>`;
}

type Marker = {attr:string; label:string; glyph:string};
export function bossBoard(state:CombatState,boss:Unit|undefined,lang:Lang) {
  const t=tr(lang), marks=new Map<number,Marker[]>();
  let overlay='';
  function add(pos:Pos|undefined,attr:string,label:string,glyph:string) {
    if(!pos) return;
    const key=pos.y*WIDTH+pos.x;
    marks.set(key,[...(marks.get(key)??[]),{attr,label,glyph}]);
  }
  if(!boss) return {marks,overlay};
  if(boss.templateId==='astral-grandmaster'){
    const ray=laserTiles(state,boss);
    for(const p of ray) add(p,'laser',t('星轨激光 · 回合末 '+STAR_LASER_DAMAGE+' 伤害','Starline laser · '+STAR_LASER_DAMAGE+' damage at turn end'),'');
    for(const p of sealTiles(boss)) add(p,'seal',t('天元格 · 英雄或造物可占领','Celestial seal · claim with hero or construct'),'✥');
    if(ray.length){
      const [a,b]=astralMirrors(state,boss).map(u=>u.pos);
      const points=`x1="${a.x*100+50}" x2="${b.x*100+50}" y1="${a.y*100+50}" y2="${b.y*100+50}"`;
      overlay=`<svg data-star-laser class="star-laser" viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden="true"><line ${points} class="laser-glow"/><line ${points} class="laser-spine"/></svg>`;
    }
  }
  if(boss.templateId==='chain-warden' && boss.lockedRow!==undefined) {
    for(let x=0;x<WIDTH;x++) add({x,y:boss.lockedRow},'chain',t('锁行 · 位移典狱长可解除','Shackled row · displace the Warden to release'),'⛓');
  }
  if(boss.templateId==='voltaic-loom') {
    for(const p of loomNetwork(state,boss)) add(p,'mesh',t('连通铜网','Connected mesh'),'');
    add(boss.circuitNode,'junction',t('关键节点 · 用冰或火断路','Copper junction · paint Fire or Frost'),'ϟ');
  }
  if(boss.templateId==='monolith-warden'){
    for(const {pos,tile} of stoneQuakeTargets(state,boss)) add(pos,'quake',t('地震','Quake')+' → '+tileNames[tile][lang],'▲');
  }
  add(boss.timeRift,'time-rift',t('时砂裂隙 · 推入首领触发反噬','Time rift · push boss here to break its shield'),'⌛');
  if(boss.templateId==='rift-sovereign'){
    const law=sovereignForecast(state,boss);
    const arrow={left:'←',right:'→',up:'↑',down:'↓'}[law.direction];
    if(!law.claimed) for(const p of law.strip) add(p,'rewrite',t('星盘移界','Astrolabe shift')+' '+arrow+' · '+tileNames[law.rewrite][lang],arrow);
    add(law.anchor,'anchor',law.claimed?t('星盘锚点 · 已锁定','Astrolabe anchor · locked'):t('星盘锚点 · 英雄踏入破盾','Astrolabe anchor · step here to break the shield'),'✧');
    overlay='<span data-rift-astrolabe aria-hidden="true">'+astrolabeArt()+'</span>';
  }
  return {marks,overlay};
}
