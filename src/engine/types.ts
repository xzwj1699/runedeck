import type { CustomRuleId } from './run/customRules';

export interface Text {
  zh: string;
  en: string;
}

export interface Pos {
  x: number;
  y: number;
}

export type Direction = 'left' | 'right' | 'up' | 'down';

export type Tile = 'NORMAL' | 'FIRE' | 'FROST' | 'SHOCK' | 'POISON' | 'SPIKE' | 'RUNE_AMP' | 'CHASM';
export type ConstructKind = 'turret' | 'frost-beacon' | 'shock-coil' | 'explosive-core' | 'shield-pillar';
export type Status = 'burn' | 'chill' | 'poison' | 'vulnerable';
export type Reaction = 'MELT' | 'SUPERCONDUCT' | 'DETONATE' | 'OVERLOAD' | 'SHATTER';

export type DamageType = 'physical' | 'direct' | 'fire' | 'frost' | 'melt' | 'mechanic';

export type Affix = 'armored' | 'barbed' | 'volatile';

export interface Intent {
  kind: 'line' | 'guard' | 'push' | 'charge' | 'paint' | 'buff' | 'summon' |
    'sweep' | 'flood' | 'shift' | 'mirror' | 'pillar' | 'area';
  tile?: Tile;
  direction: Direction;
  amount: number;
  range: number;
  name: Text;
}

export interface Unit {
  id: string;
  templateId: string;
  kind: 'hero' | 'enemy' | 'construct';
  name: Text;
  pos: Pos;
  hp: number;
  maxHp: number;
  block: number;
  boss?: boolean;
  stoneOpenUntil?: number;
  lockedRow?: number;
  circuitNode?: Pos;
  interruptedTurn?: number;
  timeRift?: Pos;
  chronoBrokenTurn?: number;
  riftAnchor?: Pos;
  riftBudgetTurn?: number;
  riftWounds?: number;
  riftClaimTurn?: number;
  polarity?: 'FIRE' | 'FROST';
  seals?: Pos[];
  phase?: number;
  affix?: Affix;
  strength?: number;
  ownerId?: string;
  charge?: number;
  status?: Partial<Record<Status, number>>;
  intent?: Intent;
}

export interface CombatEvent {
  kind: 'move' | 'collision' | 'damage' | 'death' | 'turn' | 'play' | 'intent' | 'block' | 'draw' | 'reaction' | 'tile' | 'status' | 'summon' | 'relic' | 'phase' | 'affix' | 'vanish' | 'free-step' | 'backstab' | 'resonance' | 'boss' | 'afterimage' | 'charm' | 'discard-charm';
  unitId?: string;
  targetId?: string;
  amount?: number;
  from?: Pos;
  to?: Pos;
  detail?: string;
  reason?: 'no-target' | 'range' | 'blocked';
  backstab?: boolean;
}

export interface BoardState {
  custom?: CustomRuleId[];
  turn?: number;
  playerAction?: boolean;
  afterimages?: Pos[];
  hourglassTurn?: number;
  starPowerTurn?: number;
  starRewardPending?: boolean;
  units: Unit[];
  relics?: readonly string[];
  tiles?: Tile[];
  bonusGold?: number;
  collisionMultiplier?: number;
  log: CombatEvent[];
}
