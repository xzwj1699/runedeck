import type { CombatInput } from '../engine/combat/input';
import type { CombatState } from '../engine/combat/state';
import { appendReplay,createReplay,exportReplay,importReplay,replayMatches,type BattleReplay } from '../engine/replay/recording';

const archiveKey='runedeck.replays.v1';
type Mode='puzzle'|'expedition';
interface Draft {key:string;state:CombatState;record:BattleReplay}
export interface Highlight {record:BattleReplay;featured:boolean}
export interface RecordingContext {mode:Mode;key:string;act:number}

function featured(state:CombatState,input:BattleReplay):boolean {
  const events=state.log.slice(input.initial.log.length);
  return state.units.some(u=>u.boss) || events.some(e=>e.kind==='reaction' || e.kind==='resonance' ||
    e.kind==='collision' || e.kind==='afterimage' && e.detail==='strike');
}

/** Keep the latest battle plus four recent highlights. Each mode keeps an independent active recording. */
export function createReplayShelf(storage:()=>Pick<Storage,'getItem'|'setItem'|'removeItem'>) {
  const drafts:Partial<Record<Mode,Draft>>={};
  let entries:Highlight[]|undefined;
  let unsaved=false;
  function list():Highlight[] {
    if(entries) return entries;
    entries=[];
    try {
      const data:unknown=JSON.parse(storage().getItem(archiveKey)??'[]');
      if(Array.isArray(data)) for(const row of data.slice(0,5)){
        if(!row || typeof row.code!=='string') continue;
        const record=importReplay(row.code);
        if(record && record.final.outcome!=='active') entries.push({record,featured:row.featured===true});
      }
    } catch { /* A damaged archive is independent of the expedition. */ }
    return entries;
  }
  function archive(record:BattleReplay,isFeatured:boolean) {
    const previous=list().filter(h=>h.record.final.digest!==record.final.digest || h.record.checks[0]!==record.checks[0]);
    const retained=[...previous.filter(e=>e.featured),...previous.filter(e=>!e.featured)].slice(0,4);
    entries=[{record,featured:isFeatured},...previous.filter(e=>retained.includes(e))];
    const encoded=entries.map(e=>({code:exportReplay(e.record),featured:e.featured}));
    // Preserve the newest entries when the origin is approaching its storage quota.
    while(encoded.length){
      try {storage().setItem(archiveKey,JSON.stringify(encoded));unsaved=encoded.length!==entries.length;return;}
      catch {encoded.pop();}
    }
    unsaved=true;
  }
  function commit(ctx:RecordingContext,state:CombatState,input:CombatInput,perform:()=>boolean):boolean {
    const slot='runedeck.replay.draft.'+ctx.mode;
    let draft=drafts[ctx.mode];
    if(draft?.state!==state || draft.key!==ctx.key) {
      let record:BattleReplay|undefined;
      try {
        const saved=JSON.parse(storage().getItem(slot)??'null');
        if(saved?.key===ctx.key && typeof saved.code==='string'){
          const candidate=importReplay(saved.code);
          if(candidate && candidate.act===ctx.act && replayMatches(candidate,state)) record=candidate;
        }
      } catch { /* A legacy or shared mid-battle save can start recording at its current position. */ }
      try {
        draft={key:ctx.key,state,record:record??createReplay(state,ctx.act)};
        drafts[ctx.mode]=draft;
      } catch {
        unsaved=true;
        return perform();
      }
    }
    if(!perform()) return false;
    if(!appendReplay(draft.record,input,state)) {unsaved=true;delete drafts[ctx.mode];return true;}
    const over=state.outcome!=='active' || (ctx.mode==='puzzle' && state.turn>1);
    if(over) {
      if(ctx.mode!=='puzzle' || state.outcome==='victory') {
        try { archive(draft.record,ctx.mode==='puzzle'||featured(state,draft.record)); }
        catch { unsaved=true; }
      }
      delete drafts[ctx.mode];
      try {storage().removeItem(slot);} catch {unsaved=true;}
    } else {
      try {storage().setItem(slot,JSON.stringify({key:ctx.key,code:exportReplay(draft.record)}));}
      catch {unsaved=true;}
    }
    return true;
  }
  return {list,commit,unsaved:()=>unsaved};
}
