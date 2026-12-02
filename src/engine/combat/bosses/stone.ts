import { damage, HEIGHT, inBounds, samePos, step, toward, unitAt, WIDTH } from '../../board';
import { addStatus, enterTerrain, neighbors, setTerrain, tileAt } from '../../terrain';
import type { BoardState, Intent, Pos, Unit } from '../../types';

const wardenId = 'monolith-warden';
const pillarId = 'rock-pillar';
const heavyIntents = new Set<Intent['kind']>(['line', 'area', 'sweep', 'charge']);
const isWarden = (unit: Unit) => unit.templateId === wardenId && unit.kind === 'enemy';

export function stoneDirectMultiplier(board: BoardState, unit: Unit): number {
  return isWarden(unit) && (unit.stoneOpenUntil ?? -1) < (board.turn ?? 0) ? 0.6 : 1;
}

export function spawnStonePillar(board: BoardState, boss: Unit, pos: Pos, hp = 10): void {
  if (!isWarden(boss) || !boss.hp || !inBounds(pos) || unitAt(board, pos) || tileAt(board, pos) === 'CHASM') return;
  const living = board.units.filter(u => u.ownerId === boss.id && u.templateId === pillarId && u.hp > 0);
  if (living.length >= 2) return;
  const pillar: Unit = {
    id: boss.id + '-' + board.units.length, templateId: pillarId, ownerId: boss.id, kind: 'enemy',
    name: { zh: '共振石柱', en: 'Resonant Pillar' }, hp, maxHp: hp, block: 0, pos: { ...pos },
  };
  board.units.push(pillar);
  board.log.push({ kind: 'summon', unitId: pillar.id, targetId: boss.id, detail: pillarId, to: { ...pos } });
}

/** Put the first pillar on the approach to the Warden so the player can shove it into its owner. */
export function stoneStart(board: BoardState, boss: Unit): void {
  if (!isWarden(boss) || board.units.some(u => u.hp > 0 && u.ownerId === boss.id && u.templateId === pillarId)) return;
  const hero = board.units.find(u => u.kind === 'hero');
  if (!hero) return;
  const approach = step(boss.pos, toward(boss.pos, hero.pos));
  const pos = [approach, ...neighbors(boss.pos)].find(p => inBounds(p) && !unitAt(board, p) && tileAt(board, p) !== 'CHASM');
  if (pos) spawnStonePillar(board, boss, pos);
}

export function stoneCollision(board: BoardState, moving: Unit, obstacle: Unit): void {
  if (!board.playerAction) return;
  const boss = isWarden(moving) ? moving : obstacle;
  const pillar = boss === moving ? obstacle : moving;
  if (!isWarden(boss) || !boss.hp || pillar.templateId !== pillarId || pillar.ownerId !== boss.id) return;
  const turn = board.turn ?? 0;
  boss.stoneOpenUntil = turn + 1;
  addStatus(boss, 'vulnerable', 2);
  board.log.push({ kind: 'boss', detail: 'shell-break', unitId: boss.id, targetId: pillar.id, amount: 14, to: { ...boss.pos } });
  damage(board, boss, 14, true, 'mechanic');
  if (boss.hp > 0 && boss.intent && heavyIntents.has(boss.intent.kind) && boss.interruptedTurn !== turn) {
    boss.interruptedTurn = turn;
    delete boss.intent;
    board.log.push({ kind: 'boss', detail: 'intent-interrupted', unitId: boss.id, to: { ...boss.pos } });
  }
}

interface Fracture { pos: Pos; tile: 'SPIKE' | 'CHASM' }

function perimeter(): Pos[] {
  const cells: Pos[] = [];
  for (let x = 0; x < WIDTH; x++) cells.push({ x, y: 0 });
  for (let y = 1; y < HEIGHT; y++) cells.push({ x: WIDTH - 1, y });
  for (let x = WIDTH - 2; x >= 0; x--) cells.push({ x, y: HEIGHT - 1 });
  for (let y = HEIGHT - 2; y > 0; y--) cells.push({ x: 0, y });
  return cells;
}

/** Mark opposite edges, rotating clockwise with the turn. A pre-existing hazard moves the mark one cell along. */
export function stoneQuakeTargets(board: BoardState, boss: Unit): Fracture[] {
  if (!isWarden(boss) || boss.hp <= 0 || boss.phase !== 2 || boss.intent?.kind !== 'area' ||
    (boss.interruptedTurn !== undefined && boss.interruptedTurn === board.turn)) return [];
  const edge = perimeter();
  const start = ((board.turn ?? 0) * 5) % edge.length;
  const targets: Fracture[] = [];
  for (const [i, tile] of (['SPIKE', 'CHASM'] as const).entries()) {
    const offset = start + i * Math.floor(edge.length / 2);
    const p = edge.map((_, j) => edge[(offset + j) % edge.length]).find(candidate =>
      tileAt(board, candidate) !== tile && !targets.some(mark => samePos(candidate, mark.pos)));
    if (p) targets.push({ pos: p, tile });
  }
  return targets;
}

export function stoneQuake(board: BoardState, boss: Unit): void {
  const targets = stoneQuakeTargets(board, boss).map(mark => ({ ...mark, occupant: unitAt(board, mark.pos) }));
  if (!targets.length) return;
  for (const { pos, tile } of targets) {
    setTerrain(board, pos, tile);
    board.log.push({ kind: 'boss', detail: tile === 'SPIKE' ? 'quake-spike' : 'quake-chasm', unitId: boss.id, to: { ...pos } });
  }
  // Set both hazards first: a unit bouncing out of the chasm must see the final landing surface.
  for (const { pos, occupant } of targets) {
    if (occupant && samePos(occupant.pos, pos)) enterTerrain(board, occupant, pos);
  }
  // Phase two has no pillar intent: the quake can destroy every old pillar in a single attack.
  stoneStart(board, boss);
}
