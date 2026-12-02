import { expect,it } from 'vitest';
import { actBoss } from '../engine/run/actBoss';
import { generateMap } from '../engine/run/mapGen';
import { createRun } from '../engine/run/runState';
import { bossLaws } from './bossLaws';
import { escape } from './i18n';
import { mapView } from './mapView';
import { tokenArt } from './runes';

it.each(['zh','en'] as const)('matches each %s node portrait and accessible rule to its header and real chapter',lang=>{
  const seen=new Set<string>();
  for(const seed of [0,9]) for(const act of [1,2,3,4]){
    const run=createRun(seed);run.act=act;run.map=generateMap(seed,act);
    const view=mapView(run,lang),boss=actBoss(run),law=bossLaws[boss.id],art=tokenArt(boss.id,false);
    seen.add(boss.id);
    expect(view).toContain('data-map-boss="'+boss.id+'"');
    expect(view).toContain(escape(law.counter[lang]));
    expect(view.split(art)).toHaveLength(act===4?2:3);
    if(act===4) continue;
    const label=escape([boss.name[lang],law.name[lang],law.counter[lang]].join(' · '));
    const node=view.match(/<span data-node="[^"]*"[^>]+data-room-type="boss"[^>]*>/)?.[0];
    expect(node).toContain('title="'+label+'"');
    expect(node?.match(/aria-label="([^"]+)"/)?.[1]).toContain(label);
  }
  expect(seen.size).toBe(7);
});
