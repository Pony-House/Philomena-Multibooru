export const defaultLanguage = 'en-US';

/**
 * Keep native names and flags available in settings without loading unselected catalogs.
 * @type {Record<string, {label: string, load: () => Promise<{default: Partial<typeof import('./locales/en.js').default>}>}>} Selector label and lazy catalog loader by language tag.
 */
export const languageOptions = {
  'en-US': { label: '🇺🇸 English (United States)', load: () => import('./locales/en.js') },
  'en-GB': { label: '🇬🇧 English (United Kingdom)', load: () => import('./locales/en-GB.js') },
  'pt-BR': { label: '🇧🇷 Português (Brasil)', load: () => import('./locales/pt-BR.js') },
  'pt-PT': { label: '🇵🇹 Português (Portugal)', load: () => import('./locales/pt-PT.js') },
  ru: { label: '🇷🇺 Русский', load: () => import('./locales/ru.js') },
  es: { label: '🇪🇸 Español', load: () => import('./locales/es.js') },
  he: { label: '🇮🇱 עברית', load: () => import('./locales/he.js') },
  uk: { label: '🇺🇦 Українська', load: () => import('./locales/uk.js') },
  it: { label: '🇮🇹 Italiano', load: () => import('./locales/it.js') },
  fr: { label: '🇫🇷 Français', load: () => import('./locales/fr.js') },
  ar: { label: '🇸🇦 العربية', load: () => import('./locales/ar.js') },
  zh: { label: '🇨🇳 简体中文', load: () => import('./locales/zh.js') },
  'zh-TW': { label: '🇹🇼 繁體中文', load: () => import('./locales/zh-TW.js') },
  ja: { label: '🇯🇵 日本語', load: () => import('./locales/ja.js') },
  ko: { label: '🇰🇷 한국어', load: () => import('./locales/ko.js') },
  de: { label: '🇩🇪 Deutsch', load: () => import('./locales/de.js') },
  pl: { label: '🇵🇱 Polski', load: () => import('./locales/pl.js') },
  tr: { label: '🇹🇷 Türkçe', load: () => import('./locales/tr.js') },
  id: { label: '🇮🇩 Bahasa Indonesia', load: () => import('./locales/id.js') },
};
export const languages = Object.keys(languageOptions);

/**
 * Choose a manifest with the same app identity for every interface language.
 * @param {string} code - Registered interface language.
 * @returns {string} Root-relative static manifest URL.
 */
export function manifestPath(code) {
  return code === defaultLanguage ? '/manifest.json' : '/manifest.' + code + '.json';
}

/**
 * Set the base direction for both the document and install metadata.
 * @param {string} code - Registered interface language.
 * @returns {'ltr'|'rtl'} Reading direction.
 */
export function direction(code) {
  return code === 'ar' || code === 'he' ? 'rtl' : 'ltr';
}
