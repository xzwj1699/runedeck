import { terrainRunes } from '../cards/terrainRunes';
import { starterDeck } from '../cards/vanguard';
import type { Card } from '../cards/types';
import type { Tile } from '../types';
import { createCombat } from './state';

export const galleryTiles: Tile[] = [
  'NORMAL', 'RUNE_AMP', 'SHOCK', 'SHOCK', 'NORMAL',
  'NORMAL', 'NORMAL', 'NORMAL', 'FROST', 'SPIKE',
  'POISON', 'NORMAL', 'CHASM', 'NORMAL', 'FIRE',
];

export function galleryDeck(): Card[] {
  return [...starterDeck(), ...terrainRunes];
}
export function createGalleryCombat(seed: number, deck: readonly Card[] = galleryDeck()) {
  return createCombat(seed, { deck, tiles: galleryTiles });
}
