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
 * @returns {{groupTabs:boolean,verticalTabs:boolean}} Layout choices shared by all windows.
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
  return { groupTabs, verticalTabs };
}

/** Save one layout choice and refresh the current document.
 * @param {'groupTabs'|'verticalTabs'} key - Layout option being edited.
 * @param {boolean} value - Whether the option is enabled.
 */
export function setPwaPreference(key, value) {
  localStorage.setItem('app_' + key, String(value));
  window.dispatchEvent(new Event('pwaPreferences'));
}
