import { terrainRunes } from '../cards/terrainRunes';
import { starterDeck } from '../cards/vanguard';
import type { Tile } from '../types';
import { createCombat } from './state';

export const galleryTiles: Tile[] = [
  'NORMAL', 'RUNE_AMP', 'SHOCK', 'SHOCK', 'NORMAL',
  'NORMAL', 'NORMAL', 'NORMAL', 'FROST', 'SPIKE',
  'POISON', 'NORMAL', 'CHASM', 'NORMAL', 'FIRE',
];

export function createGalleryCombat(seed: number) {
  return createCombat(seed, { deck: [...starterDeck(), ...terrainRunes], tiles: galleryTiles });
}
