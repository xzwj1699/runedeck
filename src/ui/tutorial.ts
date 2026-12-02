import { createTutorialModel } from './tutorialModel';
import { tutorialView } from './tutorialView';
import type { Lang } from './i18n';

export function createTutorial(root:HTMLElement,lang:()=>Lang,render:()=>void){
  return createTutorialModel(root,lang,render,tutorialView);
}
