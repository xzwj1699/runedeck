import { PRNG } from '../prng';
import type { Text } from '../types';

export const riftKeys = ['red', 'blue', 'gold'] as const;
export type RiftKey = typeof riftKeys[number];

export type RoomType = 'battle' | 'elite' | 'event' | 'shop' | 'campfire' | 'forge' | 'treasure' | 'boss';
export interface MapNode {
  id: string;
  row: number;
  lane: number;
  type: RoomType;
  next: string[];
}

export const roomNames: Record<RoomType, Text> = {
  battle: { zh: '遭遇战', en: 'Battle' }, elite: { zh: '精英', en: 'Elite' },
  event: { zh: '奇遇', en: 'Event' }, shop: { zh: '商店', en: 'Shop' },
  campfire: { zh: '篝火', en: 'Campfire' }, forge: { zh: '熔炉', en: 'Forge' },
  treasure: { zh: '宝藏', en: 'Treasure' }, boss: { zh: '幕末首领', en: 'Act boss' },
};

export const actNames: Text[] = [
  { zh: '碎石回廊', en: 'The Shattered Gallery' },
  { zh: '元素熔炉', en: 'The Elemental Crucible' },
  { zh: '星穹圣殿', en: 'The Astral Sanctum' },
  { zh: '弈界本源', en: 'Origin of the Rift' },
];

const layout: RoomType[][] = [
  ['battle'],
  ['forge', 'event', 'shop', 'battle'],
  ['battle', 'event', 'battle', 'treasure'],
  ['elite', 'battle', 'shop', 'event'],
  ['campfire', 'battle', 'event', 'forge'],
  ['treasure', 'shop', 'battle', 'battle'],
  ['battle', 'elite', 'event', 'battle'],
  ['forge', 'battle', 'shop', 'campfire'],
  ['elite', 'event', 'battle', 'treasure'],
  ['event', 'battle', 'elite', 'shop'],
  ['campfire', 'forge', 'campfire', 'campfire'],
  ['boss'],
];

/** The center start fans into four lanes. Each lane retains its own backbone to the boss. */
export function generateMap(seed: number, act: number, towerCycle=0): MapNode[] {
  if (act === 4) return [{ id: 'a4r0l1', row: 0, lane: 1, type: 'boss', next: [] }];
  const rng = new PRNG(seed ^ Math.imul(act, 0x9e3779b1) ^ Math.imul(towerCycle,0x85ebca6b));
  const prefix=towerCycle ? 't'+towerCycle+'-' : '';
  const rows = layout.map((types, row) => rng.shuffle([...types]).map((type, i): MapNode => {
    const lane = types.length === 1 ? 1 : i;
    const patrol = act >= 2 && row === 6 && type === 'event';
    return { id: `${prefix}a${act}r${row}l${lane}`, row, lane, type: patrol ? 'elite' : type, next: [] };
  }));
  for (let row = 0; row < rows.length - 1; row++) {
    const next = rows[row + 1];
    for (const node of rows[row]) {
      if (rows[row].length === 1 || next.length === 1) {
        node.next = next.map(candidate => candidate.id);
      } else {
        const nearby = next.filter(candidate => Math.abs(candidate.lane - node.lane) === 1);
        const fork = rng.pick(nearby);
        node.next = [next[node.lane].id, fork.id];
        if (nearby.length === 2 && rng.chance(0.35)) node.next.push(nearby.find(c => c !== fork)!.id);
      }
    }
  }
  return rows.flat();
}
