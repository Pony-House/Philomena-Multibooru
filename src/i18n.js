import { storage } from './storage.js';
import { swManager } from './sw/browser/sw.mjs';
import {
  defaultLanguage,
  languageOptions,
  languages,
  manifestPath,
  direction,
} from './languages.js';
import recovery from './locales/recovery.js';
import { useSyncExternalStore } from 'react';
import TinyI18 from 'tiny-essentials/libs/text/TinyI18/Browser';

/**
 * Use English as the schema for optional translations.
 * @typedef {typeof import('./locales/en.js').default} Catalog - Plain text indexed by interface key.
 */

export { languageOptions, languages };

const storageKey = 'app_language';

/**
 * Match browser preferences in order, using script or region to distinguish regional variants.
 * @param {readonly string[]} preferences - Ordered browser language tags.
 * @returns {string} Bundled locale, falling back to English.
 */
export function detectLanguage(preferences) {
  for (const tag of preferences) {
    try {
      const locale = new Intl.Locale(tag);
      if (locale.language === 'en') return locale.region === 'GB' ? 'en-GB' : defaultLanguage;
      if (locale.language === 'zh') return locale.maximize().script === 'Hant' ? 'zh-TW' : 'zh';
      if (locale.language === 'pt') return locale.region === 'PT' ? 'pt-PT' : 'pt-BR';
      if (languages.includes(locale.language)) return locale.language;
    } catch {
      // Ignore malformed tags and try the next browser preference.
    }
  }
  return defaultLanguage;
}

/** Notify mounted language consumers. @type {Set<() => void>} React snapshot listeners. */
const listeners = new Set();

/** Read the manual override, treating unknown or removed languages as automatic. */
function readPreference() {
  let saved;
  try {
    saved = storage.getString(storageKey);
  } catch {
    return 'auto';
  }
  if (saved === 'en') return defaultLanguage;
  return saved && languages.includes(saved) ? saved : 'auto';
}

/**
 * Resolve automatic mode before starting any catalog request.
 * @param {string} preference - A supported tag or auto.
 * @returns {string} Language to load.
 */
export function resolveLanguage(preference) {
  return preference === 'auto'
    ? detectLanguage(navigator.languages?.length ? navigator.languages : [navigator.language])
    : preference;
}

/**
 * Load English and the selected overrides in parallel. TinyI18 resolves missing keys in English.
 * @param {string} code - Supported language tag.
 * @returns {Promise<{translator: TinyI18, player: Record<string,string>}>} Active translator and Vidstack labels indexed by the original control names.
 */
async function loadLanguage(code) {
  const [english, selected] = await Promise.all([
    languageOptions[defaultLanguage].load(),
    code === defaultLanguage ? undefined : languageOptions[code].load(),
  ]);
  const translator = new TinyI18({
    mode: 'local',
    defaultLocale: defaultLanguage,
    localResources: { [defaultLanguage]: english.default },
  });
  if (selected) {
    translator.loadLocaleLocal(code, selected.default);
    await translator.setLocale(code);
  }
  const player = Object.fromEntries(
    Object.keys(english.default)
      .filter((key) => key.startsWith('player.'))
      .map((key) => [key.slice('player.'.length), String(translator.t(key))]),
  );
  return { translator, player };
}

let preference = readPreference();
let locale = resolveLanguage(preference);
/** Active translator. @type {Awaited<ReturnType<typeof loadLanguage>>} Translator and controls initialized before React mounts. */
let messages;
let revision = 0;
let waitingForWorker = false;

/** Synchronize text direction and language on startup, recovery and language changes. */
function applyDocumentLanguage() {
  document.documentElement.lang = locale;
  document.documentElement.dir = direction(locale);
  const { language, region } = new Intl.Locale(locale).maximize();
  document
    .querySelector('meta[property="og:locale"]')
    ?.setAttribute('content', language + '_' + region);
  const link = document.querySelector('link[rel="manifest"]');
  if (link instanceof HTMLLinkElement) {
    const url = new URL(link.href);
    url.pathname = manifestPath(locale);
    if (url.href !== link.href) link.href = url.href;
  }
  // The first catalog can load before registration, and the browser may defer manifest requests.
  if (import.meta.env.PROD && 'serviceWorker' in navigator && messages) {
    // Share one readiness listener while control is pending and send only the current locale.
    const publish = () => {
      const language = locale;
      const payload = { type: 'CACHE_LANGUAGE', language, data: { language } };
      swManager.postMessage(payload);
    };
    if (swManager.isSwAvailable) publish();
    else if (!waitingForWorker) {
      waitingForWorker = true;
      void swManager
        .waitForReady()
        .then(publish)
        .catch(() => {})
        .finally(() => {
          waitingForWorker = false;
        });
    }
  }
}

/**
 * Switch atomically so a slow download cannot overwrite a newer selection.
 * @param {string} value - Manual language tag or auto.
 * @param {boolean} [save=false] - Persist only explicit choices after a successful load.
 * @returns {Promise<void>} Resolves after applying or superseding the request.
 */
async function changeLanguage(value, save = false) {
  const request = ++revision;
  const next = resolveLanguage(value);
  try {
    const loaded = next === locale ? messages : await loadLanguage(next);
    if (request !== revision) {
      if (loaded !== messages) loaded.translator.destroy();
      return;
    }
    if (save) {
      try {
        if (value === 'auto') storage.removeItem(storageKey);
        else storage.setString(storageKey, value);
      } catch {
        // Keep the selection in this tab if the browser blocks writes.
      }
    }
    if (messages !== loaded) messages.translator.destroy();
    messages = loaded;
    preference = value;
    locale = next;
    applyDocumentLanguage();
    listeners.forEach((listener) => listener());
  } catch {
    if (request === revision) window.alert(t('languageLoadError'));
  }
}

function browserLanguage() {
  if (preference === 'auto') void changeLanguage('auto');
}
/** Apply locale choices from other documents.
 * @param {StorageEvent} event - Changed preference or a full reset.
 */
function storedLanguage(event) {
  if (event.key === storageKey || event.key === null) void changeLanguage(readPreference());
}

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    window.removeEventListener('languagechange', browserLanguage);
    window.removeEventListener('storage', storedLanguage);
  });

/**
 * Load the selected catalog before rendering and watch for changes in other tabs.
 * @returns {Promise<void>} Resolves when the initial language is ready.
 * @throws {Error} If the English catalog cannot be loaded.
 */
export async function initializeLanguage() {
  const requested = locale;
  try {
    messages = await loadLanguage(requested);
  } catch (error) {
    if (requested === defaultLanguage) throw error;
    messages = await loadLanguage(defaultLanguage);
    locale = defaultLanguage;
  }
  applyDocumentLanguage();
  window.addEventListener('languagechange', browserLanguage);
  window.addEventListener('storage', storedLanguage);
  const current = readPreference();
  if (current !== preference || resolveLanguage(current) !== requested)
    await changeLanguage(current);
}

/**
 * Apply a choice from the settings selector.
 * @param {string} value - Language tag or auto.
 * @returns {Promise<void>} Resolves after handling the selection.
 */
function setLanguage(value) {
  return changeLanguage(languages.includes(value) ? value : 'auto', true);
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
 * @param {keyof Catalog} key - Entry in the English catalog.
 * @param {Record<string, unknown>} [params] - Values for named placeholders, if any.
 * @returns {string} Selected translation or its English default.
 */
export function t(key, params) {
  return String(messages.translator.t(key, params));
}

/**
 * Share the current translated controls across the audio and video layouts.
 * @returns {Record<string, string>} Vidstack labels for the active language.
 */
export function playerTranslations() {
  return messages.player;
}

/**
 * Apply the requested language to the recovery page when the English download fails.
 * @returns {{error: string, retry: string}} Explanation and reload button text.
 */
export function recoveryLabels() {
  applyDocumentLanguage();
  return recovery[locale] ?? recovery[defaultLanguage];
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
