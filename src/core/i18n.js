/* 双语：默认英文，无切换按钮，禁止中英混排（图片文字除外） */
import { LOCALES, DEFAULT_LOCALE } from 'config/locales.js';
const KEY = 'war_master_locale';
let current = DEFAULT_LOCALE;

export function initI18n() {
  // 规格：页面默认英文，不放语言切换按钮。仅读取存档，不主动按浏览器语言强切。
  try { const s = localStorage.getItem(KEY); if (s && LOCALES[s]) current = s; } catch (e) {}
  return current;
}
export function t(key) {
  if (LOCALES[current] && LOCALES[current][key] != null) return LOCALES[current][key];
  return (LOCALES.en && LOCALES.en[key] != null) ? LOCALES.en[key] : key;
}
export function getLocale() { return current; }
export default { initI18n, t, getLocale };
