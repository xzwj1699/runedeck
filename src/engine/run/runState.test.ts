import { describe, expect, it } from 'vitest';
import { previewCardPlay } from '../combat/preview';
import { endTurn, playCard, validTargets } from '../combat/resolver';
import { getHero, type CombatState } from '../combat/state';
import type { Pos } from '../types';
import { availableNodes, createRun, enterRoom, finishBattle, forgeFuse, forgeImprint, leaveRoom, resolveEvent,
  rest, takeReward, upgrade, type RunState } from './runState';
import type { RoomType } from './mapGen';
import { deserializeRun, importRun, serializeRun, shareRun } from './serialization';
import { purchase } from './shop';

function fight(state: CombatState): void {
  for (let turn = 0; turn < 70 && state.outcome === 'active'; turn++) {
    for (let plays = 0; plays < 12; plays++) {
      let best: { i: number; pos: Pos; score: number } | undefined;
      for (let i = 0; i < state.hand.length; i++) {
        for (const pos of validTargets(state, i)) {
          const forecast = previewCardPlay(state, i, pos)!;
          const offense = forecast.units.reduce((sum, delta) =>
            sum + (delta.id === getHero(state).id ? delta.hpDelta : -delta.hpDelta) + Number(delta.lethal) * 4, 0);
          const score = offense + forecast.blockDelta * 0.2;
          if (score > 0 && (!best || score > best.score)) best = { i, pos, score };
        }
      }
      if (!best) break;
      playCard(state, best.i, best.pos);
    }
    endTurn(state);
  }
  expect(state.outcome).not.toBe('active');
}

function room(type: RoomType): RunState {
  const run = createRun(823);
  const first = availableNodes(run)[0];
  first.type = type;
  expect(enterRoom(run, first.id)).toBe(true);
  return run;
}

describe('seeded run orchestration', () => {
  it('preserves a mid-battle snapshot, Unicode share code, shuffle RNG and subsequent reward byte for byte', () => {
    const run = room('battle'), state = run.combat!;
    const i = state.hand.findIndex((_, index) => validTargets(state, index).length > 0);
    playCard(state, i, validTargets(state, i)[0]);
    const json = serializeRun(run);
    const fromSave = deserializeRun(json)!;
    expect(serializeRun(fromSave)).toBe(json);
    const code = shareRun(run);
    expect(code).toMatch(/^RD1:[A-Za-z0-9_-]+$/);
    const fromShare = importRun(code)!;
    expect(serializeRun(fromShare)).toBe(json);
    for (const r of [run, fromSave, fromShare]) {
      fight(r.combat!);
      expect(finishBattle(r)).toBe(true);
      expect(r.phase).toBe('reward');
      expect(finishBattle(r)).toBe(false);
      expect(takeReward(r, 0)).toBe(true);
      expect(takeReward(r, 0)).toBe(false);
    }
    expect(serializeRun(fromSave)).toBe(serializeRun(run));
    expect(serializeRun(fromShare)).toBe(serializeRun(run));
  });

  it('reaches all three act bosses and the victory screen via connected paths and legal cards', () => {
    const run = createRun(221);
    const bosses: number[] = [];
    for (let roomNumber = 0; roomNumber < 36; roomNumber++) {
      const next = availableNodes(run);
      const node = next.find(n => n.type === 'treasure' || n.type === 'campfire') ??
        next.find(n => n.type === 'forge' || n.type === 'shop') ?? next[0];
      expect(node).toBeDefined();
      expect(enterRoom(run, node.id)).toBe(true);
      expect(enterRoom(run, node.id)).toBe(false);
      if (run.combat) {
        fight(run.combat);
        expect(finishBattle(run)).toBe(true);
        if (node.type === 'boss') bosses.push(run.act);
        expect(takeReward(run, null)).toBe(true);
      } else if (run.phase === 'event') {
        expect([0,1,2].some(i => resolveEvent(run, i))).toBe(true);
      } else if (run.phase === 'campfire') rest(run);
      else leaveRoom(run);
    }
    expect(bosses).toEqual([1,2,3]);
    expect(run.phase).toBe('victory');
    expect(run.visited).toHaveLength(36);
    expect(availableNodes(run)).toEqual([]);
  });

  it('validates reachability and rejects malformed/unsupported saved states and share codes', () => {
    const run = createRun(11);
    expect(enterRoom(run, run.map.at(-1)!.id)).toBe(false);
    for (const raw of ['{}', 'broken', JSON.stringify({ ...run, version: 99 }),
      JSON.stringify({ ...run, deck: [null] }), JSON.stringify({ ...run, phase: 'combat' })]) {
      expect(deserializeRun(raw)).toBeUndefined();
    }
    for (const code of ['RD2:e30', 'RD1:x', 'RD1:__%%', 'RD1:e30']) expect(importRun(code)).toBeUndefined();
    expect(deserializeRun(serializeRun(run))).toEqual(run);
    const mid = room('battle');
    const damaged = [
      { ...mid, nodeId: null }, { ...mid, nodeId: 'missing-node' },
      { ...mid, combat: { ...mid.combat, relicCharges: null } },
      { ...mid, combat: { ...mid.combat, relicCharges: { 'iron-bracer': [] } } },
      { ...mid, combat: { ...mid.combat, hand: [{ id: 'strike' }] } },
    ];
    for (const raw of damaged) expect(deserializeRun(JSON.stringify(raw))).toBeUndefined();
  });

  it('restores each room including chosen event, stock, treasure and used forge allowance', () => {
    for (const type of ['shop', 'event', 'treasure', 'forge', 'campfire', 'elite', 'boss'] as const) {
      const run = room(type);
      if (type === 'forge') expect(forgeFuse(run, 0, 1)).toBe(true);
      expect(importRun(shareRun(run))).toEqual(run);
    }
  });

  it('grants chasm gold and elite relic only once and rejects an invalid reward index atomically', () => {
    const run = room('elite'), battle = run.combat!;
    battle.bonusGold = 17;
    fight(battle);
    finishBattle(run);
    expect(run.reward!.gold).toBeGreaterThanOrEqual(47);
    expect(run.reward!.relic).toBeDefined();
    const before = serializeRun(run), coins = run.gold, reward = run.reward!;
    expect(takeReward(run, 99)).toBe(false);
    expect(serializeRun(run)).toBe(before);
    expect(takeReward(run, null)).toBe(true);
    expect(run.gold).toBe(coins + reward.gold);
    expect(run.relics).toContain(reward.relic);
    expect(takeReward(run, null)).toBe(false);
  });

  it('allows one campfire service, and one of each forge service, without repeated charges', () => {
    const run = room('forge');
    expect(forgeFuse(run, 0, 0)).toBe(false);
    expect(forgeFuse(run, 0, 1)).toBe(true);
    expect(forgeFuse(run, 1, 2)).toBe(false);
    expect(forgeImprint(run, 1, 'CHILL')).toBe(true);
    expect(forgeImprint(run, 2, 'CHILL')).toBe(false);
    expect(leaveRoom(run)).toBe(true);
    for (const action of ['rest','upgrade','fuse']) {
      const camp = room('campfire');
      camp.hp = 22;
      const size = camp.deck.length;
      if (action === 'rest') { expect(rest(camp)).toBe(true); expect(camp.hp).toBe(42); }
      if (action === 'upgrade') { expect(upgrade(camp, 0)).toBe(true); expect(camp.deck[0].upgraded).toBe(true); }
      if (action === 'fuse') { expect(forgeFuse(camp, 1, 2)).toBe(true); expect(camp.deck).toHaveLength(size - 1); }
      expect(camp.phase).toBe('map');
      expect(rest(camp)).toBe(false);
    }
  });

  it('sells all four services and keeps money and stock intact on failed purchases', () => {
    const run = room('shop');
    run.gold = 0;
    const initial = serializeRun(run);
    expect(purchase(run, run.shop!.offers[0].id)).toBe(false);
    expect(serializeRun(run)).toBe(initial);
    run.gold = 500;
    for (const kind of ['card','relic','imprint','remove'] as const) {
      const offer = run.shop!.offers.find(o => o.kind === kind)!;
      const oldGold = run.gold;
      if (kind === 'imprint' || kind === 'remove') expect(purchase(run, offer.id)).toBe(false);
      expect(purchase(run, offer.id, 0)).toBe(true);
      expect(run.gold).toBe(oldGold - offer.price);
      expect(offer.sold).toBe(true);
      expect(purchase(run, offer.id, 0)).toBe(false);
    }
    expect(importRun(shareRun(run))).toEqual(run);
  });
});
