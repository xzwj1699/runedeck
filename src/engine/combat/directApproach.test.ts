import { describe, expect, it } from 'vitest';
import { applyBotAction, nextBotAction } from '../ai/bot';
import { cardCatalog } from '../cards/catalog';
import { charmTargets, discardCharm, previewCharmUse, useCharm } from '../charms/actions';
import { availableNodes, createRun, enterRoom } from '../run/runState';
import { importRun, shareRun } from '../run/serialization';
import { startLesson } from '../tutorial/lesson';
import { approachWithCard, undoApproach } from './approach';
import { freeStep, freeStepTargets, previewFreeStep } from './freeStep';
import { previewCardPlay } from './preview';
import { endTurn, playCard } from './resolver';
import { getHero, type CombatState } from './state';
import { captureTurnStart } from './turnReset';

const destination = { x: 2, y: 1 };
const enemy = { x: 3, y: 1 };

function opening() {
  const state = startLesson().battle;
  state.belt = ['aegis-stone'];
  state.freeSteps = state.maxFreeSteps = 2;
  captureTurnStart(state);
  return state;
}

function enterApproach(state: CombatState) {
  const index = state.hand.findIndex(card => card.id === 'shove');
  expect(approachWithCard(state, index, 'shove', destination)).toBe(true);
  expect(state.approachUndo?.index).toBe(index);
}

function saveAtApproach() {
  const run = createRun(0);
  expect(enterRoom(run, availableNodes(run)[0].id)).toBe(true);
  enterApproach(run.combat!);
  return run;
}

describe('approach checkpoints through direct engine calls', () => {
  it('loads an RD1 with a pending approach, lets the AI act and loads the resulting RD1', () => {
    const run = importRun(shareRun(saveAtApproach()))!;
    const before = run.combat!.log.length;
    const action = nextBotAction(run);
    expect(action.kind).toBe('play');
    expect(applyBotAction(run, action)).toBe(true);
    expect(run.combat!.log.length).toBeGreaterThan(before);
    expect(run.combat!.approachUndo).toBeUndefined();
    expect(importRun(shareRun(run))).toEqual(run);
  });

  const actions: [string, (state: CombatState) => boolean][] = [
    ['playing a card', state => playCard(state, 0, enemy)],
    ['taking a second step', state => freeStep(state, freeStepTargets(state)[0])],
    ['using a charm', state => useCharm(state, 0, charmTargets(state, 0)[0])],
    ['discarding a charm', state => discardCharm(state, 0, 'aegis-stone')],
  ];
  it.each(actions)('closes the refund after %s', (_, act) => {
    const state = opening();
    enterApproach(state);
    expect(act(state)).toBe(true);
    expect(state.approachUndo).toBeUndefined();
    expect(undoApproach(state)).toBe(false);
  });

  it('closes the refund before emitting a terminal end-turn frame', () => {
    const state = opening();
    getHero(state).hp = 1;
    state.hand.push(cardCatalog.get('scorch')!);
    captureTurnStart(state);
    enterApproach(state);
    const outcomes: string[] = [];
    endTurn(state, undefined, frame => {
      expect(frame.state.approachUndo).toBeUndefined();
      outcomes.push(frame.state.outcome);
    });
    expect(outcomes).toEqual(['defeat']);
    expect(state.approachUndo).toBeUndefined();
  });

  it('preserves a full refund across rejected commands and successful forecasts', () => {
    const state = opening();
    const before = JSON.stringify(state);
    enterApproach(state);
    const pending = state.approachUndo;
    const unreachable = { x: -1, y: -1 };
    expect(playCard(state, 0, unreachable)).toBe(false);
    expect(freeStep(state, enemy)).toBe(false);
    expect(useCharm(state, 0, unreachable)).toBe(false);
    expect(discardCharm(state, 0, 'energy-stone')).toBe(false);
    expect(approachWithCard(state, 0, 'guard', destination)).toBe(false);
    expect(previewCardPlay(state, 0, enemy)).toBeDefined();
    expect(previewFreeStep(state, freeStepTargets(state)[0])).toBeDefined();
    expect(previewCharmUse(state, 0, charmTargets(state, 0)[0])).toBeDefined();
    expect(state.approachUndo).toBe(pending);
    expect(undoApproach(state)).toBe(true);
    expect(JSON.stringify(state)).toBe(before);
  });

  it.each(['live', 'checkpoint'] as const)('rejects a different card in the %s hand at the stored index', source => {
    const run = saveAtApproach();
    const state = run.combat!;
    const frame = state.approachUndo!;
    const hand = source === 'live' ? state.hand : frame.position.hand;
    const other = hand.findIndex(card => card.id !== frame.cardId);
    expect(other).toBeGreaterThanOrEqual(0);
    [hand[other], hand[frame.index]] = [hand[frame.index], hand[other]];
    expect(importRun(shareRun(run))).toBeUndefined();
    expect(undoApproach(state)).toBe(false);
    expect(state.approachUndo).toBe(frame);
  });
});
