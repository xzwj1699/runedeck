import type { CombatInput } from '../combat/input';
import type { CombatState } from '../combat/state';

export const LEGACY_RULES='runedeck-m19.1';
export const RESET_RULES='runedeck-m20.1';
export const CHARM_RULES='runedeck-m21.1';
export const EARLY_CUSTOM_RULES='runedeck-m22.custom';
export const REPLAY_RULES='runedeck-m29.1';
export const CUSTOM_RULES='runedeck-m29.custom';
export type ReplayRules=typeof LEGACY_RULES | typeof RESET_RULES | typeof CHARM_RULES | typeof EARLY_CUSTOM_RULES | typeof REPLAY_RULES | typeof CUSTOM_RULES;
export const MAX_ACTIONS=2048;
export const MAX_CODE_LENGTH=2*1024*1024;

export interface BattleReplay {
  version:1;
  rules:ReplayRules;
  act:number;
  initial:CombatState;
  actions:CombatInput[];
  /** One chained receipt per cursor, including the opening position. */
  checks:string[];
  final:{turn:number;outcome:CombatState['outcome'];digest:string};
}
