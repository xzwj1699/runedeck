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
export type Status = 'burn' | 'chill' | 'poison' | 'vulnerable';
export type Reaction = 'MELT' | 'SUPERCONDUCT' | 'DETONATE' | 'OVERLOAD' | 'SHATTER';

export interface Intent {
  kind: 'line' | 'guard';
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
  status?: Partial<Record<Status, number>>;
  intent?: Intent;
}

export interface CombatEvent {
  kind: 'move' | 'collision' | 'damage' | 'death' | 'turn' | 'play' | 'intent' | 'block' | 'draw' | 'reaction' | 'tile' | 'status' | 'summon' | 'relic';
  unitId?: string;
  targetId?: string;
  amount?: number;
  from?: Pos;
  to?: Pos;
  detail?: string;
}

export interface BoardState {
  units: Unit[];
  tiles?: Tile[];
  bonusGold?: number;
  log: CombatEvent[];
}
