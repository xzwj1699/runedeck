export type Lang = 'zh' | 'en';
export type Trans = (zh: string, en: string) => string;
export const tr = (lang: Lang): Trans => (zh, en) => lang === 'zh' ? zh : en;
export function escape(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
}
