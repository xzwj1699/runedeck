import { cardCatalog } from './catalog';
import type { Card, EffectStep, RangeSpec } from './types';

export function copyRange(spec: RangeSpec): RangeSpec {
  return { range: spec.range, ...(spec.lob && { lob: true }), ...(spec.linePierce && { linePierce: true }) };
}

// RD1 stores the rendered text on each instance, including the campfire upgrade suffix.
const oldDescriptions: Record<string, [string, string]> = {
  dash: ['移至一个空格，获得 2 点格挡。', 'Move to an empty tile and gain 2 Block.'],
  backstep: ['移至空格，获得 8 点格挡。', 'Move to an empty tile and gain 8 Block.'],
  horizon: ['移至空格，抽 2 张牌。', 'Move to an empty tile and draw 2 cards.'],
  flicker: ['移至一个空格。', 'Move to any empty tile.'],
  sweep: ['对选定行的所有敌人造成 6 点伤害。', 'Deal 6 damage to each enemy in a row.'],
  linebreaker: ['与目标易位，对目标原先所在行造成 12 点伤害。', 'Swap with the target. Deal 12 damage to the target’s original row.'],
};

function restorePart(card: Card, steps: EffectStep[], source: Card): EffectStep[] {
  const old = oldDescriptions[source.id];
  if (old) {
    card.description.zh = card.description.zh.replace(old[0], source.description.zh);
    card.description.en = card.description.en.replace(old[1], source.description.en);
  }
  if (!source.effects.some(e => e.kind === 'MOVE')) return steps;
  for (const step of steps) if (step.kind === 'MOVE') step.amount = 4;
  if (source.id === 'shuttle-hop' || source.id === 'leeward') {
    card.description.zh = card.description.zh.replace('移至目标空格', '跃至 2–4 格外的空位');
    card.description.en = card.description.en.replace('Move to the chosen empty tile', 'Blink 2–4 tiles to an empty space');
  }
  if (source.id === 'dash' && !steps.some(e => e.kind === 'GAIN_STEP')) {
    steps.splice(2, 0, { kind: 'GAIN_STEP', amount: 1 });
  }
  return steps;
}

function baseLength(card: Card, base: Card): number {
  const tagged = card.effects.findIndex(e => e.targeting !== undefined);
  if (tagged >= 0) return tagged;
  // M10 marked only differently targeted catalysts. Same-target pairs retain the two source effect lists.
  const hasNewDash = card.effects[2]?.kind === 'GAIN_STEP';
  const printed = base.effects.filter(e => e.kind !== 'GAIN_STEP' || hasNewDash).length;
  const baseText = card.description.en.split(' Then: ')[0];
  return printed + Number(base.cost === 0 && baseText.endsWith(' Gain 3 Block.'));
}

/** Migrate RD1 instances without rerolling upgrades, sigils, names or fusion identity. */
export function restoreCardRange(card: Card): void {
  const base = cardCatalog.get(card.fusedFrom?.[0] ?? card.id);
  Object.assign(card, base ? copyRange(base) : { range: card.targeting === 'SELF' ? 'AROUND_HERO' : 'REACH_2' });
  if (!base) return;
  const catalyst = card.fusedFrom && cardCatalog.get(card.fusedFrom[1]);
  if (!catalyst) {
    card.effects = restorePart(card, card.effects, base);
    return;
  }
  const boundary = baseLength(card, base);
  const first = restorePart(card, card.effects.slice(0, boundary), base);
  const remaining = card.effects.slice(boundary);
  const taggedCount = remaining.filter(e => e.targeting !== undefined).length;
  const second = restorePart(card, remaining.slice(0, taggedCount || remaining.length), catalyst);
  for (const step of second) Object.assign(step, copyRange(catalyst), { targeting: catalyst.targeting });
  card.effects = [...first, ...second, ...remaining.slice(taggedCount || remaining.length)];
}
