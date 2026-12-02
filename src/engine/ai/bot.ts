import type { Refinement, SigilId } from '../cards/types';
import { endTurn, playCard } from '../combat/resolver';
import { freeStep } from '../combat/freeStep';
import { claimKey, enterRoom, finishBattle, forgeElevate, forgeFuse, forgeImprint, leaveRoom, resolveEvent, rest, takeReward, upgrade, type RiftKey, type RunState } from '../run/runState';
import { purchase } from '../run/shop';
import type { Pos } from '../types';
import { roomAction } from './strategy';
import { chooseCombatAction, type StepPolicy } from './tactics';

interface Payloads {
  enter: { id: string };
  play: { index: number; pos: Pos };
  step: { pos:Pos };
  end: { guarded: boolean };
  finish: object;
  reward: { index: number | null; openRift?:boolean };
  key: { key:RiftKey };
  event: { index: number };
  buy: { id: string; index?: number };
  fuse: { a: number; b: number; refinement: Refinement };
  elevate: { index: number };
  imprint: { index: number; sigil: SigilId };
  upgrade: { index: number };
  rest: object;
  leave: object;
  done: object;
}

export type BotAction<K extends keyof Payloads = keyof Payloads> = {
  [P in K]: { kind: P } & Payloads[P]
}[K];

export type Expedition = 'standard' | 'rift';

export function nextBotAction(run: RunState, playsThisTurn = 0, steps:StepPolicy='plan', expedition:Expedition='standard'): BotAction {
  if (run.phase !== 'combat' || !run.combat) return roomAction(run,expedition);
  return run.combat.outcome === 'active' ? chooseCombatAction(run.combat, playsThisTurn, steps) : { kind: 'finish' };
}

const commit: { [K in keyof Payloads]: (run: RunState, action: BotAction<K>) => boolean } = {
  enter: (run, action) => enterRoom(run, action.id),
  play: (run, action) => !!run.combat && playCard(run.combat, action.index, action.pos),
  step: (run, action) => !!run.combat && freeStep(run.combat, action.pos),
  end(run) {
    if (!run.combat || run.combat.outcome !== 'active') return false;
    endTurn(run.combat);
    return true;
  },
  finish: finishBattle,
  reward: (run, action) => takeReward(run, action.index, action.openRift),
  key: (run, action) => claimKey(run, action.key),
  event: (run, action) => resolveEvent(run, action.index),
  buy: (run, action) => purchase(run, action.id, action.index),
  fuse: (run, action) => forgeFuse(run, action.a, action.b, action.refinement),
  elevate: (run, action) => forgeElevate(run, action.index),
  imprint: (run, action) => forgeImprint(run, action.index, action.sigil),
  upgrade: (run, action) => upgrade(run, action.index),
  rest,
  leave: leaveRoom,
  done: () => false,
};

/** Commit through exactly the player-facing engine operations. Rejections remain visible to audits. */
export function applyBotAction<K extends keyof Payloads>(run: RunState, action: BotAction<K>): boolean {
  return commit[action.kind](run, action);
}
