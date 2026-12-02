import { expect,it } from 'vitest';
import { makeEnemy } from '../engine/combat/enemies/catalog';
import { chronoMaw,riftSovereign } from '../engine/combat/enemies/riftBosses';
import { createCombat } from '../engine/combat/state';
import { battleView } from './battleView';
import { riftCellLabel,riftForecastView } from './riftForecast';

it('shows both forecast turns and the ticking shard in both live combat languages',()=>{
  const s=createCombat(91,{enemies:[makeEnemy(chronoMaw,{x:3,y:1})]}),boss=s.units[1];
  for(const [lang,needle] of [['zh','第 2 回合'],['en','Turn 2']] as const) {
    const view=battleView(s,3,lang);
    expect(view).toContain(needle);
    expect(view).toContain(chronoMaw.pattern[2].name[lang]);
    expect(view).toContain(lang==='zh'?'待爆碎片':'timed shard');
    expect(riftCellLabel(boss,boss.timeRift!,lang)).toBe(lang==='zh'?'时砂裂隙':'Time rift');
  }
});

it('explains current health gates, the counter-square and the actual pending shift',()=>{
  const s=createCombat(17,{enemies:[makeEnemy(riftSovereign,{x:3,y:1})]}),boss=s.units[1];
  const markup=riftForecastView(s,boss,'zh');
  expect(markup).toContain('生命下限 220');
  expect(markup).toContain('向右循环移动');
  expect(riftCellLabel(boss,boss.riftAnchor!,'en')).toBe('Astrolabe anchor');
  boss.riftClaimTurn=s.turn;
  expect(riftForecastView(s,boss,'en')).toContain('shift and rewrite are canceled');
});
