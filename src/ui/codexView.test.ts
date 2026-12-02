import { describe,expect,it } from 'vitest';
import { achievements } from '../engine/meta/achievements';
import { createProfile } from '../engine/meta/profile';
import { codexView } from './codexView';
import { dailyChallenge,mutators,ascensions } from '../engine/run/challenges';
import { heroView } from './heroView';
import { titleView } from './titleView';

describe('expedition journal and challenge setup',()=>{
  it('searches across languages while indicating previously discovered and unknown entries',()=>{
    const profile=createProfile();
    profile.discovered.push('reaction:MELT');
    const zh=codexView(profile,'zh','codex','Melt','reaction');
    expect(zh).toContain('data-entry="reaction:MELT"');
    expect(zh).toContain('元素反应 · 已发现');
    const en=codexView(profile,'en','codex','超导','reaction');
    expect(en).toContain('Superconduct');
    expect(en).toContain('Reactions · Undiscovered');
    expect(en).toContain('data-codex-results');
  });
  it('lists and searches the twenty bilingual charms, showing discoveries after a language switch',()=>{
    const profile=createProfile();
    profile.discovered.push('charm:tidal-stone');
    const zh=codexView(profile,'zh','codex','','charm');
    expect(zh.match(/data-entry="charm:/g)).toHaveLength(20);
    expect(zh).toContain('推浪石');
    const en=codexView(profile,'en','codex','推浪石','charm');
    expect(en.match(/data-entry="charm:/g)).toHaveLength(1);
    expect(en).toContain('Tidal Stone');
    expect(en).toContain('Tactical charms · Discovered');
  });

  it('renders all twenty-one achievements and an empty ledger with a localized explanation',()=>{
    const profile=createProfile();
    profile.achievements.push(achievements[0].id);
    expect(codexView(profile,'en','achievements').match(/data-achievement=/g)).toHaveLength(21);
    expect(codexView(profile,'zh','achievements')).toContain('1 / 21');
    expect(codexView(profile,'en','daily')).toContain('best score');
    expect(codexView(profile,'zh','history')).toContain('战绩');
  });
  it('shows the actual date and mutators before daily play; only unlocked ascensions can be selected',()=>{
    const daily=dailyChallenge('20261202');
    const title=titleView('zh',undefined,daily),hero=heroView('elementalist','en',{daily,ascension:0,unlocked:5});
    expect(title).toContain('2026-12-02');
    for(const id of daily.mutators){
      expect(title).toContain(mutators[id].description.zh);
      expect(hero).toContain(mutators[id].name.en);
    }
    expect(hero).not.toContain('data-ascension');
    const ladder=heroView('elementalist','en',{ascension:1,unlocked:2});
    expect(ladder).toContain('value="3"  disabled');
    expect(ladder).toContain(ascensions[0].description.en);
  });
});
