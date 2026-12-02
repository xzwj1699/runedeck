import { expect, it } from 'vitest';
import { generateMap } from './mapGen';

it('connects every node in both directions for 50 seeds in each of three acts', () => {
  const layouts = new Set<string>();
  for (let seed = 1; seed <= 50; seed++) for (let act = 1; act <= 3; act++) {
    const map = generateMap(seed, act);
    expect(generateMap(seed, act)).toEqual(map);
    const byId = new Map(map.map(node => [node.id, node]));
    const reachable = new Set([map[0].id]);
    const finish = map[map.length - 1];
    const canFinish = new Set([finish.id]);
    for (const node of map) {
      expect(reachable.has(node.id)).toBe(true);
      for (const id of node.next) {
        expect(byId.get(id)?.row).toBe(node.row + 1);
        reachable.add(id);
      }
    }
    for (const node of [...map].reverse()) {
      if (node.next.some(id => canFinish.has(id))) canFinish.add(node.id);
    }
    expect(canFinish.size).toBe(map.length);
    expect(finish.type).toBe('boss');
    expect(finish.row).toBe(11);
    if (act >= 2) expect(new Set(map.filter(n=>n.row===6).map(n=>n.type))).toEqual(new Set(['battle','elite']));
    expect(new Set(map.map(n => n.type)).size).toBe(8);
    expect(map.filter(n => n.type === 'campfire').every(n => n.row >= 4)).toBe(true);
    expect(map.filter(n => n.type === 'elite').every(n => n.row >= 3 && n.row <= 9)).toBe(true);
    layouts.add(map.map(n => n.type + n.next.join('')).join('|'));
  }
  expect(layouts.size).toBe(150);
});
