import { samePos } from '../board';
import { legalCardTargets, manhattan } from './range';
import { copyRange } from './restoreRange';
import type { BoardState, Pos, Text, Unit } from '../types';
import { copyCard, type Card, type SigilId, type TargetRule, type RangeSpec } from './types';

const forgeable = (card: Card) => card.type !== 'curse' && card.type !== 'status';

export function canFuse(base: Card, catalyst: Card): boolean {
  return [base, catalyst].every(card => forgeable(card) && !card.fusedFrom && card.rarity !== 'fused');
}

export function canImprint(card: Card, sigil: SigilId): boolean {
  return forgeable(card) && card.sigils.length < 2 && !card.sigils.includes(sigil);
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

function fusedId(base: Card, catalyst: Card): string {
  // Upgrades and permanent imprints can produce different hybrids of the same two templates.
  const variant = JSON.stringify([base, catalyst].map(c => [c.cost, c.upgraded, c.effects, c.sigils, ...(c.xCost ? [true] : [])]));
  let hash = 2166136261;
  for (let i = 0; i < variant.length; i++) hash = Math.imul(hash ^ variant.charCodeAt(i), 16777619);
  return 'fusion:' + base.id + '+' + catalyst.id + ':' + (hash >>> 0).toString(36);
}

export function fuseCards(base: Card, catalyst: Card): Card {
  if (!canFuse(base, catalyst)) throw new RangeError('Ineligible fusion materials');
  const chargedPair = base.cost > 0 && catalyst.cost > 0;
  const sameRarityDiscount = chargedPair && base.rarity === catalyst.rarity ? 1 : 0;
  const cost = Math.min(3, Math.max(base.cost, catalyst.cost) + Number(chargedPair) - sameRarityDiscount);
  const sigils = [...new Set([...base.sigils, ...catalyst.sigils])].slice(0, 2);
  const converted = base.targeting !== catalyst.targeting || base.range !== catalyst.range ||
    !!base.lob !== !!catalyst.lob || !!base.linePierce !== !!catalyst.linePierce;
  return {
    ...copyCard(base), id: fusedId(base, catalyst), name: alloyName(base, catalyst),
    rarity: 'fused', cost, ...(base.xCost || catalyst.xCost ? { xCost: true } : {}), fusedFrom: [base.id, catalyst.id], upgraded: false,
    effects: [
      ...base.effects.map(step => ({ ...step })),
      ...catalyst.effects.map(step => ({ ...step, ...copyRange(catalyst), targeting: catalyst.targeting })),
    ],
    sigils: sigils.length ? sigils : [bonusSigil(catalyst)],
    description: {
      zh: base.description.zh + ' 然后：' + catalyst.description.zh +
        (converted ? ' 催化效果优先选原目标，必要时改选最近的合法目标。' : ''),
      en: base.description.en + ' Then: ' + catalyst.description.en +
        (converted ? ' Catalyst effects use the chosen target, or the nearest legal target.' : ''),
    },
  };
}

function at(deck: Card[], index: number): Card | undefined {
  return Number.isInteger(index) && index >= 0 ? deck[index] : undefined;
}

export function fuseDeck(deck: Card[], baseIndex: number, catalystIndex: number): Card | undefined {
  const base = at(deck, baseIndex), catalyst = at(deck, catalystIndex);
  if (!base || !catalyst || baseIndex === catalystIndex || !canFuse(base, catalyst)) return;
  const card = fuseCards(base, catalyst);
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
  spec: RangeSpec = { range:'GLOBAL' }): Pos | undefined {
  const choices=legalCardTargets(state,hero,{...spec,targeting:rule});
  const original=choices.find(pos=>samePos(pos,targetPos));
  if(original) return original;
  return choices.sort((a,b)=>manhattan(a,targetPos)-manhattan(b,targetPos) || a.y-b.y || a.x-b.x)[0];
}
