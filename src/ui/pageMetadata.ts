import type { Lang } from './i18n';

const metadata = {
  zh: {
    locale: 'zh-CN', name: '弈界牌阵', title: '弈界牌阵 · RuneDeck',
    description: '十五格棋盘上的战术构筑远征。进度保存在本机浏览器，下载游戏后可用本地服务器离线游玩。',
  },
  en: {
    locale: 'en', name: 'RuneDeck', title: 'RuneDeck · Tactical deckbuilder',
    description: 'A tactical deckbuilding expedition on a fifteen-tile board. Progress is saved in this browser. Serve a downloaded build locally to play offline.',
  },
} as const;

export function syncPageMetadata(lang: Lang): void {
  const entry = metadata[lang];
  if (document.documentElement.lang === entry.locale && document.title === entry.title) return;
  document.documentElement.lang = entry.locale;
  document.title = entry.title;
  document.querySelector<HTMLMetaElement>('meta[name="application-name"]')!.content = entry.name;
  document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content = entry.description;
}
