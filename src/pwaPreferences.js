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
    () => localStorage.getItem('app_groupTabs') !== 'false',
  );
  const verticalTabs = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem('app_verticalTabs') === 'true',
  );
  const rememberTabs = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem('app_rememberTabs') !== 'false',
  );
  const backgroundTabs = useSyncExternalStore(subscribe, () => localStorage.getItem('app_backgroundTabs') !== 'false');
 return { backgroundTabs, groupTabs, verticalTabs, rememberTabs };
}

/** Save one layout choice and refresh the current document.
 * @param {'groupTabs'|'verticalTabs'|'rememberTabs'|'backgroundTabs'} key - Layout option being edited.
 * @param {boolean} value - Whether the option is enabled.
 */
export function setPwaPreference(key, value) {
  localStorage.setItem('app_' + key, String(value));
  if (key === 'rememberTabs' && !value) forgetSession();
  window.dispatchEvent(new Event('pwaPreferences'));
}

/** Observe the optional copy-only restriction on external context menu links. */
export function useAppOnlyMenu() {
  return useSyncExternalStore(subscribe, () => localStorage.getItem('app_onlyMenu') === 'true');
}

/** Keep external link copying available while hiding external navigation.
 * @param {boolean} value - Whether to limit menu navigation to the app.
 */
export function setAppOnlyMenu(value) {
  localStorage.setItem('app_onlyMenu', String(value));
  window.dispatchEvent(new Event('pwaPreferences'));
}
