import { allCards,cardCatalog } from '../engine/cards/catalog';
import { enemies,enemyCatalog } from '../engine/combat/enemies/catalog';
import { heroes,heroCatalog } from '../engine/heroes';
import { puzzleActionCount,puzzleResult } from '../engine/puzzles/session';
import { directions,workshopBudgets,type WorkshopDesign } from '../engine/puzzles/workshop';
import { tileNames } from '../engine/terrain';
import type { Text,Tile } from '../engine/types';
import { battleView } from './battleView';
import { boardView } from './boardView';
import { escape,tr,type Lang } from './i18n';
import { icon,tokenArt } from './runes';
import type { WorkshopState } from './workshopModel';

export const wsCoord=(cell:number)=>String.fromCharCode(65+cell%5)+(Math.floor(cell/5)+1);
const directionNames:Record<string,Text>={left:{zh:'左',en:'Left'},right:{zh:'右',en:'Right'},up:{zh:'上',en:'Up'},down:{zh:'下',en:'Down'}};
const glyph:Record<Tile,string>={NORMAL:'·',FIRE:'♨',FROST:'❄',SHOCK:'ϟ',POISON:'◉',SPIKE:'▲',RUNE_AMP:'✧',CHASM:'◈'};
const option=(id:string|number,label:string,selected:string|number)=>`<option value="${escape(String(id))}" ${id===selected?'selected':''}>${escape(label)}</option>`;
function grid(design:WorkshopDesign,selected:number,lang:Lang):string {
  return design.tiles.map((tile,i)=>{
    const enemy=design.enemies.find(e=>e.at===i),hero=i===design.start;
    const unit=hero?heroCatalog[design.hero]:enemy && enemyCatalog.get(enemy.species);
    const label=[wsCoord(i),tileNames[tile][lang],unit?.name[lang],enemy && enemy.hp+' HP'].filter(Boolean).join(' · ');
    return `<button type="button" class="ws-cell" data-ws-cell="${i}" data-ground="${tile}" aria-pressed="${i===selected}" aria-label="${escape(label)}">
      <small>${wsCoord(i)}</small>${unit?tokenArt(unit.id,hero):'<span aria-hidden="true">'+glyph[tile]+'</span>'}<b>${enemy?enemy.hp+' HP':hero?heroCatalog[design.hero].name[lang]:tileNames[tile][lang]}</b></button>`;
  }).join('');
}
function inspector(d:WorkshopDesign,i:number,newSpecies:string,lang:Lang):string {
  const t=tr(lang),foe=d.enemies.find(e=>e.at===i),hero=d.start===i;
  const species=foe?.species??newSpecies,def=enemyCatalog.get(species)!;
  return `<section class="panel ws-inspect"><h3>${wsCoord(i)} · ${t('格位设置','Tile settings')}</h3>
    <label>${t('地形','Terrain')}<select data-ws-terrain>${Object.entries(tileNames).map(([v,n])=>option(v,n[lang],d.tiles[i])).join('')}</select></label>
    ${hero?`<p>${escape(heroCatalog[d.hero].name[lang])} · ${t('英雄起点','Hero start')}</p>`:
      `<label>${t('敌人','Enemy')}<select data-ws-enemy>${enemies.map(e=>option(e.id,e.name[lang],species)).join('')}</select></label>`}
    ${foe?`<label>${t('生命','Health')}<input data-ws-hp type="number" min="1" max="999" value="${foe.hp}"></label>
      <label>${t('首回合意图','Opening intent')}<select data-ws-intent>${def.pattern.map((p,n)=>option(n,p.name[lang]+' · '+p.amount,foe.intent)).join('')}</select></label>
      <label>${t('朝向','Facing')}<select data-ws-direction>${directions.map(dir=>option(dir,directionNames[dir][lang],foe.direction)).join('')}</select></label>
      <button data-ws-remove-enemy>${t('移除敌人','Remove enemy')}</button>`:
      !hero?`<div class="ws-buttons"><button data-ws-place-hero>${t('移英雄到此格','Move hero here')}</button><button data-ws-place-enemy>${t('放置敌人','Place enemy')}</button></div>`:''}</section>`;
}
export function workshopView(s:WorkshopState,selected:number,newSpecies:string,cardId:string,lang:Lang):string {
  const t=tr(lang),d=s.design,list=`<button data-puzzle-list>${t('关卡列表','Puzzle list')}</button>`;
  if(s.attempt) {
    const a=s.attempt,result=puzzleResult(a),count=puzzleActionCount(a);
    const tools=`<section class="puzzle-tools"><p>${t('在第一回合击败所有敌人。','Defeat every enemy in the first turn.')} <b>${count} ${t('次行动',count===1?'action':'actions')}</b></p>
      <div class="ws-buttons"><button data-ws-edit>${t('返回编辑','Back to editor')}</button><button data-ws-play>${t('重新试玩','Retry')}</button>${list}</div></section>`;
    if(result==='active' || a.awaitingResult) return battleView(a.state,1,lang,false,{context:t('残局工坊 · 试玩','Puzzle workshop · Playtest'),title:d.name,tools});
    return `<div class="encounter-head"><h1>${escape(d.name)}</h1></div><section class="panel puzzle-outcome" data-ws-result="${result}" role="status"><h2>${result==='won'?t('残局已解','Puzzle solved'):t('挑战失败','Attempt ended')}</h2>
      <p>${t('本次行动','Actions taken')} ${count} · ${t('最短解','Shortest solution')} ${s.result?.status==='solved'?s.result.actions.length:'—'}</p></section>${tools}
      <fieldset class="puzzle-final-board" disabled><legend>${t('终局棋盘','Final position')}</legend>${boardView(a.state,lang)}</fieldset>`;
  }
  const messages={draft:t('待验证','Unverified'),checking:t('正在搜索最短解…','Searching for the shortest solution…'),invalid:t('请填写题名并放置至少一名敌人。','Enter a name and place at least one enemy.'),
    error:t('验证未完成，请重试。','Verification did not complete. Try again.'),impossible:t('已穷尽合法行动，本回合无解。','Every legal line was explored. No first-turn solution exists.'),
    limit:t('已达搜索上限，尚未判定是否有解。','Search limit reached. Solvability is undetermined.'),solved:t('验证通过','Verified')};
  const extra=s.message==='field'?t('此设置超出可用范围，已保留原值。','This setting is outside its allowed range. The previous value was kept.'):s.message==='code'?t('RP1 分享码无效。','Invalid RP1 code.'):s.message==='import-impossible'?t('导入题目本回合无解，已保留原草稿。','The imported puzzle has no first-turn solution. Your draft was kept.'):
    s.message==='import-limit'?t('导入验题达到搜索上限，已保留原草稿。','Import verification reached its search limit. Your draft was kept.'):
    s.message==='save'?t('本机草稿存储不可用。','Local draft storage is unavailable.'):s.message==='attempt'?t('试玩记录无效，已恢复编辑稿。','Invalid playtest history. The draft was restored.'):'';
  const solved=s.status==='solved' && s.result?.status==='solved';
  return `<header class="encounter-head"><div><p class="act-line"><span></span>${t('大师残局','Master puzzles')}</p><h1>${t('残局工坊','Puzzle workshop')}</h1></div>${list}</header>
    <section class="ws-editor" data-ws-editor><div class="panel ws-designer"><div class="ws-config">
      <label>${t('题名','Puzzle name')}<input data-ws-name maxlength="60" value="${escape(d.name)}"></label>
      <label>${t('职业','Hero')}<select data-ws-hero>${heroes.map(h=>option(h.id,h.name[lang],d.hero)).join('')}</select></label>
      <label>${t('初始能量','Starting energy')}<input data-ws-energy type="number" min="0" max="9" value="${d.energy}"></label></div>
      <div class="ws-grid" role="group" aria-label="${t('选择格位','Select a tile')}">${grid(d,selected,lang)}</div></div>${inspector(d,selected,newSpecies,lang)}
    <section class="panel ws-hand"><h3>${icon('deck')}${t('初始手牌','Opening hand')} <small>${d.hand.length}/9</small></h3>
      <div class="ws-cards">${d.hand.map((id,i)=>`<button data-ws-remove-card="${i}" aria-label="${escape(t('移除','Remove')+' '+cardCatalog.get(id)!.name[lang])}">${escape(cardCatalog.get(id)!.name[lang])} ×</button>`).join('')}</div>
      <label>${t('选择卡牌','Select card')}<select data-ws-card>${allCards.map(c=>option(c.id,c.name[lang]+' · '+c.cost,cardId)).join('')}</select></label>
      <button data-ws-add-card ${d.hand.length>=9?'disabled':''}>${t('加入手牌','Add to hand')}</button></section>
    <section class="panel ws-share"><h3>${t('验证与分享','Verify and share')}</h3><p tabindex="-1" role="status" data-ws-status="${s.status}">${messages[s.status]}
      ${s.explored!==undefined && s.status!=='checking'?` · ${t('已探索','Explored')} <span data-ws-explored="${s.explored}">${s.explored}</span> ${t('局面','positions')}`:''}
      ${s.result?.status==='solved' && solved?` · <strong data-ws-minimum="${s.result.actions.length}">${t('最短','Minimum')} ${s.result.actions.length} ${t('次行动','actions')}</strong>`:''}</p>
      <div class="ws-buttons"><button class="primary" data-ws-verify ${s.status==='checking'?'disabled':''}>${t('验证最短解','Verify solution')}</button>
      ${s.status==='limit' && s.depth+1<workshopBudgets.length?`<button data-ws-deepen>${t('深入验题','Search deeper')} · ${workshopBudgets[s.depth+1].positions.toLocaleString(lang==='zh'?'zh-CN':'en')} ${t('局面','positions')}</button>`:''}
      ${s.status==='checking' || s.status==='limit'?`<button data-ws-cancel>${t('取消验题','Cancel verification')}</button>`:''}
      <button data-ws-play ${solved?'':'disabled'}>${t('试玩','Playtest')}</button><button data-ws-export ${solved?'':'disabled'}>${t('导出 RP1','Export RP1')}</button></div>
      <label>${t('残局分享码','Puzzle share code')}<textarea data-ws-code rows="2" maxlength="16384" placeholder="RP1:…">${escape(s.code)}</textarea></label>
      <button data-ws-import ${s.status==='checking'?'disabled':''}>${t('导入并试玩','Import and play')}</button><p role="status" data-ws-message>${extra}</p></section></section>`;
}
