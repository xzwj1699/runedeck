import { describe, expect, it } from 'vitest';
import { generateMap, type RiftKey, type RoomType } from './mapGen';
import { availableNodes, canClaimKey, canEnterRift, claimKey, createRun, enterRoom, finishBattle,
  rest, takeReward } from './runState';
import { deserializeRun, importRun, serializeRun, shareRun } from './serialization';

function room(type: RoomType, act = 1) {
  const run = createRun(188);
  run.act = act;
  run.map = generateMap(run.seed,act);
  run.map[0].type = type;
  expect(enterRoom(run,run.map[0].id)).toBe(true);
  return run;
}

function reward(type: 'boss' | 'elite' | 'battle', act: number) {
  const run = room(type,act);
  run.combat!.outcome = 'victory';
  expect(finishBattle(run)).toBe(true);
  return run;
}

describe('the three astral keys and optional fourth act', () => {
  it('offers a connected route to all key sources across the regular acts on 100 seeds', () => {
    const keyBits: Partial<Record<RoomType,number>> = { elite: 1, treasure: 2, campfire: 4 };
    for (let seed = 1; seed <= 100; seed++) {
      let masks = new Set([0]);
      for (let act = 1; act <= 3; act++) {
        const map = generateMap(seed,act);
        const reached = new Map([[map[0].id,masks]]);
        for (const node of map) {
          const outcomes = new Set([...reached.get(node.id) ?? []].map(m => m | (keyBits[node.type] ?? 0)));
          for (const id of node.next) reached.set(id,new Set([...reached.get(id) ?? [],...outcomes]));
          if (node.type === 'boss') masks = outcomes;
        }
      }
      expect(masks.has(7)).toBe(true);
    }
  });

  it('allows one free red key after an elite while preserving gold, relic and chosen card', () => {
    for (const rank of ['boss','battle'] as const) expect(canClaimKey(reward(rank,1),'red')).toBe(false);
    const run = reward('elite',1);
    const loot = serializeRun(run);
    expect(claimKey(run,'red')).toBe(true);
    const saved = importRun(shareRun(run))!;
    expect(claimKey(saved,'red')).toBe(false);
    expect(saved.reward).toEqual(deserializeRun(loot)!.reward);
    const relic = saved.reward!.relic!, card = saved.reward!.cards[1];
    expect(takeReward(saved,1)).toBe(true);
    expect(saved.relics).toContain(relic);
    expect(saved.deck.at(-1)).toEqual(card);
    expect(saved.keys).toEqual(['red']);
  });

  it('exchanges only the treasure relic and spends the entire campfire visit for the gold key', () => {
    const run = room('treasure'), {relic,gold} = run.reward!;
    const purse = run.gold;
    expect(claimKey(run,'blue')).toBe(true);
    expect(run.gold).toBe(purse+gold);
    expect(run.relics).not.toContain(relic);
    expect(run.phase).toBe('map');
    expect(claimKey(run,'blue')).toBe(false);
    const camp = room('campfire');
    camp.keys = [...run.keys!];
    camp.hp = 3;
    expect(claimKey(camp,'gold')).toBe(true);
    expect(camp.hp).toBe(3);
    expect(rest(camp)).toBe(false);
    expect(importRun(shareRun(camp))!.keys).toEqual(['blue','gold']);
  });

  it.each<RiftKey>(['red','blue','gold'])('requires the %s key and rejects a premature portal without consuming loot', missing => {
    const run = reward('boss',3);
    run.keys = (['red','blue','gold'] as const).filter(key => key !== missing);
    const before = serializeRun(run);
    expect(canEnterRift(run)).toBe(false);
    expect(takeReward(run,null,true)).toBe(false);
    expect(serializeRun(run)).toBe(before);
  });

  it('allows the same saved reward to take a normal victory or enter the fourth chapter once', () => {
    const run = reward('boss',3);
    run.keys = ['blue','gold','red'];
    expect(canEnterRift(run)).toBe(true);
    const normal = importRun(shareRun(run))!;
    expect(takeReward(normal,null)).toBe(true);
    expect([normal.act,normal.phase]).toEqual([3,'victory']);
    expect(takeReward(run,2,true)).toBe(true);
    expect(run.act).toBe(4);
    expect(availableNodes(run)).toHaveLength(1);
    const branch = importRun(shareRun(run))!;
    expect(enterRoom(branch,availableNodes(branch)[0].id)).toBe(true);
    expect(branch.combat!.units.filter(u=>u.boss).map(u=>u.templateId)).toEqual(['rift-sovereign']);
    expect(importRun(shareRun(branch))).toEqual(branch);
    branch.combat!.outcome='victory';
    expect(finishBattle(branch)).toBe(true);
    expect(canEnterRift(branch)).toBe(false);
    expect(takeReward(branch,null)).toBe(false);
    expect(branch.reward).toBeUndefined();
    expect([branch.act,branch.phase]).toEqual([4,'victory']);
    expect(availableNodes(branch)).toEqual([]);
  });

  it('restores old keyless saves and rejects duplicates, unknown keys or forged chapter geometry', () => {
    const run = createRun(221);
    expect(importRun(shareRun(run))).toEqual(run);
    for (const keys of [['red','red'],['green'],true]) {
      expect(deserializeRun(JSON.stringify({...run,keys}))).toBeUndefined();
    }
    for (const invalid of [{act:4},{act:4,keys:['red','blue','gold']},{act:5}]) {
      expect(deserializeRun(JSON.stringify({...run,...invalid}))).toBeUndefined();
    }
  });
});
