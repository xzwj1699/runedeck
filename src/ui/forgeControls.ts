import { sigilIds } from '../engine/cards/sigils';
import type { RunState } from '../engine/run/runState';
import { focusRadarPair,pickRadarPair,swapForgeChoice,type ForgeChoice } from './forgeView';

export function editForgeOption(choice:ForgeChoice,select:HTMLSelectElement):ForgeChoice|undefined {
  const key=select.dataset.forgeInput;
  if(key==='base' || key==='catalyst')return {...choice,[key]:Number(select.value)};
  if(key==='sigil'){
    const sigil=sigilIds.find(id=>id===select.value);
    if(sigil)return {...choice,sigil};
  }
}

export function forgeControl(run:RunState,choice:ForgeChoice,button:HTMLButtonElement,
  update:(next:ForgeChoice)=>void,root:HTMLElement):boolean {
  const d=button.dataset;
  if(d.radarPick!==undefined && (run.phase==='forge' || run.phase==='campfire')){
    update(pickRadarPair(run.deck,choice,d.radarPick));focusRadarPair(root);return true;
  }
  let next:ForgeChoice,selector:string;
  if(d.forgeMode==='fuse' || d.forgeMode==='imprint' || d.forgeMode==='mythic'){
    next={...choice,mode:d.forgeMode};selector='[data-forge-mode="'+d.forgeMode+'"]';
  }else if('forgeSwap' in d){
    next=swapForgeChoice(run.deck,choice);selector='[data-forge-swap]';
  }else if(d.refinement==='discount' || d.refinement==='power'){
    next={...choice,refinement:d.refinement};selector='[data-refinement="'+d.refinement+'"]';
  }else return false;
  update(next);root.querySelector<HTMLElement>(selector)?.focus();return true;
}
