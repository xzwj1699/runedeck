import type { SoundCue } from '../audio/sfx';
import { matchResonance } from '../engine/cards/resonances';
import type { RunState } from '../engine/run/runState';
import { roomChoice,type ForgeChoice } from './forgeChoice';
import type { RoomReceipt } from './roomClosure';

/** Only a player selecting a new valid ordered pair auditions its resonance. */
export function forgeSelectionSound(run:RunState,previous:ForgeChoice,next:ForgeChoice):'resonance'|undefined {
  if((run.phase!=='forge' && run.phase!=='campfire') || next.mode!=='fuse') return;
  const before=roomChoice(run,previous),after=roomChoice(run,next);
  if(after.mode!=='fuse' || (before.mode==='fuse' && before.base===after.base && before.catalyst===after.catalyst)) return;
  const base=run.deck[after.base],catalyst=run.deck[after.catalyst];
  if(base && catalyst && matchResonance(base,catalyst)) return 'resonance';
}

/** The receipt identifies the permanent card after material removal and possible automatic room exit. */
export function roomReceiptSound(run:RunState,receipt:RoomReceipt):SoundCue {
  if(run.phase==='defeat') return 'defeat';
  if(receipt.kind==='mythic') return 'mythic';
  if(receipt.kind==='fuse' && receipt.cardIndex!==undefined && run.deck[receipt.cardIndex]?.resonance) return 'resonance';
  if(receipt.kind==='fuse' || receipt.kind==='imprint' || receipt.kind==='upgrade') return 'forge';
  return 'draw';
}
