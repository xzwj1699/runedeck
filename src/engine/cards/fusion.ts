import { samePos } from '../board';
import { cardCatalog } from './catalog';
import { legalCardTargets, manhattan } from './range';
import { matchResonance } from './resonances';
import { copyRange } from './restoreRange';
import type { BoardState, Pos, Text, Unit } from '../types';
import { copyCard, type Card, type EffectStep, type Refinement, type SigilId, type TargetRule, type RangeSpec } from './types';

const forgeable = (card: Card) => !card.temporary && card.type !== 'curse' && card.type !== 'status';

export function canFuse(base: Card, catalyst: Card): boolean {
  return [base, catalyst].every(card => forgeable(card) && !card.fusedFrom && card.rarity !== 'fused');
}

export function canImprint(card: Card, sigil: SigilId): boolean {
  return forgeable(card) && card.sigils.length < (card.mythic ? 3 : 2) && !card.sigils.includes(sigil);
}

export function imprintCard(card: Card, sigil: SigilId): Card {
  if (!canImprint(card, sigil)) throw new RangeError('Ineligible sigil imprint');
  const copy = copyCard(card);
  copy.sigils.push(sigil);
  return copy;
}

function bonusSigil(catalyst: Card): SigilId {
  const kinds = catalyst.effects.map(effect => effect.kind);
  if (kinds.includes('SET_TILE')) return 'REFUND';
  if (kinds.includes('PUSH') || kinds.includes('PULL')) return 'FORCE';
  if (kinds.includes('BLOCK')) return 'RETAIN';
  if (kinds.includes('ROW_DAMAGE')) return 'SPLASH';
  if (catalyst.type === 'attack') return 'PIERCE';
  return 'INNATE';
}

function alloyName(base: Card, catalyst: Card): Text {
  const twin = base.name.zh === catalyst.name.zh;
  const zh = twin ? '叠印' : Array.from(catalyst.name.zh).slice(0, 2).join('');
  const en = twin ? 'Twin' : catalyst.name.en.split(' ')[0];
  return { zh: zh + '·' + base.name.zh, en: en + ' ' + base.name.en };
}

function fusedId(base: Card, catalyst: Card, refinement?: Refinement): string {
  // Upgrades and permanent imprints can produce different hybrids of the same two templates.
  const variant = JSON.stringify([refinement, ...[base, catalyst].map(c =>
    [c.rarity, c.cost, c.xCost, c.upgraded, copyRange(c), c.type, c.targeting, c.effects, c.sigils])]);
  let hash = 2166136261;
  for (let i = 0; i < variant.length; i++) hash = Math.imul(hash ^ variant.charCodeAt(i), 16777619);
  return 'fusion:' + base.id + '+' + catalyst.id + ':' + (hash >>> 0).toString(36);
}

const powerEffects = new Set<EffectStep['kind']>(['DAMAGE', 'ROW_DAMAGE', 'BLOCK_SLAM', 'BLOCK', 'COUNTER', 'SUMMON', 'DETONATE_CONSTRUCTS']);
const unscaledEffects = new Set<EffectStep['kind']>(['SET_TILE', 'SWAP', 'MOVE', 'AFTERIMAGE', 'REWIND']);

function strengthen(effects: EffectStep[]): void {
  const first = effects.find(step => powerEffects.has(step.kind));
  if (first) first.amount += 2;
  else effects.push({ kind: 'BLOCK', amount: 2 });
}

function twinnedStep(step: EffectStep, multiplier: number): EffectStep {
  if (unscaledEffects.has(step.kind)) return { ...step };
  const resonanceBase = step.resonanceBase ?? step.amount;
  return { ...step, resonanceBase, amount: Math.floor(resonanceBase * multiplier) };
}

const refinementText: Record<Refinement, Text> = {
  discount: { zh: '精炼使费用降低 1，最低为 0。', en: 'Refinement lowers the cost by 1, to a minimum of 0.' },
  power: { zh: '精炼为首个伤害、格挡、反击或机关耐久基础值加 2；若均无，则获得 2 格挡。',
    en: 'Refinement adds 2 to the first damage, Block, counter or construct HP value. Otherwise gain 2 Block.' },
};

export function fuseCards(base: Card, catalyst: Card, refinement?: Refinement): Card {
  if (!canFuse(base, catalyst)) throw new RangeError('Ineligible fusion materials');
  if (refinement !== undefined && !Object.hasOwn(refinementText, refinement)) throw new RangeError('Invalid refinement');
  const resonance = matchResonance(base, catalyst);
  const twinned = resonance === 'twinned';
  const chargedPair = base.cost > 0 && catalyst.cost > 0;
  const sameRarityDiscount = chargedPair && base.rarity === catalyst.rarity ? 1 : 0;
  const combinedCost = twinned ? base.cost : Math.min(3, Math.max(base.cost, catalyst.cost) + Number(chargedPair) - sameRarityDiscount);
  const cost = Math.max(0, combinedCost - Number(refinement === 'discount'));
  const sigils = [...new Set([...base.sigils, ...catalyst.sigils])].slice(0, 2);
  const converted = base.targeting !== catalyst.targeting || base.range !== catalyst.range ||
    !!base.lob !== !!catalyst.lob || !!base.linePierce !== !!catalyst.linePierce;
  const effects = base.effects.map(step => ({ ...step }));
  if (!twinned) effects.push(...catalyst.effects.map(step => ({ ...step, ...copyRange(catalyst), targeting: catalyst.targeting })));
  if (refinement === 'power') strengthen(effects);
  const description = twinned ? { ...base.description } : {
    zh: base.description.zh + ' 然后：' + catalyst.description.zh +
      (converted ? ' 催化效果优先选原目标，必要时改选最近的合法目标。' : ''),
    en: base.description.en + ' Then: ' + catalyst.description.en +
      (converted ? ' Catalyst effects use the chosen target, or the nearest legal target.' : ''),
  };
  if (refinement) {
    description.zh += ' ' + refinementText[refinement].zh;
    description.en += ' ' + refinementText[refinement].en;
  }
  return {
    ...copyCard(base), id: fusedId(base, catalyst, refinement), name: alloyName(base, catalyst),
    rarity: 'fused', cost, ...(base.xCost || catalyst.xCost ? { xCost: true } : {}), fusedFrom: [base.id, catalyst.id], upgraded: false,
    effects: twinned ? effects.map(step => twinnedStep(step, 8 / 5)) : effects,
    ...(resonance && { resonance }), ...(refinement && { refinement }), description,
    sigils: sigils.length ? sigils : [bonusSigil(catalyst)],
  };
}

export function canElevate(card: Card): boolean {
  return forgeable(card) && card.rarity === 'fused' && !!card.fusedFrom && !card.mythic;
}

export function elevateCard(card: Card): Card {
  if (!canElevate(card)) throw new RangeError('Ineligible elevation');
  const result = copyCard(card);
  result.mythic = true;
  result.name = { zh: '传奇·' + card.name.zh, en: 'Mythic ' + card.name.en };
  const [baseId, catalystId] = card.fusedFrom!;
  const base = cardCatalog.get(baseId), catalyst = cardCatalog.get(catalystId);
  if (!result.resonance && base && catalyst) {
    const recipe = matchResonance(base, catalyst);
    if (recipe) result.resonance = recipe;
  }
  if (result.resonance === 'twinned') {
    if (card.resonance) {
      result.effects = result.effects.map(step => step.resonanceBase === undefined ? step : twinnedStep(step, 2));
    } else {
      // A legacy hybrid kept both sequences. Its post-fusion campfire upgrade follows the tagged catalyst.
      const boundary = result.effects.findIndex(step => step.targeting !== undefined);
      const first = boundary < 0 ? result.effects : result.effects.slice(0, boundary);
      const upgrades = boundary < 0 ? [] : result.effects.slice(boundary).filter(step => !step.targeting);
      result.effects = [...first.map(step => twinnedStep(step, 2)), ...upgrades];
    }
  } else if (!result.resonance) {
    result.effects.push({ kind: 'BLOCK', amount: 2 });
    result.description.zh += ' 传奇强化：额外获得 2 格挡。';
    result.description.en += ' Mythic enhancement grants 2 additional Block.';
  }
  return result;
}

function at(deck: Card[], index: number): Card | undefined {
  return Number.isInteger(index) && index >= 0 ? deck[index] : undefined;
}

export function fuseDeck(deck: Card[], baseIndex: number, catalystIndex: number, refinement?: Refinement): Card | undefined {
  const base = at(deck, baseIndex), catalyst = at(deck, catalystIndex);
  if (!base || !catalyst || baseIndex === catalystIndex || !canFuse(base, catalyst)) return;
  if (refinement !== undefined && !Object.hasOwn(refinementText, refinement)) return;
  const card = fuseCards(base, catalyst, refinement);
  deck[baseIndex] = card;
  deck.splice(catalystIndex, 1);
  return card;
}

export function imprintDeck(deck: Card[], index: number, sigil: SigilId): Card | undefined {
  const card = at(deck, index);
  if (!card || !canImprint(card, sigil)) return;
  return deck[index] = imprintCard(card, sigil);
}

/** Prefer the original square, then the nearest eligible catalyst aim in board reading order. */
export function adaptCatalyst(state: BoardState, hero: Unit, targetPos: Pos, rule: TargetRule,
  spec: RangeSpec = { range:'GLOBAL' }, allowed?: (pos:Pos)=>boolean): Pos | undefined {
  const candidates=legalCardTargets(state,hero,{...spec,targeting:rule});
  const choices=allowed ? candidates.filter(allowed) : candidates;
  const original=choices.find(pos=>samePos(pos,targetPos));
  if(original) return original;
  return choices.sort((a,b)=>manhattan(a,targetPos)-manhattan(b,targetPos) || a.y-b.y || a.x-b.x)[0];
}
