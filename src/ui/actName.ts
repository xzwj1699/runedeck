import { actNames } from '../engine/run/mapGen';
import type { Lang } from './i18n';
export const actName=(act:number,lang:Lang)=>actNames[act-1][lang];
