import { recoverLegacyTurnStart } from '../combat/turnReset';
import { encodeShareCode, decodeShareCode } from '../shareCode';
import type { RunState } from './runState';
import { isRunState } from './saveValidation';
import { restoreCardRange } from '../cards/range';
import type { Card } from '../cards/types';

export function serializeRun(run: RunState): string {
  return JSON.stringify(run);
}

export function deserializeRun(raw: string): RunState | undefined {
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data === 'object' && data !== null && !Array.isArray(data) && !('ascension' in data)) {
      Object.assign(data, { ascension: 0 });
    }
    if (!isRunState(data)) return;
    data.belt ??= [];
    const restore = (card: Card) => {
      if (card.range === undefined) restoreCardRange(card);
    };
    data.deck.forEach(restore);
    data.reward?.cards.forEach(restore);
    for (const offer of data.shop?.offers ?? []) if (offer.card) restore(offer.card);
    if (data.combat) {
      const battle = data.combat;
      for (const position of [battle, battle.turnStart?.position,battle.approachUndo?.position]) {
        if (!position) continue;
        position.maxFreeSteps ??= 1;
        position.freeSteps ??= position.maxFreeSteps;
        for (const pile of [position.hand, position.drawPile, position.discardPile, position.crucibleMaterials ?? []]) pile.forEach(restore);
      }
      recoverLegacyTurnStart(battle);
    }
    return data;
  } catch {
    return undefined;
  }
}

export function shareRun(run: RunState): string {
  return encodeShareCode('RD1:',serializeRun(run));
}

export function importRun(input: string): RunState | undefined {
  const json=decodeShareCode('RD1:',input);
  if(json!==undefined) return deserializeRun(json);
}
