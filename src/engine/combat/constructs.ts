import { damage, inBounds, unitAt } from '../board';
import { conductiveShock, enterTerrain, paintTile, tileAt, turnEndTerrain } from '../elements';
import type { BoardState, ConstructKind, Pos, Text, Unit } from '../types';

export type { ConstructKind } from '../types';
export interface ConstructDef { name: Text; description: Text; hp: number }
const tool = (zh: string, en: string, hz: string, rules: string, hp: number): ConstructDef =>
  ({ name: { zh, en }, description: { zh: hz, en: rules }, hp });

export const constructCatalog: Record<ConstructKind, ConstructDef> = {
  turret: tool('符文炮台', 'Rune Turret', '回合末对同行最近敌人造成 4 伤害，每层过载 +2。', 'At turn end, deal 4 to the nearest enemy in the row, +2 per charge.', 12),
  'frost-beacon': tool('寒霜信标', 'Frost Beacon', '回合末对正交邻敌造成 1 伤害并涂霜，每层过载 +2 伤害。', 'At turn end, deal 1 to adjacent enemies and paint Frost beneath them, +2 damage per charge.', 10),
  'shock-coil': tool('导电线圈', 'Conductive Coil', '回合末对正交邻敌造成 3 伤害。脚下导电时额外对连通区全体放电。每层过载 +2。', 'At turn end, shock adjacent enemies for 3. On a conduit, also shock every occupant in the network. +2 per charge.', 11),
  'explosive-core': tool('爆裂核心', 'Blast Core', '与敌人相撞时引爆，对正交邻敌造成 8 伤害。手动引爆额外 +6。每层过载 +2。', 'On collision with an enemy, explode for 8 to adjacent enemies. Manual detonation gains +6. +2 per charge.', 8),
  'shield-pillar': tool('反射护盾柱', 'Mirror Shield Pillar', '拦截直线和横扫。受到敌人攻击时反射 2 伤害，每层过载 +2。', 'Intercept rays and sweeps. Reflect 2 when struck by an enemy, +2 per charge.', 16),
};
export const constructKinds = Object.keys(constructCatalog) as ConstructKind[];

export function constructKind(unit: Unit): ConstructKind | undefined {
  if (unit.kind !== 'construct') return;
  if (unit.templateId === 'glimmer-turret') return 'turret';
  return constructKinds.find(kind => kind === unit.templateId);
}

export function summonConstruct(state: BoardState, pos: Pos, kind: ConstructKind, extraHp = 0, starter = false): Unit | undefined {
  if (!inBounds(pos) || unitAt(state, pos)) return;
  const def = constructCatalog[kind];
  const templateId = starter ? 'glimmer-turret' : kind;
  const unit: Unit = {
    kind: 'construct', templateId, id: templateId + '-' + state.units.length, pos: { ...pos },
    name: starter ? { zh: '微光炮台', en: 'Glimmer Turret' } : def.name,
    hp: def.hp + extraHp, maxHp: def.hp + extraHp, block: 0, charge: 0,
  };
  state.units.push(unit);
  state.log.push({ kind: 'summon', unitId: unit.id, detail: templateId, to: { ...pos } });
  enterTerrain(state, unit, pos);
  return unit;
}

function adjacentEnemies(state: BoardState, unit: Unit): Unit[] {
  return state.units.filter(v => v.kind === 'enemy' && v.hp > 0 &&
    Math.abs(v.pos.x - unit.pos.x) + Math.abs(v.pos.y - unit.pos.y) === 1);
}

type Pulse = (state: BoardState, unit: Unit, power: (base: number) => number) => void;
const pulses: Partial<Record<ConstructKind, Pulse>> = {
  turret(state, unit, power) {
    let nearest: Unit | undefined;
    for (const v of state.units) {
      if (v.hp <= 0 || v.kind !== 'enemy' || v.pos.y !== unit.pos.y) continue;
      if (!nearest || Math.abs(v.pos.x - unit.pos.x) < Math.abs(nearest.pos.x - unit.pos.x)) nearest = v;
    }
    if (nearest) damage(state, nearest, power(4));
  },
  'frost-beacon'(state, unit, power) {
    for (const v of adjacentEnemies(state, unit)) {
      if (v.hp <= 0) continue;
      damage(state, v, power(1), false, 'frost');
      paintTile(state, v.pos, 'FROST');
    }
  },
  'shock-coil'(state, unit, power) {
    for (const enemy of adjacentEnemies(state, unit)) damage(state, enemy, power(3));
    if (tileAt(state, unit.pos) === 'SHOCK') conductiveShock(state, unit.pos, power(3));
  },
};

export function pulseConstructs(state: BoardState, extraActionMultiplier?: number): void {
  for (const unit of state.units) {
    if (unit.kind !== 'construct' || unit.hp <= 0) continue;
    const kind = constructKind(unit);
    if (kind) pulses[kind]?.(state, unit, base => Math.floor((base + 2 * (unit.charge ?? 0)) * (extraActionMultiplier ?? 1)));
    if (extraActionMultiplier === undefined) turnEndTerrain(state, unit);
  }
}
