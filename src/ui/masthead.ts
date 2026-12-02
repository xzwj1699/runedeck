import {tr,type Lang} from './i18n';
import {icon} from './runes';

export function masthead(lang:Lang,showShare:boolean,showDeck:boolean):string {
  const t=tr(lang);
  return `<header class="mast"><div class="mast-inner"><button class="brand home-brand" data-home aria-label="${t('弈界牌阵 · 主界面','RuneDeck · Main menu')}">${icon('brand')}<span>弈界牌阵<small>RUNEDECK</small></span></button>
    <div class="header-actions"><button data-replays>${t('回放','Replays')}</button><button data-open-codex>${t('图鉴','Codex')}</button><button data-settings aria-keyshortcuts="H ?">${t('设置','Settings')}</button>${showShare ? `<button data-share>${t('分享','Share')}</button>`:''}${showDeck ? `<button data-pile="deck">${icon('deck')} ${t('牌组','Deck')} <kbd>U</kbd></button>` : ''}<button data-lang aria-keyshortcuts="L" aria-label="${t('切换语言','Switch language')}"><b>中</b> / EN</button></div></div></header>`;
}
