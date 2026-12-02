import { puzzles } from '../engine/puzzles/catalog';
import { commitPuzzle,puzzleResult,readPuzzle,startPuzzle,writePuzzle } from '../engine/puzzles/session';
import { recordPuzzleWin } from '../engine/meta/profile';
import type { createJournal } from './journal';
import type { Lang } from './i18n';
import { puzzleLibrary,puzzleRoom } from './puzzleView';

export type PuzzlePage='puzzle'|'puzzles';

export function createPuzzleFeature(journal:ReturnType<typeof createJournal>,onStorageError:()=>void,key:string) {
  let attempt:ReturnType<typeof readPuzzle>;
  try {
    attempt=readPuzzle(localStorage.getItem(key)??'');
    if(attempt && recordPuzzleWin(journal.profile,attempt))journal.save();
  } catch {onStorageError();}
  function open(id?:string,fresh=false):PuzzlePage {
    if(!id || !puzzles.some(p=>p.id===id))return 'puzzles';
    if(fresh || attempt?.id!==id || puzzleResult(attempt)!=='active')attempt=startPuzzle(id);
    return 'puzzle';
  }
  return {
    get attempt(){return attempt;},open,commit:commitPuzzle,result:puzzleResult,
    view:(page:PuzzlePage,lang:Lang)=>page==='puzzle' && attempt?puzzleRoom(attempt,journal.profile,lang):puzzleLibrary(journal.profile,attempt,lang),
    save(){if(attempt)localStorage.setItem(key,writePuzzle(attempt));},
    recordWin(){if(attempt)recordPuzzleWin(journal.profile,attempt);},
  };
}
