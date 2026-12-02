import { charmCatalog } from '../engine/charms/catalog';
import { eventCatalog,eventChoiceBlock } from '../engine/run/events';
import type { RunState } from '../engine/run/runState';
import { escape,tr,type Lang } from './i18n';

export function eventView(run:RunState,lang:Lang):string {
  const event=eventCatalog.get(run.eventId??'');
  if(!event) return '';
  const t=tr(lang),blocked=event.choices.map((_,i)=>eventChoiceBlock(run,event.id,i));
  const hint=blocked.includes('full-belt') ? `<div class="event-belt-notice"><p id="event-belt-hint">${t('符石腰带已满，可先在上方弃置 1 枚符石以腾出空槽。','Your charm belt is full. Discard one charm from the belt above to free a slot.')}</p><button data-event-manage-belt>${t('前往腰带','Go to belt')} ↑</button></div>` : '';
  const options=event.choices.map((choice,i)=>{
    const charm=choice.outcome.charm,reason=blocked[i];
    const description=reason==='full-belt'?' aria-describedby="event-belt-hint"':'';
    return `<button data-event="${i}" ${reason?'disabled':''}${description}><strong>${escape(choice.label[lang])}</strong><small>${escape(choice.description[lang])}</small>${charm?`<small data-event-charm="${charm}">${escape(charmCatalog.get(charm)!.description[lang])}</small>`:''}</button>`;
  }).join('');
  return `<h2>${escape(event.name[lang])}</h2><p>${escape(event.story[lang])}</p>${hint}<div class="room-options">${options}</div>`;
}
