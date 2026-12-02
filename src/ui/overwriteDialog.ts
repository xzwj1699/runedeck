import type { RunState } from '../engine/run/runState';
import { canResume,saveSummary } from './runSlots';
import { escape,tr,type Lang } from './i18n';
import './saveDialog.css';

export function overwriteView(save:RunState,lang:Lang):string {
  const t=tr(lang);
  const title=save.custom?t('覆盖自定义远征？','Replace custom expedition?'):t('覆盖当前远征？','Replace current expedition?');
  return `<dialog class="pile-dialog overwrite-dialog" data-overwrite role="alertdialog" aria-labelledby="overwrite-title" aria-describedby="old-expedition">
    <h2 id="overwrite-title">${title}</h2><p id="old-expedition">${t('即将替换的存档','Save to replace')}<strong>${escape(saveSummary(save,lang))}</strong><small>${t('种子','Seed')} ${save.seed}</small></p>
    <form method="dialog"><button data-keep-save value="keep" autofocus>${t('保留旧档','Keep save')}</button><button data-replace-save class="primary" value="replace">${t('覆盖并出发','Replace and start')}</button></form></dialog>`;
}

/** Read the slot again on approval so a newer save cannot be overwritten under an outdated description. */
export function requestExpeditionStart(root:HTMLElement,read:()=>RunState|undefined,lang:Lang,begin:()=>void) {
  const old=read();
  if(!canResume(old)){begin();return;}
  if(root.querySelector('dialog[open]')) return;
  const opener=document.activeElement;
  root.insertAdjacentHTML('beforeend',overwriteView(old,lang));
  const dialog=root.querySelector<HTMLDialogElement>('dialog[data-overwrite]')!;
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.addEventListener('click',event=>event.stopPropagation());
  dialog.addEventListener('close',()=>{
    dialog.remove();
    if(opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true});
    if(dialog.returnValue!=='replace') return;
    const latest=read();
    if(canResume(latest) && latest!==old) requestExpeditionStart(root,read,lang,begin);
    else begin();
  },{once:true});
  dialog.showModal();
}
