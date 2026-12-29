import TinyLocalStorage from 'tiny-essentials/libs/storage/TinyLocalStorage';
import { languageOptions } from './languages.js';

const colors = new Set([
  'app_primary',
  'app_bg',
  'app_navbar',
  'app_danger',
  'app_text',
  'app_text_muted',
  'app_input_bg',
  'app_input_text',
  'app_badge_bg',
  'app_badge_text',
  'app_spinner',
  'app_fave',
  'app_local_fave',
  'app_upvote',
  'app_downvote',
  'alert_warning_bg',
  'alert_warning_text',
  'alert_info_bg',
  'alert_info_text',
  'alert_danger_bg',
  'alert_danger_text',
]);
const choices = new Map([
  ['app_themeMode', ['system', 'light', 'dark']],
  ['app_language', ['en', ...Object.keys(languageOptions)]],
  ['app_notifAction', ['app', 'booru']],
  ['app_notifSearchType', ['default', 'watched', 'custom']],
]);

/** Check imported colors, board URLs and text preferences before use or persistence.
 * @param {string} key - Application preference.
 * @param {string} value - Decoded text.
 */
function validText(key, value) {
  if (key === 'app_filterBoard') return validBoards([value]);
  if (colors.has(key)) return /^#(?:[a-f\d]{3}){1,2}$/i.test(value);
  return key === 'app_notifCustomQuery' || choices.get(key)?.includes(value);
}

// Tiny does not expose key enumeration or the native storage event target.
function openStorage() {
  try {
    return new TinyLocalStorage('philomena-multibooru');
  } catch {
    return null;
  }
}
const store = openStorage();
const pending = new Set();
const area = store ? window.localStorage : null;
try {
  // Numbers and flags already match Tiny's representation. Plain JSON is readable by getJson.
  store?.updateStorageVersion(1, () => {
    for (const key of [...colors, ...choices.keys(), 'app_notifCustomQuery']) {
      if (store.getString(key) !== null) continue;
      const raw = store.getItem(key);
      if (raw === null || !validText(key, raw)) continue;
      // Each replacement is atomic. On quota failure keep reading the original and retry next launch.
      try {
        store.setString(key, raw);
      } catch {
        pending.add(key);
      }
    }
    // Tiny tags nested numbers and nulls. Upgrade only lossless plain JSON, leaving
    // malformed, already encoded and unrelated records untouched.
    for (const key of Object.keys(area ?? {})) {
      if (
        ![
          'app_visibleBoorus',
          'app_imageMemory',
          'app_booruFilters',
          'app_anonymousTags',
          'app_tabSession',
          'app_lastImageMenuAction',
          'app_lastProfileMenuAction',
        ].includes(key) &&
        !key.startsWith('app_homeHighlights:')
      )
        continue;
      const raw = store.getItem(key);
      if (!raw) continue;
      let value;
      try {
        value = store.getJson(key);
        if (!value || JSON.stringify(value) !== JSON.stringify(JSON.parse(raw))) continue;
      } catch {
        continue;
      }
      try {
        store.setJson(key, value);
      } catch {
        pending.add(key);
      }
    }
    if (pending.size) throw new Error('Incomplete preference migration');
  });
} catch {
  // Leave the version unchanged when migration or the version write fails.
}

/** Enforce numeric limits even when Tiny accepts a numeric prefix.
 * @param {string} key - Preference or per-board marker.
 * @param {number} value - Parsed setting in its native units.
 */
function validNumber(key, value) {
  if (!Number.isFinite(value)) return false;
  if (key === 'app_splitPercent') return value >= 15 && value <= 85;
  if (key === 'app_tabWidth') return value >= 160 && value <= Number.MAX_SAFE_INTEGER;
  if (!Number.isSafeInteger(value)) return false;
  switch (key) {
    case 'app_galleryHoverDelay':
      return value >= 0 && value <= 5000;
    case 'app_recTagLimit':
      return value >= 1 && value <= 10;
    case 'app_recDaysLimit':
      return value >= 1;
    case 'app_notifInterval':
      return value >= 30 && value <= Math.floor(2147483647 / 60000);
    default:
      return value === 1 && /^app_(cors|opfs)Blocked:/.test(key);
  }
}

/** Validate every selected board before committing the list.
 * @param {unknown} value - Candidate selection.
 * @returns {value is string[]} Whether all entries are HTTP(S) URLs.
 */
function validBoards(value) {
  return (
    Array.isArray(value) &&
    value.every((url) => typeof url === 'string' && /^https?:\/\//i.test(url) && URL.canParse(url))
  );
}

export const storage = {
  /** Identify preference changes from other documents.
   * @param {StorageEvent} event - Native browser notification.
   */
  isLocal(event) {
    return area !== null && event.storageArea === area;
  },
  /** Read a boolean without coercing missing or malformed flags.
   * @param {string} key - Preference name.
   */
  getBool(key) {
    try {
      return store?.getBool(key) ?? null;
    } catch {
      return null;
    }
  },
  /** Save a boolean preference.
   * @param {string} key - Preference name.
   * @param {boolean} value - Requested flag.
   */
  setBool(key, value) {
    try {
      store?.setBool(key, value);
    } catch {
      /* Storage unavailable. */
    }
  },
  /** Read a bounded numeric preference.
   * @param {string} key - Setting name.
   */
  getNumber(key) {
    try {
      const value = store?.getNumber(key);
      return value != null && validNumber(key, value) && Number(store?.getItem(key)) === value
        ? value
        : null;
    } catch {
      return null;
    }
  },
  /** Save a bounded numeric preference.
   * @param {string} key - Setting name.
   * @param {number} value - Proposed setting.
   */
  setNumber(key, value) {
    try {
      if (validNumber(key, value)) store?.setNumber(key, value);
    } catch {
      /* Storage unavailable. */
    }
  },
  /** Read validated text, including legacy data awaiting a retry.
   * @param {string} key - Text preference name.
   */
  getString(key) {
    try {
      const value = store?.getString(key) ?? (pending.has(key) ? store?.getItem(key) : null);
      return value != null && validText(key, value) ? value : null;
    } catch {
      return null;
    }
  },
  /** Save validated text.
   * @param {string} key - Text preference name.
   * @param {string} value - Proposed text.
   */
  setString(key, value) {
    try {
      if (validText(key, value)) {
        store?.setString(key, value);
        pending.delete(key);
      }
    } catch {
      /* Keep previous value. */
    }
  },
  /** Read selected boards, distinguishing an explicit empty selection from missing data.
   * @returns {string[]|null} Saved board URLs or null for invalid data.
   */
  boards() {
    try {
      const value = store?.getJson('app_visibleBoorus');
      return validBoards(value) ? value : null;
    } catch {
      return null;
    }
  },
  /** Read a plain record and leave field validation to its owner.
   * @param {string} key - Record name.
   * @returns {Record<string,unknown>|null} Decoded fields, or null for missing or damaged records.
   */
  record(key) {
    try {
      const value = store?.getJson(key);
      return value && Object.getPrototypeOf(value) === Object.prototype
        ? Object.fromEntries(Object.entries(value))
        : null;
    } catch {
      return null;
    }
  },
  /** Read an object snapshot for consumers that compare serialized records across tabs.
   * @param {string} key - Record name.
   */
  snapshot(key) {
    try {
      const value = storage.record(key);
      return value ? JSON.stringify(value) : null;
    } catch {
      return null;
    }
  },
  /** Save a JSON record. Report failure so cache owners can skip publication.
   * @param {string} key - Record name.
   * @param {object} value - Structured record or board list.
   */
  save(key, value) {
    try {
      if (
        !store ||
        (key === 'app_visibleBoorus'
          ? !validBoards(value)
          : Object.getPrototypeOf(value) !== Object.prototype)
      )
        return false;
      store.setJson(key, value);
      return true;
    } catch {
      return false;
    }
  },
  /** Remove one application record.
   * @param {string} key - Record name.
   */
  removeItem(key) {
    try {
      store?.removeItem(key);
      pending.delete(key);
    } catch {
      /* Storage unavailable. */
    }
  },
  /** Enumerate per-board keys since Tiny exposes no key iterator. */
  keys() {
    try {
      return Object.keys(area ?? {});
    } catch {
      return [];
    }
  },
};
