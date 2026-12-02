import type { TurnObserver } from '../engine/combat/turnSequence';
import type { CombatInput } from '../engine/combat/input';
import { actInLesson,readLesson,retryLesson,startLesson,writeLesson,type Lesson } from '../engine/tutorial/lesson';
import type { Lang } from './i18n';
import { tutorialEntry } from './tutorialEntry';
import type { tutorialView } from './tutorialView';
import './tutorial.css';

const key='runedeck.tutorial.v1';
export function createTutorialModel(root:HTMLElement,lang:()=>Lang,redraw:()=>void,view:typeof tutorialView){
  let seen=false,awaitingResult=false,lesson:Lesson|undefined;
  try{
    const raw=localStorage.getItem(key);
    if(raw){
      const data:unknown=JSON.parse(raw);
      if(data && typeof data==='object' && 'v' in data && data.v===1){
        seen='seen' in data && data.seen===true;
        if('draft' in data && typeof data.draft==='string') lesson=readLesson(data.draft);
        awaitingResult=!!lesson && 'awaitingResult' in data && data.awaitingResult===true;
      }
    }
  }catch{/* The tutorial also works without browser storage. */}
  function save(){
    try{localStorage.setItem(key,JSON.stringify({v:1,seen,awaitingResult,...(lesson && {draft:writeLesson(lesson)})}));}catch{/* Session progress stays available. */}
  }
  function focus(selector:string){root.querySelector<HTMLElement>(selector)?.focus({preventScroll:true});}
  function open(resumeFinished=false){
    if(!lesson || (lesson.phase==='complete' && !resumeFinished && !awaitingResult)) lesson=startLesson();
    seen=true;save();
  }
  function dismiss(){seen=true;save();}
  function commit(input:CombatInput,observe?:TurnObserver){
    if(!lesson) return false;
    const before=lesson.phase;
    if(!actInLesson(lesson,input,observe)) return false;
    awaitingResult=lesson.battle.outcome!=='active' || (before!==lesson.phase && (lesson.phase==='forge' || lesson.phase==='complete'));
    save();
    return true;
  }
  function click(button:HTMLButtonElement):boolean{
    if(!lesson) return false;
    const d=button.dataset;
    let next='[data-tutorial-retry]';
    if('tutorialRetry' in d) lesson=retryLesson(lesson);
    else if('tutorialRestart' in d) lesson=startLesson();
    else if('tutorialSwap' in d){if(!actInLesson(lesson,{kind:'swap-materials'})) return false;next='[data-tutorial-swap]';}
    else if('tutorialFuse' in d){if(!actInLesson(lesson,{kind:'fuse-materials'})) return false;next='[data-card="0"]';}
    else return false;
    awaitingResult=false;save();redraw();focus(next);return true;
  }
  const state=()=>lesson && lesson.battle.outcome==='active' && (lesson.phase==='walk' || lesson.phase==='shove' || lesson.phase==='fusion')?lesson.battle:undefined;
  const pending=()=>awaitingResult?lesson?.battle:undefined;
  function acknowledge(){awaitingResult=false;save();}
  return {open,pending,acknowledge,leave:dismiss,state,commit,click,dismiss,
    view:()=>view(lesson??=startLesson(),lang(),awaitingResult),entry:()=>tutorialEntry(lang(),seen,lesson)};
}
