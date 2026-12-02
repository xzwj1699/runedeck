import { it, expect } from 'vitest';
import { cardCatalog } from '../cards/catalog';
import { elevateCard, fuseCards } from '../cards/fusion';
import { resonances } from '../cards/resonances';
import { createRun } from '../run/runState';
import { createProfile, observeRun, readProfile, writeProfile } from './profile';
import { searchCodex } from './codex';

it('lists fourteen searchable bilingual recipes, marking only acquired results as discovered', () => {
  expect(searchCodex('','resonance')).toHaveLength(14);
  const profile=createProfile(), run=createRun(21);
  const hybrid=fuseCards(cardCatalog.get('shove')!,cardCatalog.get('ember-script')!);
  run.reward = {gold:2,cards:[hybrid]};
  observeRun(profile,run);
  expect(profile.discovered).not.toContain('resonance:ember-impact');
  run.deck.push(hybrid); observeRun(profile,run); observeRun(profile,run);
  expect(profile.discovered.filter(id=>id.startsWith('resonance:'))).toEqual(['resonance:ember-impact']);
  for (const recipe of resonances) {
    expect(searchCodex(recipe.name.en,'resonance').map(e=>e.id)).toContain(recipe.id);
    expect(searchCodex(recipe.name.zh,'resonance').map(e=>e.id)).toContain(recipe.id);
  }
  expect(readProfile(writeProfile(profile))).toEqual(profile);
});

it('keeps a snapshot of crafted mythics after card removal, reload, and a new run', () => {
  const profile=createProfile(), run=createRun(21);
  const mythic=elevateCard(fuseCards(run.deck[0],run.deck[0]));
  run.deck.push(mythic);
  observeRun(profile,run);
  expect(profile.mythicHall).toEqual([mythic]);
  expect(profile.mythicHall[0]).not.toBe(mythic);
  observeRun(profile,run);
  run.deck.pop();
  const restored=readProfile(writeProfile(profile));
  observeRun(restored,createRun(22));
  expect(restored.mythicHall).toEqual([mythic]);
  expect(restored.discovered).toContain('resonance:twinned');
});

it('migrates an existing journal without erasing ascension or discoveries', () => {
  const old=createProfile();
  old.ascension.artificer=7;
  old.discovered.push('card:strike');
  const raw=JSON.stringify(old,(key,value:unknown)=>key==='mythicHall'?undefined:value);
  expect(readProfile(raw)).toEqual(old);
});
