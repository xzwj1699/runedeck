import type { Profile } from '../engine/meta/profile';
import { heroes } from '../engine/heroes';
import type { HeroId } from '../engine/cards/types';
import { dailyChallenge } from '../engine/run/challenges';
import { createRun,type RunState } from '../engine/run/runState';
import { heroView } from './heroView';
import { localCalendarDay } from './journal';
import type { Lang } from './i18n';

export function freshSeed(previous?:number):number {
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  return seed===previous?(seed+1)>>>0:seed;
}

export function createExpeditionSetup(root:HTMLElement,career:Pick<Profile,'history'|'ascension'>,redraw:()=>void,start:(run:RunState)=>void) {
  const levels=career.ascension;
  let choosing=false,hero:HeroId='vanguard',level=0,seed='',daily:string|undefined;
  function focusHero(preventScroll:boolean) {
    root.querySelector<HTMLElement>(`[data-hero="${hero}"]`)?.focus({preventScroll});
  }
  root.addEventListener('input',event=>{
    if(event.target instanceof HTMLInputElement && event.target.hasAttribute('data-seed')) seed=event.target.value;
  });
  root.addEventListener('change',event=>{
    if(!choosing) return;
    const input=event.target;
    if(input instanceof HTMLSelectElement && input.hasAttribute('data-ascension')) {
      level=Math.max(0,Math.min(levels[hero],Number(input.value)||0));
      redraw();root.querySelector<HTMLElement>('[data-ascension]')?.focus();
    } else if(input instanceof HTMLInputElement) {
      const selected=heroes.find(h=>h.id===input.dataset.hero);
      if(selected){hero=selected.id;level=Math.min(level,levels[hero]);redraw();focusHero(false);}
    }
  });
  function click(data:DOMStringMap) {
    if('new' in data || 'daily' in data) {
      daily='daily' in data?localCalendarDay():undefined;
      const field=root.querySelector<HTMLInputElement>('[data-seed]');
      if(!daily && field && !field.reportValidity()) return true;
      seed=field?.value??'';level=0;choosing=true;
      redraw();focusHero(true);return true;
    }
    if('start' in data && choosing) {
      start(createRun(seed?Number(seed):freshSeed(),hero,{ascension:level,daily}));return true;
    }
    return false;
  }
  return {click,close(){choosing=false;},choosing:()=>choosing,seed:()=>seed,
    view:(lang:Lang)=>heroView(hero,lang,{ascension:level,unlocked:levels[hero],daily:daily?dailyChallenge(daily):undefined},career)};
}
