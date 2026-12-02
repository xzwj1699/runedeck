import type { ResonanceId } from './resonances';
import type { SigilId } from './types';

export const forceBonus=(sigils:readonly SigilId[])=>Number(sigils.includes('FORCE'));
export const frostRamBonus=(id?:ResonanceId,mythic?:boolean)=>Number(id==='frost-ram' && !!mythic);
