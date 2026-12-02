import { attackAmount, neighbors, tileAt, tileNames } from '../../elements';
import { damageScale, HEIGHT, inBounds, samePos, step, unitAt, WIDTH } from '../../grid';
import type { Affix, BoardState, Direction, Intent, Pos, Text, Unit } from '../../types';

export const cells: Pos[] = Array.from({ length: WIDTH * HEIGHT }, (_, i) => ({ x: i % WIDTH, y: Math.floor(i / WIDTH) }));
export const affixes: Record<Affix, { name: Text; description: Text }> = {
  armored: { name: { zh: '重甲', en: 'Armored' }, description: { zh: '执行意图前获得 3 格挡。', en: 'Gains 3 Block before carrying out an intent.' } },
  barbed: { name: { zh: '荆刺', en: 'Barbed' }, description: { zh: '被卡牌伤及且存活时反击，每牌一次。精英 2 点，首领 5 点，首领第二阶段 8 点。格挡可抵消。', en: 'Retaliates once per damaging card survived. Elites deal 2, bosses deal 5, or 8 in phase two. Block absorbs it.' } },
  volatile: { name: { zh: '易爆', en: 'Volatile' }, description: { zh: '死亡时对正交邻格所有单位造成 4 点伤害。', en: 'On death, deals 4 damage to all orthogonally adjacent units.' } },
};

export function barbDamage(unit: Unit): number {
  if (!unit.boss) return 2;
  return unit.phase === 2 ? 8 : 5;
}

const facing: Record<Direction, Text> = {
  left: { zh: '左', en: 'left' }, right: { zh: '右', en: 'right' },
  up: { zh: '上', en: 'up' }, down: { zh: '下', en: 'down' },
};

export function baseIntentDamage(state: BoardState, enemy: Unit, intent: Intent): number {
  return attackAmount(state, enemy, intent.amount + (enemy.strength ?? 0));
}

export function attackPower(state: BoardState, enemy: Unit, intent: Intent): number {
  return baseIntentDamage(state,enemy,intent)*damageScale(state);
}

function ray(state: BoardState, enemy: Unit, intent: Intent, pierce = false): Pos[] {
  const cells: Pos[] = [];
  let pos = enemy.pos;
  for (let i = 0; i < intent.range; i++) {
    pos = step(pos, intent.direction);
    if (!inBounds(pos)) break;
    cells.push(pos);
    const unit = unitAt(state, pos);
    if (unit && (!pierce || unit.templateId === 'rock-pillar' || unit.templateId === 'shield-pillar')) break;
  }
  return cells;
}

const companions: Partial<Record<Intent['kind'], string>> = {
  pillar: 'rock-pillar', mirror: 'sigil-mirror', summon: 'rift-minion',
};

function landing(state: BoardState, enemy: Unit, intent: Intent): Pos[] {
  const maxChildren = intent.kind === 'pillar' ? 2 : 1;
  const existing = state.units.filter(u => u.hp > 0 && u.ownerId === enemy.id &&
    u.templateId === companions[intent.kind]);
  if (existing.length >= maxChildren) return [];
  const candidates = [step(enemy.pos, intent.direction), ...neighbors(enemy.pos)];
  const pos = candidates.find(p => inBounds(p) && !unitAt(state, p) && tileAt(state, p) !== 'CHASM');
  return pos ? [pos] : [];
}

type Shape = (board: BoardState, actor: Unit, intent: Intent) => Pos[];
const shapes: Record<Intent['kind'], Shape> = {
  line: ray, push: ray, charge: ray,
  sweep: (s, u, i) => ray(s, u, i, true),
  paint: (s, u, i) => ray(s, u, i).slice(-1),
  guard: (_, u) => [u.pos],
  summon: landing, pillar: landing, mirror: landing,
  buff: s => s.units.filter(u => u.kind === 'enemy' && u.hp > 0 && u.templateId !== 'rock-pillar').map(u => u.pos),
  area: (_, u, i) => cells.filter(p => !samePos(p, u.pos) && Math.abs(p.x - u.pos.x) + Math.abs(p.y - u.pos.y) <= i.range),
  flood: (_, u, i) => cells.filter(p => (i.direction === 'left' || i.direction === 'right') ? p.y === u.pos.y : p.x === u.pos.x),
  shift: () => cells,
};

export const intentKinds = Object.keys(shapes) as Intent['kind'][];

export function intentTiles(state: BoardState, enemy: Unit): Pos[] {
  return enemy.hp > 0 && enemy.intent ? shapes[enemy.intent.kind](state, enemy, enemy.intent) : [];
}

const copy: Record<Intent['kind'], Text> = {
  line: { zh: '向{dir}至多 {range} 格，对沿途首个单位造成 {power} 伤害。', en: 'Face {dir} up to {range} tiles. Deal {power} damage to the first unit.' },
  push: { zh: '向{dir}打击首个单位，造成 {power} 伤害并击退 1 格。', en: 'Hit the first unit to the {dir} for {power} and push it 1 tile.' },
  charge: { zh: '向{dir}冲锋最多 {range} 格，撞到单位时造成 {power} 伤害。', en: 'Charge {dir} up to {range} tiles. Hit the first unit for {power}.' },
  sweep: { zh: '向{dir}横扫 {range} 格，对沿途单位造成 {power} 伤害。石柱或盾柱可掩护后方。', en: 'Sweep {range} tiles {dir} for {power} damage. A stone or shield pillar protects units behind it.' },
  area: { zh: '对距离自身 {range} 格内的其他单位造成 {power} 伤害。', en: 'Hit every other unit within {range} tiles for {power}.' },
  guard: { zh: '自身获得 {amount} 格挡。', en: 'Gain {amount} Block.' },
  buff: { zh: '全体友军获得 {amount} 力量，最多累积 6。', en: 'Grant all allies {amount} Strength, up to 6.' },
  paint: { zh: '向{dir}射出{tile}符印，涂染首个单位或射程尽头。', en: 'Project {tile} to the {dir}, painting the first unit or end of range.' },
  flood: { zh: '用{tile}覆盖瞄准的一整行或列，每个单位分别结算元素反应。', en: 'Flood the indicated row or column with {tile}. Each occupant resolves its reactions.' },
  shift: { zh: '地形整体向右轮移 1 格，在自身脚下刻下增幅阵。', en: 'Rotate all terrain one column right. Inscribe an amplifier under the caster.' },
  pillar: { zh: '在高亮空格落下一根 {amount} 生命的阻挡石柱。最多同时两根。', en: 'Drop a blocking pillar with {amount} HP on the marked tile. At most two can stand.' },
  summon: { zh: '在高亮空格呼唤 {amount} 生命的裂隙仆从，直线攻击 3 点。', en: 'Call a rift minion with {amount} HP on the marked tile. It fires a 3-damage ray.' },
  mirror: { zh: '在高亮空格生成 {amount} 生命的镜印，映射上一张牌的印记。', en: 'Create a {amount}-HP mirror on the marked tile. It copies a sigil from the last played card.' },
};

export function intentDescription(state: BoardState, enemy: Unit): Text {
  const intent = enemy.intent;
  if (!intent) return { zh: '占据此格，阻挡直线攻击。', en: 'Occupies this tile and intercepts line attacks.' };
  const render = (lang: keyof Text): string => copy[intent.kind][lang]
    .replaceAll('{dir}', facing[intent.direction][lang]).replaceAll('{range}', String(intent.range))
    .replaceAll('{power}', String(attackPower(state, enemy, intent))).replaceAll('{amount}', String(intent.amount))
    .replaceAll('{tile}', tileNames[intent.tile ?? 'FIRE'][lang]);
  if (enemy.templateId==='chain-warden' && intent.kind==='line') {
    const n=enemy.phase===2?2:1;
    return {zh:render('zh')+` 将命中的单位拉近最多 ${n} 格，止于身前。`,
      en:render('en')+` Pull the struck unit up to ${n} tiles, stopping adjacent.`};
  }
  return { zh: render('zh'), en: render('en') };
}
