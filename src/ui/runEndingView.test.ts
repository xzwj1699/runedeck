import {expect,it} from 'vitest';
import {createCustomRun} from '../engine/run/custom';
import {createRun} from '../engine/run/runState';
import {defaultChoice} from './forgeView';
import {roomView} from './shopEventView';

it.each(['zh','en'] as const)('keeps unknown, partially observed and genuine zero defeat counts distinct in %s',lang=>{
  const run=createRun(16);run.phase='defeat';
  const view=()=>roomView(run,lang,defaultChoice());
  expect(view()).toContain('data-ending-stat="enemies">0<');
  delete run.defeated;
  expect(view()).toContain('data-ending-stat="enemies">'+(lang==='zh'?'未记录':'Unrecorded')+'<');
  run.defeated={enemies:5,bosses:1,partial:true};
  expect(view()).toContain('data-ending-stat="enemies">≥ 5<');
  expect(view()).toContain('data-ending-stat="bosses">≥ 1<');
  run.phase='map';
  expect(view()).not.toContain('data-run-ending');
});

it('offers the tower from a true custom victory without promising the standard journal badge or score',()=>{
  const run=createCustomRun({seed:4,hero:'vanguard',mutators:['bounty']});
  run.act=4;run.phase='victory';
  const html=roomView(run,'en',defaultChoice());
  expect(html).toContain('Riftfall');
  expect(html).toContain('data-tower-enter');
  expect(html).not.toContain('badge now marks your codex');
  expect(html).not.toContain('score are recorded');
});
