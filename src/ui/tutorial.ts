import type { CombatInput } from '../engine/combat/input';
import { actInLesson,readLesson,retryLesson,startLesson,writeLesson,type Lesson } from '../engine/tutorial/lesson';
import type { Lang } from './i18n';
import { tutorialEntry,tutorialView } from './tutorialView';
import './tutorial.css';

const key='runedeck.tutorial.v1';
export function createTutorial(root:HTMLElement,lang:()=>Lang,redraw:()=>void){
  let seen=false,lesson:Lesson|undefined;
  try{
    const raw=localStorage.getItem(key);
    if(raw){
      const data:unknown=JSON.parse(raw);
      if(data && typeof data==='object' && 'v' in data && data.v===1){
        seen='seen' in data && data.seen===true;
        if('draft' in data && typeof data.draft==='string') lesson=readLesson(data.draft);
      }
    }
  }catch{/* The tutorial also works without browser storage. */}
  function save(){
    try{localStorage.setItem(key,JSON.stringify({v:1,seen,...(lesson && {draft:writeLesson(lesson)})}));}catch{/* Session progress stays available. */}
  }
  function focus(selector:string){root.querySelector<HTMLElement>(selector)?.focus({preventScroll:true});}
  function open(resumeFinished=false){
    if(!lesson || (lesson.phase==='complete' && !resumeFinished)) lesson=startLesson();
    seen=true;save();
  }
  function dismiss(){seen=true;save();}
  function commit(input:CombatInput){
    if(!lesson) return false;
    const before=lesson.phase;
    if(!actInLesson(lesson,input)) return false;
    save();
    if(before!==lesson.phase && lesson.phase==='forge') queueMicrotask(()=>focus('[data-tutorial-fuse]'));
    if(before!==lesson.phase && lesson.phase==='complete') queueMicrotask(()=>focus('[data-tutorial-complete] [data-home]'));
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
    save();redraw();focus(next);return true;
  }
  const state=()=>lesson && lesson.battle.outcome==='active' && (lesson.phase==='walk' || lesson.phase==='shove' || lesson.phase==='fusion')?lesson.battle:undefined;
  return {open,leave:dismiss,state,commit,click,dismiss,
    view:()=>tutorialView(lesson??=startLesson(),lang()),entry:()=>tutorialEntry(lang(),seen,lesson)};
}
