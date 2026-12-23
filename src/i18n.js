import { useSyncExternalStore } from 'react';
import TinyI18 from 'tiny-essentials/libs/text/TinyI18/Browser';
import en from './locales/en.js';
import ptBR from './locales/pt-BR.js';

/** Require all translations to provide the English interface keys.
 * @type {Record<string, typeof en>} Bundled catalogs indexed by language tag.
 */
const resources = { en, 'pt-BR': ptBR };
export const languages = Object.keys(resources);
const messages = new TinyI18({ mode: 'local', defaultLocale: 'en', localResources: resources });
const storageKey = 'app_language';

/**
 * Match browser preferences in order, trying regional tags before their base language.
 * @param {readonly string[]} preferences - Ordered browser language tags.
 * @returns {string} Bundled locale, falling back to English.
 */
export function detectLanguage(preferences) {
  for (const tag of preferences) {
    const normalized = tag.toLowerCase();
    const exact = languages.find((code) => code.toLowerCase() === normalized);
    if (exact) return exact;
    const base = normalized.split('-')[0];
    if (languages.includes(base)) return base;
    if (normalized === 'pt' && languages.includes('pt-BR')) return 'pt-BR';
  }
  return 'en';
}

/** Notify mounted language consumers. @type {Set<() => void>} React snapshot listeners. */
const listeners = new Set();
let preference = 'auto';
let locale = 'en';

/** Refresh the document and subscribed components after a preference change. */
function refresh() {
  const saved = localStorage.getItem(storageKey);
  preference = saved && languages.includes(saved) ? saved : 'auto';
  locale =
    preference === 'auto'
      ? detectLanguage(navigator.languages?.length ? navigator.languages : [navigator.language])
      : preference;
  document.documentElement.lang = locale;
  listeners.forEach((listener) => listener());
}

refresh();
window.addEventListener('languagechange', refresh);
window.addEventListener('storage', (event) => {
  if (event.key === storageKey || event.key === null) refresh();
});

/**
 * Save a manual choice or resume following the browser.
 * @param {string} value - Bundled language code or auto.
 */
function setLanguage(value) {
  if (languages.includes(value)) localStorage.setItem(storageKey, value);
  else localStorage.removeItem(storageKey);
  refresh();
}

/**
 * Register a React listener for changes to the language or selection mode.
 * @param {() => void} listener - Requests a snapshot check.
 * @returns {() => void} Unsubscribes the component.
 */
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Provide translated text and keep the selected mode independent of the resolved language. */
export function useLanguage() {
  useSyncExternalStore(subscribe, () => preference + ':' + locale);
  return { preference, locale, setLanguage, t };
}

/**
 * Translate a plain-text label using the current language, including in async callbacks.
 * @param {keyof typeof en} key - Entry in the English catalog.
 * @param {Record<string, unknown>} [params] - Values for named placeholders, if any.
 * @returns {string} Localized text with English fallback.
 */
export function t(key, params) {
  return String(messages.t(key, params, { locale }));
}

/**
 * Format an elapsed duration in the largest applicable unit.
 * @param {Date | number | string} date - Date, timestamp in milliseconds or date string.
 * @returns {string} Localized age, or an empty string for invalid dates.
 */
export function timeSince(date) {
  const seconds = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (!Number.isFinite(seconds)) return '';
  const formatter = new Intl.RelativeTimeFormat(locale);
  if (seconds >= 31536000) return formatter.format(-Math.floor(seconds / 31536000), 'year');
  if (seconds >= 2592000) return formatter.format(-Math.floor(seconds / 2592000), 'month');
  if (seconds >= 86400) return formatter.format(-Math.floor(seconds / 86400), 'day');
  if (seconds >= 3600) return formatter.format(-Math.floor(seconds / 3600), 'hour');
  if (seconds >= 60) return formatter.format(-Math.floor(seconds / 60), 'minute');
  return formatter.format(-Math.floor(seconds), 'second');
}
