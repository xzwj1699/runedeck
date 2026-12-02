import { expect, it } from 'vitest';
import { fuseCards } from '../cards/fusion';
import { canForgeElevate, createRun, enterRoom, forgeElevate, forgeFuse, forgeImprint, leaveRoom, upgrade } from './runState';
import { importRun, shareRun } from './serialization';

function station(act: number, type: 'forge' | 'campfire') {
  const run=createRun(239);
  run.act=act;
  run.map[0].type=type;
  expect(enterRoom(run,run.map[0].id)).toBe(true);
  return run;
}

it('allows fusion, elevation and imprint independently in an Ancient Forge, once per run across room transitions', () => {
  const run=station(2,'forge');
  expect(forgeFuse(run,0,1,'discount')).toBe(true);
  const before=JSON.stringify(run);
  for (const index of [-1,0.5,50,1]) {
    expect(forgeElevate(run,index)).toBe(false);
    expect(JSON.stringify(run)).toBe(before);
  }
  expect(canForgeElevate(run,0)).toBe(true);
  expect(forgeElevate(run,0)).toBe(true);
  expect(run.deck[0]).toMatchObject({ mythic:true, refinement:'discount', resonance:'twinned' });
  expect(run.deck).toHaveLength(9);
  expect(forgeImprint(run,0,'CHILL')).toBe(true);
  expect(leaveRoom(run)).toBe(true);
  run.act=3;
  const node=run.map.find(n=>run.map[0].next.includes(n.id))!;
  node.type='forge';
  expect(enterRoom(run,node.id)).toBe(true);
  expect(forgeFuse(run,1,2,'power')).toBe(true);
  const copy=importRun(shareRun(run))!;
  expect(copy).toEqual(run);
  expect(forgeElevate(copy,1)).toBe(false);
  expect(copy).toEqual(run);
});

it('limits the service to Act II/III forge nodes and leaves room allowances and source cards untouched on rejection', () => {
  for (const [act,type] of [[1,'forge'],[2,'campfire'],[3,'campfire']] as const) {
    const run=station(act,type);
    run.deck[0]=fuseCards(run.deck[0],run.deck[1]);
    const snapshot=JSON.stringify(run);
    expect(canForgeElevate(run,0)).toBe(false);
    expect(forgeElevate(run,0)).toBe(false);
    expect(JSON.stringify(run)).toBe(snapshot);
  }
  const third=station(3,'forge');
  third.deck[0]=fuseCards(third.deck[0],third.deck[1]);
  expect(forgeElevate(third,0)).toBe(true);
  expect(third.forgeUsed).toEqual({fusion:false,imprint:false});
});

it('offers both directions at campfires, consumes one service, and cannot upgrade or fuse a temporary material', () => {
  for (const refinement of ['discount','power'] as const) {
    const run=station(3,'campfire');
    const base=run.deck[0], catalyst=run.deck[2];
    expect(forgeFuse(run,0,2,refinement)).toBe(true);
    expect(run.phase).toBe('map');
    expect(run.deck[0]).toEqual(fuseCards(base,catalyst,refinement));
  }
  const camp=station(2,'campfire');
  camp.deck[0].temporary=true;
  const before=JSON.stringify(camp);
  expect(upgrade(camp,0)).toBe(false);
  expect(forgeFuse(camp,1,0,'power')).toBe(false);
  expect(JSON.stringify(camp)).toBe(before);
});
