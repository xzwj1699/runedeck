import { describe, expect, it } from 'vitest';
import { cardCatalog } from '../engine/cards/catalog';
import { createProfile, beginAttempt, observeRun, readProfile, writeProfile } from '../engine/meta/profile';
import { searchCodex } from '../engine/meta/codex';
import { generateMap, riftKeys } from '../engine/run/mapGen';
import { claimKey, createRun, takeReward, type RunState } from '../engine/run/runState';
import { importRun, shareRun } from '../engine/run/serialization';
import { defaultChoice } from './forgeView';
import { roomView } from './shopEventView';
import { codexView } from './codexView';
import { mapView, runBar } from './mapView';

const strike=cardCatalog.get('strike')!;
function reward(type:'elite'|'boss',act=1):RunState{
  const run=createRun(145);
  run.act=act;run.map=generateMap(run.seed,act);
  run.nodeId=run.map.find(n=>n.type===type)!.id;
  run.visited.push(run.nodeId);
  run.phase='reward';run.reward={gold:35,relic:'basalt-buckle',cards:[strike]};
  return run;
}

describe('three-key route controls',()=>{
  it('shows the optional red reward beside the original prizes and updates its held state without consuming the card choice',()=>{
    const run=reward('elite');
    const first=roomView(run,'zh',defaultChoice());
    expect(first).toContain('data-key="red"');
    expect(first).toContain('额外领取红钥匙');
    expect(first).toContain('data-reward="0"');
    expect(first).not.toContain('data-key="blue"');
    expect(claimKey(run,'red')).toBe(true);
    const restored=importRun(shareRun(run))!;
    expect(roomView(restored,'en',defaultChoice())).not.toContain('data-key="red"');
    expect(roomView(restored,'en',defaultChoice())).toContain('data-reward="0"');
    expect(runBar(restored,'en')).toContain('data-rift-key="red" data-held="true"');
    expect(runBar(restored,'zh')).toContain('秘钥 1/3');
  });

  it('places the blue trade beside the actual gold and named relic, and the golden key beside all other camp activities',()=>{
    const run=createRun(151);
    run.phase='treasure';run.reward={gold:21,relic:'basalt-buckle',cards:[]};
    const treasure=roomView(run,'en',defaultChoice());
    expect(treasure).toContain('data-key="blue"');
    expect(treasure).toContain('Leave Basalt Clasp and keep 21 gold');
    expect(treasure).toContain('Claim treasure');
    run.phase='campfire';
    const camp=roomView(run,'zh',defaultChoice());
    expect(camp).toContain('data-key="gold"');
    expect(camp).toContain('休息、升级或融合');
    for(const alternative of ['data-rest','data-upgrade','data-forge-confirm']) expect(camp).toContain(alternative);
    expect(claimKey(run,'gold')).toBe(true);
    expect(run.phase).toBe('map');
  });

  it('lets a three-key winner pair the same optional card with either ending and maps only the unlocked fourth-act room',()=>{
    const run=reward('boss',3);
    run.keys=['red','blue'];
    expect(roomView(run,'zh',defaultChoice())).not.toContain('data-ending="rift"');
    run.keys.push('gold');
    for(const lang of ['zh','en'] as const){
      const html=roomView(run,lang,defaultChoice(),0);
      expect(html).toContain('data-rift-card');
      expect(html).toContain('data-ending="standard"');
      expect(html).toContain('data-ending="rift"');
      expect(html).toContain('value="0" selected');
      expect(html).toContain(strike.name[lang]);
      expect(html).not.toContain('data-reward="skip"');
    }
    const standard=importRun(shareRun(run))!;
    expect(takeReward(standard,0)).toBe(true);
    expect(roomView(standard,'zh',defaultChoice())).toContain('三幕凯旋');
    expect(takeReward(run,0,true)).toBe(true);
    expect(run.deck).toEqual(standard.deck);
    const map=mapView(run,'zh');
    expect(map.match(/data-node=/g)).toHaveLength(1);
    expect(map).toContain('第四幕 · 隐藏路线');
    expect(map).toContain('挑战裂隙主宰');
    expect(run.keys).toEqual(riftKeys);
  });
});

describe('true ending badge and local completion history',()=>{
  it('retains old journals and records a genuine fourth-act victory and its two localized badge labels exactly once',()=>{
    const profile=createProfile(),standard=reward('boss',3);
    beginAttempt(profile,standard);
    takeReward(standard,null);observeRun(profile,standard);
    expect(profile.achievements).not.toContain('riftfall');
    const old=JSON.parse(writeProfile(profile));
    delete old.mythicHall;
    const restored=readProfile(JSON.stringify(old));
    expect(restored.history).toEqual(profile.history);
    const ending=createRun(941);
    beginAttempt(restored,ending);
    ending.act=4;ending.phase='victory';
    expect(observeRun(restored,ending).map(a=>a.id)).toContain('riftfall');
    const loaded=readProfile(writeProfile(restored));
    expect(observeRun(loaded,ending)).toEqual([]);
    expect(loaded.history.map(r=>[r.act,r.outcome])).toEqual([[4,'victory'],[3,'victory']]);
    for(const lang of ['zh','en'] as const){
      expect(codexView(loaded,lang,'codex')).toContain('data-true-ending-badge');
      expect(codexView(loaded,lang,'codex')).toContain(lang==='zh'?'真结局徽章':'True ending badge');
      expect(codexView(loaded,lang,'history')).toContain(lang==='zh'?'真结局':'True ending');
      expect(roomView(ending,lang,defaultChoice())).toContain(lang==='zh'?'真结局 · 裂隙归寂':'True ending · Riftfall');
    }
    expect(searchCodex('rift sovereign','enemy').map(e=>e.id)).toContain('rift-sovereign');
  });

  it('preserves a fourth-act defeat without granting a victory badge or double-counting an alternative ending of one saved attempt',()=>{
    const profile=createProfile(),run=createRun(459);
    beginAttempt(profile,run);
    run.act=4;run.phase='defeat';
    observeRun(profile,run);
    expect(profile.achievements).not.toContain('riftfall');
    expect(codexView(profile,'en','codex')).not.toContain('data-true-ending-badge');
    expect(readProfile(writeProfile(profile)).history[0]).toMatchObject({act:4,outcome:'defeat'});
    run.phase='victory';
    observeRun(profile,run);
    run.act=3;
    observeRun(profile,run);
    expect(profile.history).toHaveLength(1);
    expect(profile.history[0]).toMatchObject({act:4,outcome:'victory'});
    expect(profile.ascension[run.hero]).toBe(1);
  });
});
