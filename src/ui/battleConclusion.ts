import type { CombatState } from '../engine/combat/state';
import type { BattleResult } from './turnReport';
import {tr,type Lang} from './i18n';

export type BattleMode='expedition'|'puzzle'|'workshop'|'tutorial';

export function resultFor(mode:BattleMode,state:CombatState,lessonCheckpoint:boolean):BattleResult|undefined {
  if(state.outcome==='defeat' || ((mode==='workshop' || mode==='puzzle') && state.turn>1)) return 'defeat';
  if(state.outcome==='victory' || (mode==='tutorial' && lessonCheckpoint)) return 'victory';
}

export function resultAction(mode:BattleMode,outcome:BattleResult|undefined,act:number|undefined,lang:Lang):string {
  const t=tr(lang);
  if(outcome==='defeat' || act===4) return t('查看结算','View results');
  if(mode==='tutorial') return t('继续练习','Continue lesson');
  if(mode==='puzzle' || mode==='workshop') return t('查看残局结算','View puzzle result');
  return t('领取战利品','Claim battle rewards');
}
