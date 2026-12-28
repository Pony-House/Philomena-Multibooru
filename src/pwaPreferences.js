import { storage } from './storage.js';
import { forgetSession } from './tabSession.js';
import { useSyncExternalStore } from 'react';

/** Subscribe to changes made in Settings, including those from another app document.
 * @param {()=>void} notify - Ask React to read the current preferences.
 * @returns {()=>void} Detach both subscriptions.
 */
function subscribe(notify) {
  window.addEventListener('storage', notify);
  window.addEventListener('pwaPreferences', notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener('pwaPreferences', notify);
  };
}

/** Read standalone layout preferences, allowing manual grouping by default and keeping the strip horizontal.
 * @returns {{groupTabs:boolean,verticalTabs:boolean,rememberTabs:boolean,backgroundTabs:boolean}} Layout choices shared by all windows.
 */
export function usePwaPreferences() {
  const groupTabs = useSyncExternalStore(
    subscribe,
    () => storage.getBool('app_groupTabs') !== false,
  );
  const verticalTabs = useSyncExternalStore(
    subscribe,
    () => storage.getBool('app_verticalTabs') === true,
  );
  const rememberTabs = useSyncExternalStore(
    subscribe,
    () => storage.getBool('app_rememberTabs') !== false,
  );
  const backgroundTabs = useSyncExternalStore(
    subscribe,
    () => storage.getBool('app_backgroundTabs') !== false,
  );
  return { backgroundTabs, groupTabs, verticalTabs, rememberTabs };
}

/** Save one layout choice and refresh the current document.
 * @param {'groupTabs'|'verticalTabs'|'rememberTabs'|'backgroundTabs'} key - Layout option being edited.
 * @param {boolean} value - Whether the option is enabled.
 */
export function setPwaPreference(key, value) {
  storage.setBool('app_' + key, value);
  if (key === 'rememberTabs' && !value) forgetSession();
  window.dispatchEvent(new Event('pwaPreferences'));
}

/** Observe the optional copy-only restriction on external context menu links. */
export function useAppOnlyMenu() {
  return useSyncExternalStore(subscribe, () => storage.getBool('app_onlyMenu') === true);
}

/** Keep external link copying available while hiding external navigation.
 * @param {boolean} value - Whether to limit menu navigation to the app.
 */
export function setAppOnlyMenu(value) {
  storage.setBool('app_onlyMenu', value);
  window.dispatchEvent(new Event('pwaPreferences'));
}
