import { bossMessages } from '../engine/combat/bosses/messages';
import { resonanceCatalog, type ResonanceId } from '../engine/cards/resonances';
import type { CombatState } from '../engine/combat/state';
import type { TurnFrame } from '../engine/combat/turnSequence';
import { reactionNames } from '../engine/elements';
import type { CombatEvent, Reaction, Status } from '../engine/types';
import { comboHit } from './combo';
import { escape, tr, type Lang } from './i18n';
import { coord } from './intentView';

const statusNames: Record<Status, { zh: string; en: string }> = {
  burn: { zh: '灼烧', en: 'Burn' },
  chill: { zh: '冰缓', en: 'Chill' },
  poison: { zh: '中毒', en: 'Poison' },
  vulnerable: { zh: '易伤', en: 'Vulnerable' },
};

export type BattleResult='victory'|'defeat';
const breaks=new Set(['shell-break','crucible-overload','cut-laser','anchor-break','loom-overload','chrono-recoil','rift-lock']);
export function battleHighlights(log:readonly CombatEvent[]) {
  let streak=0, best=0;
  const marks=new Map<string,number>();
  for(const e of log){
    if(e.kind==='turn') streak=0;
    else if(comboHit(e)) best=Math.max(best,++streak);
    if(e.detail && (e.kind==='reaction' || (e.kind==='boss' && breaks.has(e.detail)))) {
      marks.set(e.detail,(marks.get(e.detail)??0)+1);
    }
  }
  return {best,marks};
}

function landmark(id:string,lang:Lang):string {
  return bossMessages[id]?.[lang]??reactionNames[id as Reaction]?.[lang]??id;
}

export function resultMarkup(state:CombatState,result:BattleResult,lang:Lang,label?:string,turnsPlayed=state.turn):string {
  const t=tr(lang), {best,marks}=battleHighlights(state.log),won=result==='victory';
  const highlights=[...marks].map(([id,count])=>escape(landmark(id,lang))+(count>1?' ×'+count:''));
  const action=label??(won?t('领取战利品','Claim spoils'):t('查看结算','View results'));
  return `<section class="battle-epilogue" data-battle-result="${result}" role="dialog" aria-labelledby="battle-epilogue-title">
    <div class="epilogue-card"><i aria-hidden="true">${won?'✧':'◇'}</i><h2 id="battle-epilogue-title">${won?t('胜利','Victory'):t('陨落','Fallen')}</h2>
    <p data-battle-stats>${t('回合','Turns')} ${turnsPlayed} · ${t('最高连击','Peak COMBO')} ×${best}</p>
    ${highlights.length?`<p class="epilogue-highlights" data-battle-highlights>${highlights.join(' · ')}</p>`:''}
    <button class="primary" data-battle-continue type="button">${escape(action)} <kbd>↵</kbd></button></div></section>`;
}

export function friendlyTargets(frame:TurnFrame):string[] {
  if(!frame.actor) return [];
  const events=frame.state.log.slice(frame.start),fire=events.findIndex(e=>e.kind==='intent' && e.unitId===frame.actor!.id);
  if(fire<0) return [];
  return [...new Set(events.slice(fire+1).filter(e=>e.kind==='damage' && e.unitId!==frame.actor!.id)
    .map(e=>frame.state.units.find(u=>u.id===e.unitId && u.kind==='enemy')?.id).filter((id):id is string=>!!id))];
}

function describeEvents(state:CombatState,events:readonly CombatEvent[],lang:Lang,allies:readonly string[]=[]):string[] {
  const t=tr(lang),parts:string[]=[];
  let drawn=0;
  for(const event of events){
    const unit=state.units.find(u=>u.id===event.unitId);
    if(event.kind==='damage' && unit && event.amount!==undefined) parts.push(
      (allies.includes(unit.id)?t('误伤 ','Friendly fire on '):'')+unit.name[lang]+
      (event.amount?' −'+event.amount+' HP':t(' · 未损失生命',' · no HP lost')));
    else if(event.kind==='death' && unit) parts.push(t('击倒 ','Defeated ')+unit.name[lang]);
    else if(event.kind==='move' && unit && event.to) parts.push(unit.name[lang]+' → '+coord(event.to));
    else if(event.kind==='free-step' && unit && event.to) parts.push(unit.name[lang]+t(' 步移 → ',' stepped → ')+coord(event.to));
    else if(event.kind==='collision' && unit && event.amount) parts.push(unit.name[lang]+t(' 撞击 −',' collided −')+event.amount+' HP');
    else if(event.kind==='block' && unit && event.amount) parts.push(unit.name[lang]+' +'+event.amount+' '+t('格挡','Block'));
    else if(event.kind==='status' && unit && event.detail && event.amount) {
      const name=statusNames[event.detail as Status]?.[lang]??event.detail;
      parts.push(unit.name[lang]+' '+name+' +'+event.amount);
    }
    else if(event.kind==='summon' && unit) parts.push(t('部署 ','Deployed ')+unit.name[lang]+(event.to?' ('+coord(event.to)+')':''));
    else if(event.kind==='draw') drawn+=event.amount??1;
    else if(event.kind==='resonance' && event.detail) {
      const r=resonanceCatalog[event.detail as ResonanceId]?.name[lang]??event.detail;
      parts.push(t('共鸣 · ','Resonance · ')+r);
    }
    else if(event.detail && (event.kind==='boss' || event.kind==='reaction')) parts.push(landmark(event.detail,lang));
  }
  if(drawn>0) parts.push(t('抽牌 +','Draw +')+drawn);
  return [...new Set(parts)];
}

export function actionReport(state:CombatState,events:readonly CombatEvent[],actionName:string,lang:Lang):string {
  const details=describeEvents(state,events,lang);
  const prefix=tr(lang)('刚刚 · ','Last · ')+actionName;
  return details.length?prefix+'：'+details.join(' · '):prefix;
}

export function beatReport(frame:TurnFrame,lang:Lang):string {
  const t=tr(lang),{actor,state}=frame, events=state.log.slice(frame.start), parts:string[]=[];
  if(!actor) parts.push(frame.stage==='closing'?t('回合末','Turn end'):t('回合开始','Turn start'));
  else {
    const acted=events.some(e=>e.kind==='intent' && e.unitId===actor.id);
    parts.push(actor.name[lang],acted && actor.intent?actor.intent.name[lang]:t('未执行意图','No intent executed'));
  }
  parts.push(...describeEvents(state,events,lang,friendlyTargets(frame)));
  return [...new Set(parts)].join(' · ');
}

export function turnSummary(frames:readonly TurnFrame[],lang:Lang):string {
  const lines=frames.filter(f=>f.stage==='enemy' || (f.stage==='closing' && f.state.log.length>f.start));
  if(!lines.length) return '';
  return `<details class="turn-report" data-enemy-summary open><summary>${tr(lang)('敌方行动记录','Enemy action report')} · ${lines[0].state.turn}</summary>
    <ol>${lines.map(f=>'<li>'+escape(beatReport(f,lang))+'</li>').join('')}</ol></details>`;
}
