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
  phase?: number;
  affix?: Affix;
  strength?: number;
  ownerId?: string;
  charge?: number;
  status?: Partial<Record<Status, number>>;
  intent?: Intent;
}

export interface CombatEvent {
  kind: 'move' | 'collision' | 'damage' | 'death' | 'turn' | 'play' | 'intent' | 'block' | 'draw' | 'reaction' | 'tile' | 'status' | 'summon' | 'relic' | 'phase' | 'affix' | 'vanish' | 'free-step' | 'backstab' | 'resonance';
  unitId?: string;
  targetId?: string;
  amount?: number;
  from?: Pos;
  to?: Pos;
  detail?: string;
}

export interface BoardState {
  units: Unit[];
  relics?: readonly string[];
  tiles?: Tile[];
  bonusGold?: number;
  collisionMultiplier?: number;
  log: CombatEvent[];
}
