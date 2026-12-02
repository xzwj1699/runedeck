import type { RunState } from '../engine/run/runState';
import { canResume,saveSummary } from './runSlots';
import { dailyView, type Daily } from './challengeView';
import { escape, tr, type Lang } from './i18n';
import { icon, tokenArt } from './runes';

function galleryArt(): string {
  const stars = Array.from({length:74},(_,i) => `<circle cx="${(i*179+31)%720}" cy="${(i*i*17+11)%230}" r="${i%6===0 ? 1.5 : .7}" fill="#d4c194" opacity=".${4+i%5}"/>`).join('');
  const pillars = [80,177,535,641].map((x,i) => {
    const y = [101,174,160,90][i];
    return `<g transform="translate(${x} ${y})"><path fill="#253431" stroke="#4d5c4c" d="m0 7 19-7 18 6-1 12-3 2v110l5 6v11l-43 7v-15l7-6V20l-5-4Z"/><path fill="#35443a" d="m4 24 10 2-2 101-9 5Z"/><path fill="none" stroke="#7a7859" opacity=".6" d="m17 36 5 8-5 8-5-8Zm0 19v24"/></g>`;
  }).join('');
  return `<svg class="title-art" viewBox="0 0 720 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="night" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#202b2c"/><stop offset="1" stop-color="#626345"/></linearGradient><radialGradient id="halo"><stop stop-color="#ced29b" stop-opacity=".5"/><stop offset="1" stop-color="#ccd399" stop-opacity="0"/></radialGradient></defs>
    <rect width="720" height="340" fill="url(#night)"/>${stars}<circle cx="385" cy="126" r="128" fill="url(#halo)"/><circle cx="385" cy="126" r="46" fill="#c1c29c"/><circle cx="385" cy="126" r="55" fill="none" stroke="#b0b296" opacity=".6"/><path fill="#485748" d="m0 225 115-58 62 28 84-67 94 78 57-39 66 27 88-71 154 95v122H0Z"/><path fill="#35463e" d="m0 251 76-46 95 32 89-60 104 58 84-24 52 11 92-52 128 62v108H0Z"/>
    ${pillars}<path fill="#192623" d="m0 257 132-18 89 23 84-14 60 15 112-8 86 12 103-34 54 8v99H0Z"/><path fill="#354037" d="m188 340 113-82 48-8 41 12 62 50 52 28Z"/><path fill="none" stroke="#737054" opacity=".55" d="m214 321 248 4m-211-28 183 2m-153-20 127 2m-82-23-30 79m53-77 40 81"/>
    <g transform="translate(328 196) scale(1.1)">${tokenArt('vanguard',true).replace('class="token"','width="72" height="64"')}</g></svg>`;
}
function resumeButton(run:RunState|undefined,lang:Lang,custom=false):string {
  if(!canResume(run)) return '';
  const t=tr(lang);
  const label=custom?t('继续自定义远征','Continue custom run'):t('继续远征','Continue run');
  return `<button class="resume-run${custom?'':' primary'}" ${custom?'data-custom-continue':'data-continue'}><strong>${label}</strong><small>${escape(saveSummary(run,lang))}</small></button>`;
}

export function titleView(lang: Lang, saved?:RunState,daily?:Daily,customSaved?:RunState,tutorialEntry=''): string {
  const t = tr(lang);
  return `<section class="title-stage"><div class="title-story"><p class="act-line"><span></span>${t('战术构筑 · 三幕远征','Tactical deckbuilder · Three acts')}</p><h1>${t('弈界牌阵','RuneDeck')}</h1><p>${t('在十五格石阵中借位、击退与连锁元素。穿过三幕星图，在熔炉中铸造自己的手牌。','Maneuver across a fifteen-tile board, redirect enemies, and chain the elements. Forge a deck through three branching acts.')}</p>
    <div class="title-actions">${resumeButton(saved,lang)}<button class="${canResume(saved) ? '' : 'primary'}" data-new>${t('开始新远征','New expedition')} ${icon('arrow')}</button></div>
    <label class="seed-field">${t('远征种子','Run seed')}<input data-seed inputmode="numeric" type="number" min="0" max="4294967295" placeholder="${t('随机','Random')}"></label>
    ${tutorialEntry}<div class="title-extra"><button data-custom>${icon('rune')}${t('自定义模式','Custom mode')}</button>${resumeButton(customSaved,lang,true)}<button data-puzzles>${icon('target')}${t('大师残局','Master puzzles')}</button><button class="link-action" data-share>${t('导入远征分享码','Import a run code')}</button></div></div><div class="title-picture">${galleryArt()}</div></section>${daily ? `<section class="panel daily-entry">${dailyView(daily,lang)}<button data-daily>${t('开始每日挑战','Play daily challenge')} ${icon('arrow')}</button></section>` : ''}`;
}
export function shareView(code: string, lang: Lang): string {
  const t = tr(lang);
  return `<dialog class="pile-dialog"><div class="section-head"><h2>${t('远征分享码','Run share code')}</h2><button data-close aria-label="${t('关闭','Close')}">${icon('close')}</button></div><label>${t('复制当前代码，或贴入 RD1 代码恢复进度。','Copy the current code, or paste an RD1 code to resume.')}<textarea data-code spellcheck="false" rows="4">${escape(code)}</textarea></label><p role="status" data-code-error></p><button class="primary" data-import>${t('导入远征','Import run')}</button></dialog>`;
}
