import { toward } from '../grid';
import type { Intent, Pos, Text, Unit } from '../types';

interface StarterEnemy {
  id: string;
  name: Text;
  hp: number;
  pos: Pos;
  pattern: Omit<Intent, 'direction'>[];
}

const line = (zh: string, en: string, amount: number, range: number): Omit<Intent, 'direction'> =>
  ({ kind: 'line', name: { zh, en }, amount, range });

export const starterEnemies: StarterEnemy[] = [
  { id: 'raider', name: { zh: '地精劫掠者', en: 'Goblin Raider' }, hp: 16, pos: { x: 3, y: 1 },
    pattern: [line('突刺', 'Lunge', 5, 2), line('投矛', 'Javelin', 6, 4)] },
  { id: 'brute', name: { zh: '盾甲蛮兵', en: 'Shield Brute' }, hp: 21, pos: { x: 3, y: 0 },
    pattern: [{ kind: 'guard', name: { zh: '架盾', en: 'Brace' }, amount: 5, range: 0 }, line('盾击', 'Shield bash', 7, 2)] },
  { id: 'archer', name: { zh: '列阵弓手', en: 'Row Archer' }, hp: 14, pos: { x: 4, y: 2 },
    pattern: [line('穿廊箭', 'Corridor shot', 6, 5), line('速射', 'Snap shot', 4, 5)] },
];

export function makeStarterEnemies(): Unit[] {
  return starterEnemies.map(enemy => ({
    id: enemy.id, templateId: enemy.id, name: enemy.name, kind: 'enemy', pos: { ...enemy.pos },
    hp: enemy.hp, maxHp: enemy.hp, block: 0,
  }));
}

export function prepareIntent(unit: Unit, hero: Unit, turn: number): void {
  const pattern = starterEnemies.find(enemy => enemy.id === unit.templateId)?.pattern;
  if (!pattern) return;
  unit.intent = { ...pattern[(turn - 1) % pattern.length], direction: toward(unit.pos, hero.pos) };
}
