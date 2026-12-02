import { recoverLegacyTurnStart } from '../combat/turnReset';
import { applyCombatInput, type CombatInput } from '../combat/input';
import { cloneCombat, handCapacity, type CombatState } from '../combat/state';
import { decodeShareCode, encodeShareCode } from '../shareCode';
import { checksum, stamp, stampCache, wireCopy } from './fingerprint';
import { CUSTOM_RULES, LEGACY_RULES, RESET_RULES, MAX_ACTIONS, MAX_CODE_LENGTH, REPLAY_RULES, type BattleReplay, type ReplayRules } from './format';
import { boundedTree, validReplayInput, validReplayShape, validStart } from './validation';
export type { BattleReplay } from './format';

interface Frame { state:CombatState; cursor:number; check:string; stamp:ReturnType<typeof stamp> }
interface Frames {
  head:Frame; viewed?:Frame; hashes:ReturnType<typeof stampCache>;
  published:Pick<BattleReplay,'rules'|'act'|'initial'|'actions'|'checks'|'final'>;
}
const frames=new WeakMap<BattleReplay,Frames>();

function freezeValue(value:unknown):void {
  if(value && typeof value==='object' && !Object.isFrozen(value)) {
    for(const child of Object.values(value)) freezeValue(child);
    Object.freeze(value);
  }
}
function published(replay:BattleReplay):Frames['published'] {
  return {rules:replay.rules,act:replay.act,initial:replay.initial,actions:replay.actions,checks:replay.checks,final:replay.final};
}
function remember(replay:BattleReplay,head:Frame,hashes:ReturnType<typeof stampCache>):Frames {
  freezeValue(replay.initial);
  freezeValue(replay.actions);
  Object.freeze(replay.checks);
  Object.freeze(replay.final);
  const memo={head,hashes,published:published(replay)};
  frames.set(replay,memo);
  return memo;
}

function opening(initial:CombatState,act:number,hashes:ReturnType<typeof stampCache>,rules:ReplayRules):Frame {
  const state=wireCopy(initial), first=stamp(state,undefined,hashes);
  return {state,stamp:first,cursor:0,check:checksum([rules,act,first.digest])};
}

function summary(frame:Frame):BattleReplay['final'] {
  return {turn:frame.state.turn,outcome:frame.state.outcome,digest:frame.stamp.digest};
}

function advance(frame:Frame,input:CombatInput,hashes:ReturnType<typeof stampCache>,rules:ReplayRules):Frame|undefined {
  const state=frame.state;
  if(rules===LEGACY_RULES && input.kind==='reset') return;
  if((rules===LEGACY_RULES || rules===RESET_RULES) && (input.kind==='charm' || input.kind==='discard-charm')) return;
  if(!applyCombatInput(state,input) || state.units.length>512 || state.log.length>60_000) return;
  if(rules===LEGACY_RULES) delete state.turnStart;
  const next=stamp(state,input.kind==='reset'||input.kind==='undo-approach'?undefined:frame.stamp.log,hashes);
  return {state,stamp:next,cursor:frame.cursor+1,check:checksum([frame.check,input,next.digest])};
}

export function createReplay(initial:CombatState,act:number):BattleReplay {
  if(!Number.isInteger(act) || act<1 || act>4 || !validStart(initial)) throw new RangeError('Invalid replay opening');
  const rules=initial.custom===undefined?REPLAY_RULES:CUSTOM_RULES;
  const hashes=stampCache(),head=opening(initial,act,hashes,rules);
  const replay:BattleReplay={version:1,rules,act,initial:wireCopy(head.state),actions:[],
    checks:[head.check],final:summary(head)};
  remember(replay,head,hashes);
  return replay;
}

/** Re-execute once from the supplied opening; no state or claimed result from the sender is applied. */
function verify(replay:BattleReplay):Frames|undefined {
  const hashes=stampCache();
  let head=opening(replay.initial,replay.act,hashes,replay.rules);
  if(head.check!==replay.checks[0]) return;
  for(const [i,input] of replay.actions.entries()) {
    const next=advance(head,input,hashes,replay.rules);
    if(!next || next.check!==replay.checks[i+1]) return;
    head=next;
  }
  const final=replay.final;
  if(head.state.turn!==final.turn || head.state.outcome!==final.outcome || head.stamp.digest!==final.digest) return;
  return remember(replay,head,hashes);
}

function cached(replay:BattleReplay):Frames|undefined {
  const cached=frames.get(replay);
  const wire=cached?.published;
  if(cached && wire && replay.version===1 && replay.rules===wire.rules && wire.act===replay.act &&
    wire.initial===replay.initial && wire.actions===replay.actions && wire.checks===replay.checks && wire.final===replay.final) return cached;
  if(!boundedTree(replay) || !validReplayShape(replay)) return;
  return verify(replay);
}

/** Verify only the new action against the actual resulting state. Rejection leaves the draft intact. */
export function appendReplay(replay:BattleReplay,input:CombatInput,afterState:CombatState):boolean {
  if(replay.actions.length>=MAX_ACTIONS || !validReplayInput(input,handCapacity(replay.initial))) return false;
  const memo=cached(replay);
  if(!memo) return false;
  if((replay.rules===LEGACY_RULES && input.kind==='reset') ||
    (input.kind==='approach' && replay.rules!==REPLAY_RULES && replay.rules!==CUSTOM_RULES)) return upgradeDraft(replay,input,afterState);
  const command=wireCopy(input);
  const next=advance({...memo.head,state:cloneCombat(memo.head.state)},command,memo.hashes,replay.rules);
  if(!next || next.stamp.digest!==liveDigest(afterState,replay.rules)) return false;
  freezeValue(command);
  replay.actions=[...replay.actions,command];
  replay.checks=[...replay.checks,next.check];
  replay.final=summary(next);
  Object.freeze(replay.actions);
  Object.freeze(replay.checks);
  Object.freeze(replay.final);
  memo.head=next;
  memo.published=published(replay);
  return true;
}

function liveDigest(state:CombatState,rules:ReplayRules):string {
  // Old receipts predate checkpoints. A spent reset is never an equivalent old frame.
  if(rules===LEGACY_RULES && !state.turnResetUsed) {
    const {turnStart: _checkpoint,...legacy}=state;
    return stamp(legacy).digest;
  }
  return stamp(state).digest;
}

/** Keep archived M19 receipts intact. Only an active draft adopting the new action needs new receipts. */
function upgradeDraft(replay:BattleReplay,command:CombatInput,afterState:CombatState):boolean {
  const start=wireCopy(replay.initial);
  if(replay.rules===LEGACY_RULES) recoverLegacyTurnStart(start);
  const rules=start.custom?CUSTOM_RULES:REPLAY_RULES;
  const hashes=stampCache();
  let head=opening(start,replay.act,hashes,rules);
  const checks=[head.check];
  for(const input of replay.actions) {
    const next=advance(head,input,hashes,rules);
    if(!next) return false;
    checks.push(next.check);
    head=next;
  }
  const nextCommand=wireCopy(command);
  const result=advance(head,nextCommand,hashes,rules);
  if(!result || result.stamp.digest!==stamp(afterState).digest) return false;
  Object.assign(replay,{rules,initial:start,actions:[...replay.actions,nextCommand],checks:[...checks,result.check],final:summary(result)});
  remember(replay,result,hashes);
  return true;
}

export function replayMatches(replay:BattleReplay,state:CombatState):boolean {
  const head=cached(replay)?.head;
  return !!head && head.state.outcome===state.outcome && head.state.turn===state.turn && head.stamp.digest===liveDigest(state,replay.rules);
}

/** Return an isolated frame. Sequential playback advances the cached viewing cursor one input at a time. */
export function frameAt(replay:BattleReplay,cursor:number):CombatState {
  if(!Number.isInteger(cursor) || cursor<0 || cursor>replay.actions.length) throw new RangeError('Invalid replay cursor');
  const memo=cached(replay);
  if(!memo) throw new Error('Invalid replay');
  if(cursor===memo.head.cursor) return wireCopy(memo.head.state);
  let frame=memo.viewed && memo.viewed.cursor<=cursor ? memo.viewed : opening(replay.initial,replay.act,memo.hashes,replay.rules);
  while(frame.cursor<cursor) {
    const next=advance(frame,replay.actions[frame.cursor],memo.hashes,replay.rules);
    if(!next || next.check!==replay.checks[next.cursor]) throw new Error('Replay frame mismatch');
    frame=next;
  }
  memo.viewed=frame;
  return wireCopy(frame.state);
}

export function exportReplay(replay:BattleReplay):string {
  const code=encodeShareCode('RR1:',JSON.stringify(replay));
  if(code.length>MAX_CODE_LENGTH) throw new RangeError('Replay exceeds the share-code limit');
  return code;
}

export function importReplay(input:string):BattleReplay|undefined {
  if(typeof input!=='string' || input.length>MAX_CODE_LENGTH) return;
  try {
    const json=decodeShareCode('RR1:',input,true);
    if(!json) return;
    const value:unknown=JSON.parse(json);
    if(boundedTree(value) && validReplayShape(value) && verify(value)) return value;
  } catch { return; }
}
