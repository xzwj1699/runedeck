import type { CombatInput } from '../combat/input';
import type { CombatState } from '../combat/state';

export const REPLAY_RULES='runedeck-m19.1';
export const MAX_ACTIONS=2048;
export const MAX_CODE_LENGTH=2*1024*1024;

export interface BattleReplay {
  version:1;
  rules:typeof REPLAY_RULES;
  act:number;
  initial:CombatState;
  actions:CombatInput[];
  /** One chained receipt per cursor, including the opening position. */
  checks:string[];
  final:{turn:number;outcome:CombatState['outcome'];digest:string};
}
