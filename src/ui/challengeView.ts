import { ascensions, dailyChallenge, mutators } from '../engine/run/challenges';
import { escape, tr, type Lang } from './i18n';

export type Daily = ReturnType<typeof dailyChallenge>;
export interface HeroChallenge { ascension:number; unlocked:number; daily?:Daily }
export function dailyView(daily:Daily,lang:Lang):string {
  const t=tr(lang);
  const date=daily.date.slice(0,4)+'-'+daily.date.slice(4,6)+'-'+daily.date.slice(6);
  return `<div class="daily-info"><h3>${t('每日挑战','Daily challenge')} <small>${escape(date)}</small></h3><ul>${daily.mutators.map(id=>`<li><strong>${escape(mutators[id].name[lang])}</strong> · ${escape(mutators[id].description[lang])}</li>`).join('')}</ul></div>`;
}
export function challengeSetup(options:HeroChallenge,lang:Lang):string {
  if(options.daily) return dailyView(options.daily,lang);
  const t=tr(lang);
  const choices=[{level:0,name:{zh:'普通',en:'Normal'}},...ascensions];
  const rules=ascensions.filter(a=>a.level<=options.ascension);
  return `<div class="ascension-setting"><label>${t('进阶难度','Ascension')}<select data-ascension>${choices.map(a=>`<option value="${a.level}" ${a.level===options.ascension?'selected':''} ${a.level>options.unlocked?'disabled':''}>${a.level} · ${escape(a.name[lang])}${a.level>options.unlocked ? t('（未解锁）',' (locked)') : ''}</option>`).join('')}</select></label>
    <small>${t('使用此英雄在已解锁的最高难度通关三幕，可解锁下一级。','Clear Act III with this hero at the highest unlocked difficulty to unlock the next level.')}</small>
    ${rules.length ? `<ul>${rules.map(a=>`<li>${escape(a.description[lang])}</li>`).join('')}</ul>` : ''}</div>`;
}
