import { describe, expect, it } from 'vitest';
import { fuseCards, imprintCard } from '../cards/fusion';
import { vanguardCards } from '../cards/vanguard';
import { createCombat, getHero } from '../combat/state';
import { summonConstruct } from '../combat/constructs';
import { playCard } from '../combat/resolver';
import { paintTile, setTerrain } from '../elements';
import { heroCatalog, heroes } from '../heroes';
import { availableNodes, createRun, enterRoom, finishBattle, type RunState } from '../run/runState';
import { deserializeRun, serializeRun } from '../run/serialization';
import { achievements } from './achievements';
import { codexEntries, searchCodex } from './codex';
import { beginAttempt, createProfile, observeRun, readProfile, writeProfile, type Profile } from './profile';

function encounter() {
  const run = createRun(734);
  enterRoom(run,availableNodes(run)[0].id);
  run.combat = createCombat(11);
  return run;
}

function completed(profile: Profile, run: RunState, won: boolean): void {
  beginAttempt(profile,run);
  run.phase = won ? 'victory' : 'defeat';
  if (won) run.act=3;
  observeRun(profile,run);
}

describe('progress journal', () => {
  it('indexes the complete bilingual catalogs and normalizes multi-word queries and category filters', () => {
    expect(codexEntries).toHaveLength(325);
    expect(new Set(codexEntries.map(e=>e.key)).size).toBe(325);
    expect(searchCodex('','card')).toHaveLength(156);
    expect(searchCodex('','relic')).toHaveLength(72);
    expect(searchCodex('','charm')).toHaveLength(20);
    expect(searchCodex('','sigil')).toHaveLength(12);
    expect(searchCodex('','reaction')).toHaveLength(5);
    expect(searchCodex('','enemy')).toHaveLength(46);
    expect(searchCodex(' ｍＥＬＴ ','reaction').map(e=>e.id)).toEqual(['MELT']);
    expect(searchCodex('易伤','reaction').map(e=>e.id)).toContain('SUPERCONDUCT');
    expect(searchCodex('Vanguard Strike','card').map(e=>e.id)).toContain('strike');
    expect(searchCodex('Vanguard Strike','enemy')).toHaveLength(0);
    expect(searchCodex('双生熔炉核心','enemy').map(e=>e.id)).toEqual(['twin-crucible']);
  });

  it('discovers only encountered content; a live reaction and a real first-turn kill unlock once', () => {
    const profile=createProfile(), run=encounter(), battle=run.combat!;
    beginAttempt(profile,run);
    expect(observeRun(profile,run).map(a=>a.id)).toContain('trailhead');
    expect(profile.discovered).toContain('enemy:raider');
    expect(profile.discovered).not.toContain('enemy:astral-grandmaster');
    expect(profile.discovered).not.toContain('reaction:MELT');
    const foe=battle.units[1];
    battle.units=[getHero(battle),foe];
    foe.pos = { x:2, y:1 };
    setTerrain(battle,foe.pos,'FROST');
    paintTile(battle,foe.pos,'FIRE');
    battle.hand=[vanguardCards[0]];
    expect(playCard(battle,0,foe.pos)).toBe(true);
    expect(observeRun(profile,run).map(a=>a.id)).toContain('opening');
    expect(profile.discovered).toContain('reaction:MELT');
    finishBattle(run);
    expect(observeRun(profile,run).map(a=>a.id)).toContain('spoils');
    const reloaded=readProfile(writeProfile(profile));
    expect(observeRun(reloaded,deserializeRun(serializeRun(run))!)).toEqual([]);
    expect(reloaded).toEqual(profile);
  });

  it('allocates distinct same-seed replay attempts and idempotently resumes saved or imported historical attempts', () => {
    const p=createProfile();
    const a=createRun(32), b=createRun(32);
    completed(p,a,true); completed(p,b,false);
    expect(p.history).toHaveLength(2);
    expect(a.journalId).not.toBe(b.journalId);
    beginAttempt(p,a);
    observeRun(p,deserializeRun(serializeRun(a))!);
    expect(p.history).toHaveLength(2);
    const legacy=createRun(32);
    legacy.phase='defeat';
    observeRun(p,legacy); observeRun(p,legacy);
    expect(p.history).toHaveLength(3);
  });

  it('unlocks each difficulty per hero only once, and caps the ladder at ten', () => {
    const profile=createProfile();
    for(let level=0;level<=10;level++){
      const run=createRun(10,'elementalist',{ascension:level});
      completed(profile,run,true);
      observeRun(profile,run);
      expect(profile.ascension.elementalist).toBe(Math.min(10,level+1));
    }
    completed(profile,createRun(1,'artificer'),false);
    expect(profile.ascension.vanguard).toBe(0);
    expect(profile.ascension.artificer).toBe(0);
    expect(profile.history).toHaveLength(12);
    expect(profile.achievements).toContain('summit');
    completed(profile,createRun(2,'vanguard'),true);
    completed(profile,createRun(2,'artificer'),true);
    expect(profile.achievements).toContain('trinity');
  });

  it('compares independent attempts on the same daily board and retains the highest score per calendar day', () => {
    const profile=createProfile();
    for(const [date,gold] of [['20261202',50],['20261202',20],['20261202',80],['20261203',100]] as const) {
      const run=createRun(0,'vanguard',{daily:date});
      run.gold=gold;
      completed(profile,run,true);
    }
    expect(profile.history).toHaveLength(4);
    expect(profile.dailyBest.map(row=>row.dailyDate)).toEqual(['20261203','20261202']);
    const best=profile.history.filter(r=>r.dailyDate==='20261202').map(r=>r.score);
    expect(profile.dailyBest[1].score).toBe(Math.max(...best));
    expect(profile.ascension.vanguard).toBe(0);
    expect(profile.achievements).toContain('daily-laurel');
    expect(readProfile(writeProfile(profile))).toEqual(profile);
  });

  it('rejects malformed progress, out-of-range unlocks, unknown discovery IDs, and damaged history rows', () => {
    const profile=createProfile();
    for (const raw of ['', '{}', JSON.stringify({...profile,version:0}),JSON.stringify({...profile,discovered:['enemy:missing']}),
      JSON.stringify({...profile,history:[null]}),JSON.stringify({...profile,ascension:{...profile.ascension,vanguard:11}})]) {
      expect(readProfile(raw)).toEqual(createProfile());
    }
  });

  it('covers all 21 achievement predicates across combat events, deck building, exploration and completion', () => {
    const profile=createProfile(), run=encounter(), battle=run.combat!;
    expect(observeRun(createProfile(),createRun(101))).toEqual([]);
    run.deck[0]=fuseCards(vanguardCards[0],vanguardCards[1]);
    run.deck[0]=imprintCard(run.deck[0],'CHILL');
    for (const [i,x] of [0,1,2].entries()) {
      const device=summonConstruct(battle,{x,y:0},'turret')!;
      if (!i) device.charge=2;
    }
    getHero(battle).block=21;
    run.gold=180;
    for (const key of ['MELT','SUPERCONDUCT','DETONATE','OVERLOAD','SHATTER']) battle.log.push({kind:'reaction',detail:key});
    battle.log.push({kind:'collision',detail:'wall'},{kind:'collision',detail:'unit'});
    battle.outcome='victory';
    observeRun(profile,run);
    run.map.find(n=>n.id===run.nodeId)!.type='elite';
    finishBattle(run); observeRun(profile,run);
    run.act=2; observeRun(profile,run);
    run.act=3; observeRun(profile,run);
    completed(profile,run,true);
    for(const hero of heroes) completed(profile,createRun(1,hero.id,{ascension:10}),true);
    completed(profile,createRun(0,heroCatalog.vanguard.id,{daily:'20261202'}),true);
    const trueEnding=createRun(71);
    trueEnding.act=4;trueEnding.phase='victory';
    observeRun(profile,trueEnding);
    expect(achievements).toHaveLength(21);
    expect(new Set(profile.achievements)).toEqual(new Set(achievements.map(rule=>rule.id)));
    expect(readProfile(writeProfile(profile)).achievements).toEqual(profile.achievements);
  });
});

it('preserves a three-hero journal and allocates a separate ladder for Chronoblade', () => {
  const original = createProfile();
  completed(original, createRun(94, 'vanguard'), true);
  const { chronoblade: _newHero, ...oldLadders } = original.ascension;
  const migrated = readProfile(JSON.stringify({ ...original, ascension:oldLadders }));
  expect(migrated).toEqual(original);
  const run = createRun(94, 'chronoblade');
  completed(migrated, run, true);
  expect(migrated.ascension).toEqual({ ...oldLadders, chronoblade:1 });
  expect(migrated.discovered).toContain('relic:refracting-hourglass');
  expect(migrated.history.map(entry => entry.hero)).toEqual(['chronoblade','vanguard']);
  expect(readProfile(writeProfile(migrated))).toEqual(migrated);
  expect(deserializeRun(serializeRun(run))).toEqual(run);
});
