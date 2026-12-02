import { stoneQuake } from '../bosses/stone';
import type { SigilId } from '../../cards/types';
import { paintTile, setTerrain, tileAt } from '../../elements';
import { damage, moveUnit, pull, push, samePos, toward, unitAt, WIDTH } from '../../grid';
import type { Intent, Pos, Tile, Unit } from '../../types';
import type { CombatState } from '../state';
import { baseIntentDamage, barbDamage, cells, intentTiles } from './intentGeometry';
import { spawnStonePillar } from '../bosses/stone';

export { affixes, intentDescription, intentTiles } from './intentGeometry';

type Execute = (state: CombatState, enemy: Unit, intent: Intent, tiles: Pos[]) => void;

function strike(state: CombatState, enemy: Unit, intent: Intent, target: Unit): void {
  const lost = damage(state, target, baseIntentDamage(state, enemy, intent));
  if (target.kind === 'construct' && target.templateId === 'shield-pillar') {
    damage(state, enemy, 2 + 2 * (target.charge ?? 0), false, 'physical', true);
  }
  if (lost && target.kind === 'hero' && target.hp > 0 && state.counter) damage(state, enemy, state.counter, false, 'physical', true);
}

const lineAttack: Execute = (state, enemy, intent, tiles) => {
  for (const pos of tiles) {
    const target = unitAt(state, pos);
    if (target) {
      strike(state, enemy, intent, target);
      if (enemy.hp>0 && target.hp>0 && enemy.templateId==='chain-warden' && intent.kind==='line') {
        const distance=Math.abs(target.pos.x-enemy.pos.x)+Math.abs(target.pos.y-enemy.pos.y);
        const length=Math.min(distance-1,enemy.phase===2?2:1);
        if (length>0) {
          state.log.push({kind:'boss',detail:'chain-hook',unitId:enemy.id,targetId:target.id,to:{...target.pos}});
          pull(state,target,enemy.pos,length);
        }
      }
      if (intent.kind === 'push' && enemy.hp > 0) push(state, target, intent.direction, 1);
      return;
    }
    if (intent.kind === 'charge') {
      moveUnit(state, enemy, pos);
      if (!enemy.hp || !samePos(enemy.pos, pos)) return;
    }
  }
};

const mirroredTiles: Partial<Record<SigilId, Tile>> = { IGNITE: 'FIRE', VOLT: 'SHOCK', CHILL: 'FROST' };

function spawn(state: CombatState, owner: Unit, intent: Intent, tiles: Pos[]): void {
  const pos = tiles[0];
  if (!pos) return;
  if (intent.kind === 'pillar' && owner.templateId === 'monolith-warden') {
    spawnStonePillar(state, owner, pos, Math.max(1, intent.amount));
    return;
  }
  const slab = intent.kind === 'pillar';
  const mirror = intent.kind === 'mirror';
  const templateId = slab ? 'rock-pillar' : mirror ? 'sigil-mirror' : 'rift-minion';
  const name = slab ? { zh: '落岩石柱', en: 'Rock Pillar' } :
    mirror ? { zh: '镜印卫星', en: 'Mirror Sigil' } : { zh: '裂隙仆从', en: 'Rift Minion' };
  const minion: Unit = {
    id: owner.id + '-' + state.units.length, ownerId: owner.id, templateId, kind: 'enemy', name,
    pos: { ...pos }, hp: Math.max(1, intent.amount), maxHp: Math.max(1, intent.amount), block: 0,
  };
  if (!slab) {
    const tile = mirror && state.lastSigil ? mirroredTiles[state.lastSigil] : undefined;
    minion.intent = {
      direction: intent.direction, range: 5, amount: mirror ? (state.lastSigil === 'ECHO' ? 6 : 4) : 3,
      kind: tile ? 'paint' : mirror && state.lastSigil === 'FORCE' ? 'push' : 'line',
      name: mirror ? { zh: '镜面映射', en: 'Mirrored Sigil' } : { zh: '裂隙射线', en: 'Rift Ray' },
      ...(tile && { tile }),
    };
  }
  state.units.push(minion);
  state.log.push({ kind: 'summon', unitId: minion.id, targetId: owner.id, detail: templateId, to: { ...pos } });
}

const areaAttack: Execute = (state, enemy, intent, tiles) => {
  for (const pos of tiles) {
    const unit = unitAt(state, pos);
    if (enemy.hp > 0 && unit) strike(state, enemy, intent, unit);
  }
};

const actions: Record<Intent['kind'], Execute> = {
  line: lineAttack, push: lineAttack, charge: lineAttack, sweep: areaAttack, area: areaAttack,
  summon: spawn, mirror: spawn, pillar: spawn,
  guard(state, enemy, intent) {
    enemy.block += intent.amount;
    state.log.push({ kind: 'block', unitId: enemy.id, amount: intent.amount });
  },
  buff(state, _, intent, tiles) {
    for (const pos of tiles) {
      const ally = unitAt(state, pos);
      if (ally) ally.strength = Math.min(6, (ally.strength ?? 0) + intent.amount);
    }
  },
  paint(state, _, intent, tiles) {
    if (tiles[0]) paintTile(state, tiles[0], intent.tile ?? 'FIRE');
  },
  flood(state, enemy, intent, tiles) {
    for (const pos of tiles) {
      if (samePos(enemy.pos, pos)) setTerrain(state, pos, intent.tile ?? 'FIRE');
      else paintTile(state, pos, intent.tile ?? 'FIRE');
    }
  },
  shift(state, enemy) {
    const before = cells.map(pos => tileAt(state, pos));
    for (const pos of cells) {
      setTerrain(state, pos, before[pos.y * WIDTH + (pos.x + WIDTH - 1) % WIDTH]);
    }
    setTerrain(state, enemy.pos, 'RUNE_AMP');
  },
};

export function executeIntent(state: CombatState, enemy: Unit): void {
  const intent = enemy.intent;
  if (!intent || !enemy.hp || enemy.interruptedTurn === state.turn) return;
  state.log.push({ kind: 'intent', unitId: enemy.id, detail: intent.kind, amount: intent.amount });
  if (enemy.affix === 'armored') {
    enemy.block += 3;
    state.log.push({ kind: 'block', unitId: enemy.id, amount: 3 });
  }
  actions[intent.kind](state, enemy, intent, intentTiles(state, enemy));
  if (enemy.templateId === 'monolith-warden' && enemy.phase === 2 && intent.kind === 'area') stoneQuake(state,enemy);
}

export function resolveAffixes(state: CombatState, start: number, cardPlay = false): void {
  if (!state.units.some(unit => unit.affix)) return;
  const hero = state.units.find(unit => unit.kind === 'hero')!;
  const retaliated = new Set<string>();
  for (let i = start; i < state.log.length; i++) {
    const event = state.log[i];
    if (event.kind !== 'death' && !(cardPlay && event.kind === 'damage' && event.amount)) continue;
    const actor = state.units.find(unit => unit.id === event.unitId);
    if (event.kind === 'death' && actor?.affix === 'volatile') {
      state.log.push({ kind: 'affix', detail: 'volatile', unitId: actor.id });
      for (const unit of state.units) {
        if (Math.abs(unit.pos.x - actor.pos.x) + Math.abs(unit.pos.y - actor.pos.y) === 1) damage(state, unit, 4);
      }
    }
    if (cardPlay && event.kind === 'damage' && actor?.affix === 'barbed' && actor.hp > 0 && !retaliated.has(actor.id)) {
      retaliated.add(actor.id);
      const amount = barbDamage(actor);
      state.log.push({ kind: 'affix', detail: 'barbed', unitId: actor.id, amount });
      damage(state, hero, amount);
    }
  }
}

export function prepareMinion(unit: Unit, hero: Unit): boolean {
  if (unit.templateId === 'rift-minion' || unit.templateId === 'sigil-mirror') {
    if (unit.intent) unit.intent = { ...unit.intent, direction: toward(unit.pos, hero.pos) };
    return true;
  }
  return unit.templateId === 'rock-pillar';
}
