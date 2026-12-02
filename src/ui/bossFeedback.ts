import type { SoundCue } from '../audio/sfx';
import { bossMessages } from '../engine/combat/bosses/messages';
import type { CombatEvent } from '../engine/types';
import { astrolabeArt } from './bossBoard';
import type { Lang } from './i18n';

const cues:Record<string,SoundCue|undefined>={
  'shell-break':'stone-crack','crucible-overload':'core-burst','loom-overload':'mesh-arc',
  'cut-laser':'star-cut','anchor-break':'anchor-snap','chrono-recoil':'chrono-crack','rift-lock':'rift-lock',
  'rift-shift':'rift-orbit',
};

export function bossBeats(events:readonly CombatEvent[]) {
  const beats=new Map<string,SoundCue>();
  for(const event of events){
    const detail=event.detail;
    const cue=detail && event.kind==='boss' && cues[detail];
    if(detail && cue) beats.set(detail,cue);
  }
  return [...beats].map(([id,cue])=>({id,cue}));
}

export function feedbackMarkup(events:readonly CombatEvent[],lang:Lang):string {
  return bossBeats(events).map(({id})=>{
    const shift=id==='rift-shift',name=bossMessages[id]?.[lang];
    return `<div class="boss-break${shift?' sovereign-shift':''}" ${shift?'data-rift-shift':'data-boss-break="'+id+'"'}>${shift?astrolabeArt():''}<strong>${name}</strong></div>`;
  }).join('');
}

let cleanup:(()=>void)|undefined;
let stopMotion:(()=>void)|undefined;
let activeLayer:HTMLElement|undefined;
export function reduceBossFeedback():void {stopMotion?.();stopMotion=undefined;}

export function translateBossFeedback(lang:Lang):void {
  for(const banner of activeLayer?.querySelectorAll<HTMLElement>('.boss-break')??[]){
    const name=bossMessages[banner.dataset.bossBreak??'rift-shift']?.[lang];
    const title=banner.querySelector('strong');
    if(title && name) title.textContent=name;
  }
}

export function clearBossFeedback():void {cleanup?.();cleanup=undefined;}

export function presentBossFeedback(root:HTMLElement,events:readonly CombatEvent[],lang:Lang,reduced:boolean):void {
  const markup=feedbackMarkup(events,lang);
  if(!markup) return;
  clearBossFeedback();
  const layer=document.createElement('div');
  activeLayer=layer;
  layer.className='boss-feedback';
  layer.setAttribute('data-boss-feedback','');
  layer.setAttribute('role','status');
  layer.setAttribute('aria-live','polite');
  document.body.append(layer);
  layer.innerHTML=markup;
  const arena=root.querySelector<HTMLElement>('.arena');
  const isBreak=!!layer.querySelector('[data-boss-break]');
  const paused:Animation[]=[];
  let release:number|undefined,shake:Animation|undefined;
  if(!reduced && arena && isBreak){
    // Stop the impact frame without delaying the simulation or suppressing player input.
    arena.dataset.bossHitstop='';
    const moving=document.querySelector('.motion-layer');
    for(const anim of moving?.getAnimations({subtree:true})??[]){
      if(anim.playState==='running'){anim.pause();paused.push(anim);}
    }
    release=window.setTimeout(()=>{
      delete arena.dataset.bossHitstop;
      for(const anim of paused) if(anim.playState==='paused') anim.play();
      if(!document.documentElement.classList.contains('reduce-motion') && arena.isConnected) {
        shake=arena.animate([{transform:'translate(0)'},{transform:'translate(-4px,1px)'},
          {transform:'translate(3px,-1px)'},{transform:'translate(-2px,0)'},{transform:'translate(0)'}],{duration:155,easing:'ease-out'});
      }
    },110);
  }
  const timeout=window.setTimeout(clearBossFeedback,2400);
  stopMotion=()=>{
    window.clearTimeout(release);
    shake?.cancel();
    for(const anim of paused) if(anim.playState==='paused') anim.play();
    if(arena) delete arena.dataset.bossHitstop;
  };
  cleanup=()=>{
    reduceBossFeedback();
    window.clearTimeout(timeout);
    activeLayer=undefined;
    layer.remove();
  };
}
