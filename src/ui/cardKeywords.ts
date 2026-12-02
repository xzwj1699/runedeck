import { activeResonance, cardRulesText } from './cardRules';
import { meleeReach,rangeDescription } from '../engine/cards/range';
import { resonanceCatalog } from '../engine/cards/resonances';
import { sigils } from '../engine/cards/sigils';
import type { Card,EffectStep,SigilId } from '../engine/cards/types';
import type { ActionPreview } from '../engine/combat/preview';
import { constructCatalog } from '../engine/combat/constructs';
import { tileNames } from '../engine/elements';
import { codexEntries } from '../engine/meta/codex';
import type { Status,Text,Tile } from '../engine/types';
import { escape,tr,type Lang } from './i18n';
import { rangeLabel } from './spatialView';
import { statusKeys,statusRules } from './statusRules';
import { terrainHelp } from './terrainHelp';

interface Keyword {id:string;name:string;rule:string}
const sigilTiles:Partial<Record<SigilId,Tile>>={IGNITE:'FIRE',CHILL:'FROST',VOLT:'SHOCK'};
const tileStatus:Partial<Record<Tile,Status>>={FIRE:'burn',FROST:'chill',POISON:'poison'};
type Rule={name:Text;description:Text};
const make=(zh:string,en:string,rule:string,text:string):Rule=>({name:{zh,en},description:{zh:rule,en:text}});
const tactics:Partial<Record<EffectStep['kind'],Rule>>={
  PUSH:make('击退','Push','将目标向外推。基础碰撞伤害为撞墙 4 点，单位相撞双方各 5 点。','Push the target away. Base impact damage is 4 against a wall or 5 to each colliding piece.'),
  PULL:make('牵引','Pull','将目标向英雄拉近。若撞上单位，双方各受 5 点基础碰撞伤害。','Pull toward the hero. A collision with another piece deals 5 base damage to each.'),
  SWAP:make('易位','Swap','与目标交换位置，双方均触发新落点地形。','Exchange positions. Both pieces trigger their landing terrain.'),
  AFTERIMAGE:make('时间残影','Time afterimage','战场最多保留两个残影。下一次直接攻击从残影格复刻首段；也可消耗一个残影回溯。','Keep up to two afterimages. They repeat the next direct attack’s first hit from their squares, or serve as rewind destinations.'),
  REWIND:make('回溯落点','Rewind destination','消耗一枚未被占据的残影，移至该格并触发地形。','Consume an unoccupied afterimage to move there and trigger its terrain.'),
};
const reactionRules=new Map(codexEntries.filter(entry=>entry.category==='reaction').map(entry=>[entry.id,entry]));

/** Start with permanent card rules. Add the conditions actually changed at the inspected target. */
export function cardKeywords(card:Card,lang:Lang,relics:readonly string[]=[],preview?:ActionPreview):Keyword[]{
  const t=tr(lang),terms=new Map<string,Keyword>();
  const add=(id:string,name:string,rule:string)=>terms.set(id,{id,name,rule});
  const use=(id:string,entry:Rule)=>add(id,entry.name[lang],entry.description[lang]);
  const tiles=new Set<Tile>(),statuses=new Set<Status>();
  const longer=card.range==='MELEE' && meleeReach(relics)>1;
  add('range:'+card.range,longer?t('贴身1→2','Melee 1→2'):rangeLabel(card,lang),
    longer?t('长柄符文使射程变为 1–2 格。从敌人右侧命中的近战攻击伤害 +30%。','Longhaft Rune extends melee range to 1–2 tiles. Attacking from the enemy’s right deals +30%.'):rangeDescription(card)[lang]);
  for(const sigil of card.sigils){
    use('sigil:'+sigil,sigils[sigil]);
    const tile=sigilTiles[sigil];
    if(tile) tiles.add(tile);
  }
  if(card.resonance){
    const rule=resonanceCatalog[card.resonance];
    add('resonance:'+rule.id,rule.name[lang],activeResonance(card)![lang]);
    if(rule.id==='frost-ram') statuses.add('chill');
    if(rule.id==='venom-flare') statuses.add('poison');
    if(rule.id==='ember-impact') tiles.add('FIRE');
  }
  for(const effect of card.effects){
    if(effect.tile) tiles.add(effect.tile);
    if(effect.construct) {
      use('construct:'+effect.construct,constructCatalog[effect.construct]);
      if(effect.construct==='frost-beacon') tiles.add('FROST');
      if(effect.construct==='shock-coil') tiles.add('SHOCK');
    }
    const tactic=tactics[effect.kind];
    if(tactic) use('effect:'+effect.kind,tactic);
  }
  if(preview){
    for(const terrain of preview.tiles){
      if(terrain.before!=='NORMAL') tiles.add(terrain.before);
      if(terrain.after!=='NORMAL') tiles.add(terrain.after);
    }
    for(const unit of preview.units){
      for(const key of statusKeys) if((unit.statusBefore?.[key]??0)!==(unit.statusAfter?.[key]??0)) statuses.add(key);
    }
    for(const event of preview.events){
      const entry=event.kind==='reaction' && event.detail && reactionRules.get(event.detail);
      if(entry) use('reaction:'+entry.id,entry);
    }
  }
  for(const tile of tiles){
    add('terrain:'+tile,tileNames[tile][lang],terrainHelp[tile][lang]);
    const status=tileStatus[tile];
    if(status) statuses.add(status);
  }
  for(const key of statuses) use('status:'+key,statusRules[key]);
  return [...terms.values()];
}
export function keywordBody(card:Card,lang:Lang,relics:readonly string[]=[],preview?:ActionPreview):string{
  const items=cardKeywords(card,lang,relics,preview);
  return `<strong>${escape(card.name[lang])}<small>${tr(lang)('关键词','Keywords')} <kbd>K</kbd></small></strong><p data-hand-card-details>${escape(cardRulesText(card,lang))}</p><dl>${items.map(term=>
    `<div data-keyword="${escape(term.id)}"><dt>${escape(term.name)}</dt><dd>${escape(term.rule)}</dd></div>`).join('')}</dl>`;
}

/** Anchor just above the hand when there is room below the grid. A long rule card can expand below the hand instead. */
export function placeKeywords(panel:HTMLElement,card:HTMLElement,grid:HTMLElement):void {
  const hand=card.closest<HTMLElement>('.hand');
  if(!hand) return;
  if(window.matchMedia('(min-width:821px)').matches) {
    panel.removeAttribute('data-floating');
    return;
  }
  const box=hand.getBoundingClientRect(),square=grid.getBoundingClientRect();
  // The board and hand share document coordinates. A scroll between them must not reflow the footer.
  const room=box.top-square.bottom-14;
  const width=Math.min(400,box.width);
  panel.style.setProperty('--keyword-width',width+'px');
  panel.style.setProperty('--keyword-x',Math.max(0,Math.min(card.getBoundingClientRect().left-box.left,box.width-width))+'px');
  panel.toggleAttribute('data-floating',room>=panel.scrollHeight+8);
}
