export interface Text {
  zh: string;
  en: string;
}

export interface Pos {
  x: number;
  y: number;
}

export type Direction = 'left' | 'right' | 'up' | 'down';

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
  intent?: Intent;
}

export interface CombatEvent {
  kind: 'move' | 'collision' | 'damage' | 'death' | 'turn' | 'play' | 'intent' | 'block' | 'draw';
  unitId?: string;
  targetId?: string;
  amount?: number;
  from?: Pos;
  to?: Pos;
  detail?: string;
}

export interface BoardState {
  units: Unit[];
  log: CombatEvent[];
}
