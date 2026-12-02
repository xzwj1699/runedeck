import './featureNotice.css';
import type { RunState } from '../engine/run/runState';
import type { createJournal } from './journal';
import type { createPresentation } from './presentation';
import { tr,type Lang } from './i18n';
import { featureNavigation,lazyFeature,screenFeatures } from './lazyFeature';

export function createGameFeatures(root:HTMLElement,journal:ReturnType<typeof createJournal>,lang:()=>Lang,
  render:()=>void,presentation:ReturnType<typeof createPresentation>,onStorageError:()=>void,run:()=>RunState|undefined) {
  const tutorial=lazyFeature(()=>import('./tutorialView'));
  const rooms=lazyFeature(async()=>(await import('./roomFeature')).createRoomFeature(root,run,lang));
  const book=lazyFeature(async()=>(await import('./journalBrowser')).createJournalBrowser(root,journal.profile,lang));
  const workshop=lazyFeature(async()=>(await import('./workshop')).createWorkshop(root,lang,render));
  const puzzleKey='runedeck.puzzle.v1';
  const puzzles=lazyFeature(async()=>(await import('./puzzleFeature')).createPuzzleFeature(journal,onStorageError,puzzleKey));
  const shelf=lazyFeature(async()=>(await import('./replayShelf')).createReplayShelf(()=>localStorage));
  const replay=lazyFeature(async()=>{
    const [module,recorder]=await Promise.all([import('./replayPlayer'),shelf.load()]);
    return module.createReplayPlayer(root,lang,recorder.list,recorder.unsaved,presentation);
  });
  let noticeState:'loading'|'failed'|'ready'='ready';
  function failureNotice() {
    const t=tr(lang());
    return `${t('加载失败。恢复本地服务或网络连接后，请重新载入。','Loading failed. Restore the local server or network connection, then reload.')} <button type="button" data-reload-feature>${t('重新载入','Reload page')}</button>`;
  }
  function announce(state:'loading'|'failed'|'ready') {
    noticeState=state;
    let notice=root.querySelector<HTMLElement>('[data-feature-notice]');
    if(state==='ready'){notice?.remove();return;}
    if(!notice){
      notice=document.createElement('div');
      notice.dataset.featureNotice='';notice.setAttribute('role','status');
      (root.querySelector('dialog')??root.querySelector('main'))?.prepend(notice);
    }
    const t=tr(lang());
    if(state==='failed')notice.innerHTML=failureNotice();
    else notice.textContent=t('正在载入…','Loading…');
  }
  const navigation=featureNavigation(announce);
  function selectJournalTab(tab:string) {
    function select() {
      if(!book.current?.select(tab))return;
      render();root.querySelector<HTMLElement>(`[data-codex-tab="${tab}"]`)?.focus();
    }
    if(tab==='modes' && !puzzles.current) {
      // A puzzle save may have reached storage before its best score reached the journal.
      try {if(localStorage.getItem(puzzleKey)){navigation.open(puzzles,select);return;}}
      catch {onStorageError();}
    }
    select();
  }
  const screens=screenFeatures(render,()=>{
    if(root.querySelector('dialog[open],[data-card][aria-pressed="true"]') || root.contains(document.activeElement))return;
    if(root.querySelector('main[data-screen="workshop"] [data-battle-table]')){workshop.current?.focusPlaytest();return;}
    const focus=root.querySelector<HTMLElement>('.puzzle-tools summary,[data-tutorial-phase] h1');
    if(focus){if(focus.tagName==='H1')focus.tabIndex=-1;focus.focus({preventScroll:true});}
  });
  function loadingView(resources:Parameters<typeof screens.status>[0]):string|undefined {
    const status=screens.status(resources);
    if(!status)return;
    const failed=status==='failed';
    const t=tr(lang());
    return `<section class="panel"><div role="status" data-recording-status>${failed?failureNotice():t('正在载入…','Loading…')}</div><button data-home>${t('返回主界面','Main menu')}</button></section>`;
  }
  return {tutorial,rooms,book,workshop,puzzles,shelf,replay,...navigation,loadingView,selectJournalTab,refreshNotice:()=>announce(noticeState)};
}
