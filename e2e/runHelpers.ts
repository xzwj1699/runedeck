import type { Page } from 'playwright/test';
import { expect } from './fixtures';
import { applyBotAction, nextBotAction } from '../src/engine/ai/bot';
import { createRun, type RunState } from '../src/engine/run/runState';
import { deserializeRun } from '../src/engine/run/serialization';

export async function savedRun(page: Page): Promise<RunState> {
  const json = await page.evaluate(() => localStorage.getItem('runedeck.run.v1'));
  const run = deserializeRun(json ?? '');
  if (!run) throw new Error('No valid persisted run after a completed UI action');
  return run;
}

/** Generate a checkpoint through the same legal actions as a player. The browser enters the next room. */
export function firstBranch(seed: number): RunState {
  const run = createRun(seed);
  let plays = 0;
  for (let i = 0; i < 150; i++) {
    const action = nextBotAction(run, plays);
    if (!applyBotAction(run, action)) throw new Error('Illegal first-room checkpoint action ' + action.kind);
    if (action.kind === 'play') plays++;
    else if (action.kind !== 'step') plays = 0;
    if (run.phase === 'map' && run.visited.length === 1) return run;
  }
  throw new Error('First battle did not lead to a map');
}

export async function restore(page: Page, code: string): Promise<void> {
  await page.locator('[data-share]').click();
  await page.locator('[data-code]').fill(code);
  await page.locator('[data-import]').click();
  await expect(page.locator('dialog')).toHaveCount(0);
}
