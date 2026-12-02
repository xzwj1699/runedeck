import { clonePosition, type CombatPosition, type CombatState } from './state';

/** The shared log is append-only during a turn. Its prefix belongs to the opening. */
export interface TurnStart {
  readonly position: CombatPosition;
  readonly logLength: number;
}

export function snapshotPosition(state:CombatState):CombatPosition {
  const {log:_log,turnStart:_start,turnResetUsed:_used,approachUndo:_step,...position}=state;
  return clonePosition(position);
}

/** Called after all automatic start effects, or after an authored puzzle is installed. */
export function captureTurnStart(state: CombatState): void {
  if (state.turnResetUsed || state.outcome !== 'active') return;
  state.turnStart = {position:snapshotPosition(state),logLength:state.log.length};
}

/**
 * In pre-checkpoint saves a turn marker followed only by automatic events is still the
 * untouched opening. A played card or step makes that old opening unrecoverable.
 */
export function recoverLegacyTurnStart(state: CombatState): void {
  if (state.turnStart || state.turnResetUsed || state.outcome !== 'active') return;
  for (let i=state.log.length-1; i>=0; i--) {
    const event=state.log[i];
    if (event.kind==='play' || event.kind==='free-step' || event.kind==='charm' || event.kind==='discard-charm') return;
    if (event.kind==='turn') {
      if (event.amount===state.turn) captureTurnStart(state);
      return;
    }
  }
}

export function canResetTurn(state: CombatState): boolean {
  return state.outcome === 'active' && !state.turnResetUsed && !!state.turnStart &&
    state.turnStart.position.turn === state.turn && state.turnStart.logLength <= state.log.length;
}

export function resetTurn(state: CombatState): boolean {
  const opening = state.turnStart;
  if (!opening || !canResetTurn(state)) return false;
  // Some actions create optional counters or boss flags. Absent opening fields must disappear too.
  for (const key of Object.keys(state)) {
    if (key !== 'log' && !Object.hasOwn(opening.position, key)) Reflect.deleteProperty(state, key);
  }
  Object.assign(state, clonePosition(opening.position));
  state.log.length = opening.logLength;
  state.turnResetUsed = true;
  return true;
}
