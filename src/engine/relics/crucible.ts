import { canFuse, fuseCards } from '../cards/fusion';
import { matchResonance } from '../cards/resonances';
import type { Card } from '../cards/types';
import { handCapacity, type CombatState } from '../combat/state';

/** Remember actual materials so upgrades and imprints survive the pairing and a mid-battle save. */
export function fireCrucible(state: CombatState, card: Card): void {
  if (state.relicCharges['pocket-crucible'] || card.temporary || !canFuse(card, card)) return;
  const history = state.crucibleMaterials ?? [];
  const base = history.find(previous => matchResonance(previous, card));
  if (!base) {
    state.crucibleMaterials = [...history, card];
    return;
  }
  const hybrid = fuseCards(base, card);
  hybrid.cost = 0;
  hybrid.temporary = true;
  delete hybrid.xCost;
  state.relicCharges['pocket-crucible'] = -1;
  delete state.crucibleMaterials;
  (state.hand.length < handCapacity(state) ? state.hand : state.drawPile).push(hybrid);
  state.log.push({ kind:'relic', detail:'pocket-crucible', unitId:'hero', targetId:hybrid.id });
}
