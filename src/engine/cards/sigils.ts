import { addStatus, paintTile } from '../elements';
import { damage, isRewardedDeath, push, samePos, toward, unitAt } from '../grid';
import type { DamageType, Pos, Text, Unit } from '../types';
import { drawCards, type CombatState } from '../combat/state';
import type { Card, SigilId } from './types';

export interface Sigil {
  name: Text;
  description: Text;
}

function sigil(zh: string, en: string, rulesZh: string, rulesEn: string): Sigil {
  return { name: { zh, en }, description: { zh: rulesZh, en: rulesEn } };
}

export const sigils: Record<SigilId, Sigil> = {
  ECHO: sigil('回响', 'Echo', '每回合第一张回响牌重复结算，第二次攻击与格挡取 60%。', 'The first Echo each turn repeats its effects at 60% attack and Block.'),
  SWIFT: sigil('迅捷', 'Swift', '打出后抽 1 张牌。', 'Draw 1 after play.'),
  REFUND: sigil('返能', 'Refund', '本牌触发碰撞或元素反应，返还 1 能量。', 'Regain 1 Energy if this card triggers a collision or reaction.'),
  RETAIN: sigil('保留', 'Retain', '回合结束时留在手中。', 'Keep this card in hand at turn end.'),
  PIERCE: sigil('穿甲', 'Pierce', '本牌攻击无视格挡。', 'This card’s attacks bypass Block.'),
  SPLASH: sigil('溅射', 'Splash', '攻击对相邻敌人造成半数伤害。', 'Attacks deal 50% damage to orthogonally adjacent enemies.'),
  IGNITE: sigil('炽焰', 'Ignite', '点燃目标格，对格内单位施加 2 层灼烧。', 'Ignite the target tile and apply 2 Burn.'),
  CHILL: sigil('霜寒', 'Chill', '冻结目标格，对格内单位施加 1 层冰缓。', 'Freeze the target tile and apply 1 Chill.'),
  VOLT: sigil('感电', 'Volt', '令目标格导电，向连通的导电格传导 3 点电击。', 'Electrify the tile and conduct a 3-damage shock through its network.'),
  FORCE: sigil('重推', 'Force', '击退距离 +1；无击退时向外推 1 格。', 'Add 1 push tile, or push 1 away if this card has no push.'),
  LEECH: sigil('汲血', 'Leech', '本牌击杀非召唤敌人时恢复 3 生命，每次出牌限一次。', 'Heal 3 HP if this play kills an original encounter enemy.'),
  INNATE: sigil('固有', 'Innate', '优先进入开场手牌，遵守当前手牌上限。', 'Draw into the opening hand first, up to the current hand limit.'),
};

export const sigilIds = Object.keys(sigils) as SigilId[];

export interface SigilContext {
  state: CombatState;
  card: Card;
  hero: Unit;
  target?: Unit;
  pos: Pos;
  damageType?: DamageType;
  sigilPush?: (target: Unit) => void;
}

export function dealCardAttack(context: SigilContext, target: Unit, amount: number, pierce = false): void {
  const { state, card } = context;
  const piercing = pierce || card.sigils.includes('PIERCE');
  const hit = (victim: Unit, power: number) => {
    const exposed = piercing && (victim.status?.vulnerable ?? 0) > 0;
    damage(state, victim, Math.floor(power * (exposed ? 1.5 : 1)), piercing, context.damageType ?? 'direct');
  };
  hit(target, amount);
  if (card.sigils.includes('SPLASH')) {
    for (const unit of state.units) {
      if (unit.kind === 'enemy' && unit.hp > 0 &&
        Math.abs(unit.pos.x - target.pos.x) + Math.abs(unit.pos.y - target.pos.y) === 1) {
        hit(unit, Math.floor(amount / 2));
      }
    }
  }
}

type SigilHook = (context: SigilContext, logStart: number) => void;

const onResolve: Partial<Record<SigilId, SigilHook>> = {
  IGNITE({ state, pos }) {
    paintTile(state, pos, 'FIRE');
    const target = unitAt(state, pos);
    if (target) addStatus(target, 'burn', 1);
  },
  CHILL: ({ state, pos }) => paintTile(state, pos, 'FROST'),
  VOLT: ({ state, pos }) => paintTile(state, pos, 'SHOCK', 3),
  FORCE({ state, hero, target, card, sigilPush }) {
    if (target && !samePos(hero.pos, target.pos) && !card.effects.some(effect => effect.kind === 'PUSH')) {
      if (sigilPush) sigilPush(target);
      else push(state, target, toward(hero.pos, target.pos), 1);
    }
  },
};

const afterPlay: Partial<Record<SigilId, SigilHook>> = {
  SWIFT: ({ state }) => { drawCards(state, 1); },
  REFUND({ state }, start) {
    if (state.log.slice(start).some(event => event.kind === 'collision' || event.kind === 'reaction')) state.energy++;
  },
  LEECH({ state, hero }, start) {
    if (hero.hp > 0 && state.log.slice(start).some(event => event.detail!=='afterimage' && isRewardedDeath(state, event))) {
      hero.hp = Math.min(hero.maxHp, hero.hp + 3);
    }
  },
};

export function runSigils(context: SigilContext, phase: 'resolve' | 'afterPlay', start: number): void {
  const hooks = phase === 'resolve' ? onResolve : afterPlay;
  for (const id of context.card.sigils) hooks[id]?.(context, start);
}
