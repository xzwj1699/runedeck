import { awardsKill, damage, HEIGHT, inBounds, samePos, step, unitAt, WIDTH } from './board';
import type { BoardState, Direction, Pos, Status, Text, Tile, Unit } from './types';

export const tileNames: Record<Tile, Text> = {
  NORMAL: { zh: '石板', en: 'Stone' }, FIRE: { zh: '烈焰', en: 'Fire' },
  FROST: { zh: '冰霜', en: 'Frost' }, SHOCK: { zh: '导电', en: 'Conduit' },
  POISON: { zh: '毒沼', en: 'Venom' }, SPIKE: { zh: '尖刺', en: 'Spikes' },
  RUNE_AMP: { zh: '增幅符阵', en: 'Amplifier' }, CHASM: { zh: '深渊', en: 'Chasm' },
};

export function neighbors(pos: Pos): Pos[] {
  const directions: Direction[] = ['left', 'up', 'right', 'down'];
  return directions.map(direction => step(pos, direction)).filter(inBounds);
}

export function tileAt(state: BoardState, pos: Pos): Tile {
  return inBounds(pos) ? state.tiles?.[pos.y * WIDTH + pos.x] ?? 'NORMAL' : 'NORMAL';
}

export function setTerrain(state: BoardState, pos: Pos, tile: Tile): void {
  if (!inBounds(pos) || tileAt(state, pos) === tile) return;
  state.tiles ??= Array<Tile>(WIDTH * HEIGHT).fill('NORMAL');
  state.tiles[pos.y * WIDTH + pos.x] = tile;
  state.log.push({ kind: 'tile', detail: tile, to: { ...pos } });
}

export function addStatus(unit: Unit, key: Status, amount: number): void {
  if (!Number.isFinite(amount) || unit.hp <= 0) return;
  const stacks = Math.max(0, (unit.status?.[key] ?? 0) + Math.trunc(amount));
  if (stacks === 0) {
    if (unit.status) delete unit.status[key];
  } else {
    unit.status ??= {};
    unit.status[key] = stacks;
  }
}

export function attackAmount(state: BoardState, attacker: Unit, base: number): number {
  const amplified = base + (tileAt(state, attacker.pos) === 'RUNE_AMP' ? 3 : 0);
  return Math.floor(amplified * ((attacker.status?.chill ?? 0) > 0 ? 0.75 : 1));
}

export function blockAmount(state: BoardState, unit: Unit, base: number): number {
  return base + (tileAt(state, unit.pos) === 'RUNE_AMP' ? 3 : 0);
}

export function moveSurcharge(unit: Unit): number {
  return (unit.status?.chill ?? 0) > 0 ? 1 : 0;
}

export function impactDamage(state: BoardState, unit: Unit, base: number, obstacle?: Unit): number {
  const amount = base * (state.collisionMultiplier ?? 1);
  const icy = (u: Unit) => tileAt(state, u.pos) === 'FROST' || (u.status?.chill ?? 0) > 0;
  if (!icy(unit) && !(obstacle && icy(obstacle))) return amount;
  state.log.push({ kind: 'reaction', detail: 'SHATTER', unitId: unit.id, to: { ...(obstacle ?? unit).pos } });
  return amount * 2;
}

function burn(state: BoardState, unit: Unit): void {
  damage(state, unit, 4, false, 'fire');
  addStatus(unit, 'burn', 1);
}

function fall(state: BoardState, unit: Unit, from: Pos): void {
  if (unit.kind !== 'hero' && !unit.boss) {
    damage(state, unit, unit.hp, true);
    if (awardsKill(unit)) state.bonusGold = (state.bonusGold ?? 0) + 5;
    return;
  }

  damage(state, unit, 20, true);
  if (unit.hp <= 0) return;
  const origin = unit.pos;
  // Prefer an adjacent ledge. Teleports and swaps can leave the entry tile far away or occupied.
  const options = [...neighbors(origin), from];
  const solid = (p: Pos) => inBounds(p) && !unitAt(state, p) && tileAt(state, p) !== 'CHASM';
  const landing = options.find(p => samePos(p, from) && solid(p) &&
    Math.abs(origin.x - p.x) + Math.abs(origin.y - p.y) === 1) ?? options.find(solid);
  if (!landing) {
    setTerrain(state, origin, 'NORMAL');
    return;
  }
  unit.pos = { ...landing };
  state.log.push({ kind: 'move', detail: 'bounce', from: { ...origin }, to: { ...landing }, unitId: unit.id });
  enterTerrain(state, unit, origin);
}

type Entry = (state: BoardState, unit: Unit, from: Pos) => void;
const entries: Partial<Record<Tile, Entry>> = {
  FIRE: burn, CHASM: fall, FROST: (_, unit) => addStatus(unit, 'chill', 1),
  POISON: (_, unit) => addStatus(unit, 'poison', 1),
  SPIKE: (state, unit) => { damage(state, unit, 5, true); },
};

export function enterTerrain(state: BoardState, unit: Unit, from: Pos): void {
  if (unit.hp > 0) entries[tileAt(state, unit.pos)]?.(state, unit, from);
}

export function turnStartTerrain(state: BoardState, unit: Unit): void {
  for (const key of ['poison', 'burn'] as const) {
    const stacks = unit.status?.[key] ?? 0;
    if (unit.hp > 0 && stacks) {
      damage(state, unit, stacks, true, key === 'burn' ? 'fire' : 'physical');
      addStatus(unit, key, -1);
    }
  }
}

export function turnEndTerrain(state: BoardState, unit: Unit): void {
  if (unit.hp <= 0) return;
  addStatus(unit, 'chill', -1);
  addStatus(unit, 'vulnerable', -1);
  const tile = tileAt(state, unit.pos);
  if (tile === 'FIRE') burn(state, unit);
  if (tile === 'POISON') addStatus(unit, 'poison', 1);
}
