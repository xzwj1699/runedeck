import type { Lang } from './i18n';
import { tr } from './i18n';
import './quickReference.css';

export function quickReference(lang:Lang):string {
  const t=tr(lang);
  const rows=[
    ['1–9',t('按手牌位置选牌','Select a card by hand position')],
    ['0 / -',t('扩手时选第十 / 十一张牌','Select hand slots ten / eleven')],
    ['WASD / ↑↓←→',t('上下左右步移','Step in four directions')],
    ['Tab / Shift+Tab',t('下一个 / 上一个目标','Next / previous target')],
    ['Enter / Space',t('确认预览并出牌','Confirm the preview and play')],
    ['Z',t('撤销刚才的青格步移','Undo the last teal approach step')],
    ['R',t('回溯本回合，每战一次','Rewind this turn, once per battle')],
    ['E',t('结束回合','End turn')],
    ['U',t('打开或关闭牌组','Open or close the deck')],
    ['C / F1–F3',t('浏览腰带 / 速选符石','Browse the belt / select a charm')],
    ['M / V',t('查看步移格 / 射程外敌人','Inspect steps / distant enemies')],
    ['K',t('查看所选牌的关键词','Inspect selected card keywords')],
    ['H / ?',t('查看快捷键帮助','Open keyboard help')],
    ['L',t('切换中英文','Switch Chinese / English')],
    ['Esc',t('取消选择或关闭面板','Cancel selection or close a panel')],
  ];
  return `<section class="quick-reference" aria-labelledby="quick-reference-title" data-quick-reference><h3 id="quick-reference-title" tabindex="-1">${t('快捷键速查','Keyboard shortcuts')}</h3><dl>${rows.map(([key,label])=>`<div><dt><kbd>${key}</kbd></dt><dd>${label}</dd></div>`).join('')}</dl><p>${t('选牌后也可用方向键切换目标，WASD 仍可步移。聚焦棋格时，Shift + 方向键可逐格查看。','With a card selected, arrows also cycle targets and WASD still moves. Focus a tile and use Shift + arrows to inspect its neighbors.')}</p></section>`;
}

/** Resolve the original control again after the app rerenders its translated markup. */
function focusReturn(root:HTMLElement):()=>boolean {
  const element=root.contains(document.activeElement) ? document.activeElement : root.querySelector('[data-card][aria-pressed="true"]');
  if(!(element instanceof HTMLElement)) return ()=>false;
  const screen=root.querySelector<HTMLElement>('[data-screen]')?.dataset.screen;
  const key=[...element.attributes].find(attr=>attr.name.startsWith('data-'));
  const selector=element.id ? '#'+CSS.escape(element.id) :
    key ? element.localName+'['+CSS.escape(key.name)+'="'+CSS.escape(key.value)+'"]' : undefined;
  const candidates=selector ? [...root.querySelectorAll<HTMLElement>(selector)] : [];
  const index=candidates.indexOf(element);
  return ()=>{
    if(screen!==root.querySelector<HTMLElement>('[data-screen]')?.dataset.screen) return false;
    const target=element.isConnected ? element : selector && root.querySelectorAll<HTMLElement>(selector)[index];
    if(!target || target.matches(':disabled,[hidden]')) return false;
    target.focus({preventScroll:true});
    return document.activeElement===target;
  };
}

export function createReferenceKeys(root:HTMLElement) {
  let opener:(()=>boolean)|undefined;
  function handle(e:KeyboardEvent,panel:string|null):boolean {
    const key=e.shiftKey && e.key==='/' ? '?' : e.key.toLowerCase();
    if(e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || !['h','?','l'].includes(key)) return false;
    if(e.target instanceof Element && (e.target.closest('textarea,select,input:not([type="range"],[type="checkbox"],[type="radio"],[type="button"])') ||
      (e.target instanceof HTMLElement && e.target.isContentEditable))) return false;
    const dialog=root.querySelector('dialog[open]');
    if((dialog && !panel) || (key!=='l' && panel && panel!=='settings')) return false;
    e.preventDefault();
    if(e.repeat) return true;
    if(key==='l'){
      const restore=focusReturn(root);
      (dialog?.querySelector<HTMLButtonElement>('[data-book-lang]') ?? root.querySelector<HTMLButtonElement>('[data-lang]'))?.click();
      restore();
    }else{
      if(panel!=='settings'){
        opener=focusReturn(root);
        root.querySelector<HTMLButtonElement>('[data-settings]')?.click();
      }
      root.querySelector<HTMLElement>('#quick-reference-title')?.focus();
    }
    return true;
  }
  function restore():boolean {
    const focus=opener;
    opener=undefined;
    return focus?.()??false;
  }
  return {handle,restore};
}
