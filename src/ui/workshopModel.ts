import type { TurnObserver } from '../engine/combat/turnSequence';
import {type CombatInput} from '../engine/combat/input';
import { commitPuzzle,puzzleResult,type PuzzleAttempt } from '../engine/puzzles/session';
import type { SearchResult } from '../engine/puzzles/search';
import { defaultWorkshop,validWorkshop,workshopBudgets,type WorkshopDesign } from '../engine/puzzles/workshop';
import { exportWorkshop,readWorkshopCode,restoreWorkshopAttempt } from '../engine/puzzles/workshopCode';

type Verify=(design:WorkshopDesign,depth:number,done:(result:SearchResult)=>void,failed:()=>void)=>()=>void;
export interface WorkshopPorts {read:()=>string|null;write:(data:string)=>void;verify:Verify;updated:()=>void}
export interface WorkshopState {
  design:WorkshopDesign; status:'draft'|'invalid'|'checking'|'error'|SearchResult['status'];
  result?:SearchResult; attempt?:PuzzleAttempt; code:string; depth:number; explored?:number;
  message?:'field'|'code'|'import-impossible'|'import-limit'|'save'|'attempt';
}
export function workshopModel(ports:WorkshopPorts) {
  const data:WorkshopState={design:defaultWorkshop(),status:'draft',code:'',depth:0};
  let retry:{design:WorkshopDesign;depth:number;importing:boolean;actions?:unknown}|undefined,verifiedDepth=0;
  let cancel:(()=>void)|undefined,revision=0;
  function stop(){revision++;cancel?.();cancel=undefined;}
  function save() {
    try{ports.write(JSON.stringify({version:1,design:data.design,verified:data.result?.status==='solved',depth:verifiedDepth,actions:data.attempt?.actions,awaitingResult:data.attempt?.awaitingResult}));}
    catch {data.message='save';}
  }
  function check(candidate:WorkshopDesign,importing=false,actions?:unknown,depth=0,awaitingResult=false) {
    stop();const token=revision;
    retry=undefined;data.depth=depth;data.status='checking';data.message=undefined;
    ports.updated();
    cancel=ports.verify(candidate,depth,result=>{
      if(token!==revision) return;
      cancel?.();cancel=undefined;
      data.explored=result.explored;
      if(result.status==='limit') {
        if(depth+1<workshopBudgets.length) retry={design:candidate,importing,actions,depth:depth+1};
        data.status='limit';if(importing) data.message='import-limit';
        ports.updated();return;
      }
      if(importing && result.status==='impossible') {
        data.status=data.result?.status??'draft';data.message='import-impossible';ports.updated();return;
      }
      if(result.status==='solved') verifiedDepth=depth;
      data.design=candidate;data.result=result;data.status=result.status;
      if(result.status==='solved' && (importing || actions!==undefined)) {
        data.attempt=restoreWorkshopAttempt(candidate,importing?[]:actions);
        if(data.attempt && awaitingResult && puzzleResult(data.attempt)!=='active') data.attempt.awaitingResult=true;
        if(!data.attempt) data.message='attempt';
      }
      save();ports.updated();
    },()=>{
      if(token!==revision) return;
      cancel?.();cancel=undefined;data.status='error';ports.updated();
    });
  }
  function open() {
    stop();retry=undefined;verifiedDepth=0;data.depth=0;data.explored=undefined;data.attempt=undefined;data.result=undefined;data.code='';data.message=undefined;data.status='draft';
    try {
      const raw=ports.read();const row:unknown=raw && raw.length<300_000?JSON.parse(raw):undefined;
      if(row && typeof row==='object' && 'version' in row && row.version===1 && 'design' in row && validWorkshop(row.design,true)) {
        data.design=row.design;
        if('verified' in row && row.verified===true && validWorkshop(row.design)) {
          const depth='depth' in row && typeof row.depth==='number' && Number.isInteger(row.depth) && workshopBudgets[row.depth]?row.depth:0;
          check(data.design,false,'actions' in row?row.actions:undefined,depth,'awaitingResult' in row && row.awaitingResult===true);return;
        }
      }
    } catch {data.message='save';}
    ports.updated();
  }
  function edit(next:WorkshopDesign) {
    if(!validWorkshop(next,true)) return false;
    stop();retry=undefined;verifiedDepth=0;data.depth=0;data.explored=undefined;data.design=next;data.result=undefined;data.status='draft';data.message=undefined;data.code='';data.attempt=undefined;save();
    return true;
  }
  function verify() {
    if(!validWorkshop(data.design)) {stop();data.status='invalid';data.result=undefined;ports.updated();return;}
    check(data.design);
  }
  function deepen() {
    if(data.status==='limit' && retry) check(retry.design,retry.importing,retry.actions,retry.depth);
  }
  function cancelCheck() {
    stop();retry=undefined;data.explored=data.result?.explored;data.depth=verifiedDepth;
    data.status=data.result?.status??'draft';data.message=undefined;ports.updated();
  }
  function importCode() {
    const candidate=readWorkshopCode(data.code);
    if(!candidate) {data.message='code';ports.updated();return;}
    check(candidate,true);
  }
  function exportCode() {
    if(data.status!=='solved' || !data.result) return;
    data.code=exportWorkshop(data.design,data.result)??'';ports.updated();
  }
  function play() {
    if(data.status!=='solved') return;
    data.attempt=restoreWorkshopAttempt(data.design,[]);save();ports.updated();
  }
  function editMode(){data.attempt=undefined;save();ports.updated();}
  function commit(input:CombatInput,observe?:TurnObserver):boolean {
    if(!data.attempt || !commitPuzzle(data.attempt,input,observe)) return false;
    save();return true;
  }
  const state=()=>data.attempt && puzzleResult(data.attempt)==='active'?data.attempt.state:undefined;
  const pending=()=>data.attempt?.awaitingResult?data.attempt.state:undefined;
  function acknowledge(){if(data.attempt) delete data.attempt.awaitingResult;save();}
  return {data,pending,acknowledge,open,edit,verify,deepen,cancelCheck,importCode,exportCode,play,editMode,commit,state,leave:stop};
}
