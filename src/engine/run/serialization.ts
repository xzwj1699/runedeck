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
    const restore = (card: Card) => {
      if (card.range === undefined) restoreCardRange(card);
    };
    data.deck.forEach(restore);
    data.reward?.cards.forEach(restore);
    for (const offer of data.shop?.offers ?? []) if (offer.card) restore(offer.card);
    if (data.combat) {
      const battle = data.combat;
      battle.maxFreeSteps ??= 1;
      battle.freeSteps ??= battle.maxFreeSteps;
      for (const pile of [battle.hand, battle.drawPile, battle.discardPile]) pile.forEach(restore);
    }
    return data;
  } catch {
    return undefined;
  }
}

// Percent-encode Unicode first. Only ES intrinsics are used in the headless engine.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function shareRun(run: RunState): string {
  const bytes = encodeURIComponent(serializeRun(run)).replace(/%([0-9A-F]{2})/g,
    (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
  let code = 'RD1:';
  for (let i = 0; i < bytes.length; i += 3) {
    const bits = (bytes.charCodeAt(i) << 16) | (bytes.charCodeAt(i + 1) << 8) | bytes.charCodeAt(i + 2);
    code += alphabet[(bits >>> 18) & 63] + alphabet[(bits >>> 12) & 63];
    if (i + 1 < bytes.length) code += alphabet[(bits >>> 6) & 63];
    if (i + 2 < bytes.length) code += alphabet[bits & 63];
  }
  return code;
}

export function importRun(input: string): RunState | undefined {
  const code = input.trim();
  if (!code.startsWith('RD1:')) return;
  const data = code.slice(4);
  if (!/^[A-Za-z0-9_-]+$/.test(data) || data.length % 4 === 1) return;
  let escaped = '';
  for (let i = 0; i < data.length; i += 4) {
    const a = alphabet.indexOf(data[i]), b = alphabet.indexOf(data[i + 1]);
    const c = alphabet.indexOf(data[i + 2]), d = alphabet.indexOf(data[i + 3]);
    const bits = (a << 18) | (b << 12) | (Math.max(c, 0) << 6) | Math.max(d, 0);
    const n = Math.min(3, data.length - i - 1);
    for (let j = 0; j < n; j++) escaped += '%' + ((bits >>> (16 - 8 * j)) & 255).toString(16).padStart(2, '0');
  }
  try { return deserializeRun(decodeURIComponent(escaped)); }
  catch { return undefined; }
}
