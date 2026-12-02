import type { AudioSettings } from '../audio/controller';
import { tr, type Lang } from './i18n';
import { icon } from './runes';
import { quickReference } from './quickReference';

export function settingsView(settings:AudioSettings & {reduceMotion:boolean},lang:Lang):string {
  const t=tr(lang);
  const channels=(['music','sfx'] as const).map(channel=>{
    const label=channel==='music'?t('环境配乐','Ambient music'):t('战斗音效','Combat sounds');
    const volume=Math.round((channel==='music'?settings.musicVolume:settings.sfxVolume)*100);
    const muted=channel==='music'?settings.musicMuted:settings.sfxMuted;
    return `<fieldset class="sound-control"><legend>${label}</legend><label class="volume-control"><span>${t('音量','Volume')}</span><input type="range" min="0" max="100" step="1" value="${volume}" data-volume="${channel}" aria-label="${label} · ${t('音量','volume')}"><output data-volume-value="${channel}">${volume}%</output></label><label><input data-mute="${channel}" type="checkbox" ${muted?'checked':''}> ${t('静音','Mute')}</label></fieldset>`;
  }).join('');
  return `<dialog class="pile-dialog settings-dialog" aria-labelledby="settings-title"><div class="section-head"><h2 id="settings-title">${t('设置','Settings')}</h2><div class="settings-tools"><button data-book-lang aria-label="${t('切换语言','Switch language')}" aria-keyshortcuts="L">中 / EN</button><button data-close autofocus aria-label="${t('关闭','Close')}">${icon('close')}</button></div></div>${quickReference(lang)}${channels}
    <label class="motion-setting"><input type="checkbox" data-reduce-motion ${settings.reduceMotion?'checked':''}> ${t('减少动态效果','Reduce motion')}</label><small>${t('系统开启减少动态效果时，棋盘会自动使用静态反馈。','The board uses static feedback whenever your system requests reduced motion.')}</small></dialog>`;
}
