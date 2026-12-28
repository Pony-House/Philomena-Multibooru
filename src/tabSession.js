import { storage } from './storage.js';
import { boardPath } from './boardLinks.js';

const key = 'app_tabSession';

/** Keep only supported app routes. Never pass stored absolute URLs to an iframe.
 * @param {unknown} path - Current or persisted route.
 * @returns {string} Internal path with supported search parameters, or Home.
 */
function route(path) {
  if (typeof path !== 'string' || !/^\/(?!\/)/.test(path) || /[\\\u0000-\u001f]/.test(path))
    return '/';
  try {
    const url = new URL(path, location.origin);
    if (url.origin !== location.origin) return '/';
    if (/^\/[^/]+\/(?:images\/\d+|profiles\/[^/]+)$/.test(url.pathname)) return url.pathname;
    return boardPath(url.href, [], true) ?? '/';
  } catch {
    return '/';
  }
}

/** Rebuild session IDs in visual order, preserving a direct launch link when supplied.
 * @param {string} launch - Route that opened this window.
 * @param {boolean} enabled - Whether to restore the saved session.
 * @param {boolean} [first=true] - Allow shared restoration only without another standalone window.
 * @returns {{paths:string[],layout:number[][],collapsed:boolean[],active:number,split:number}} Initial routes and pane assignments.
 */
export function restoreSession(launch, enabled, first = true) {
  const fresh = { paths: [launch], layout: [[0]], collapsed: [false], active: 0, split: -1 };
  if (!enabled) return fresh;
  try {
    const navigation = performance.getEntriesByType('navigation')[0];
    const reload = navigation && 'type' in navigation && navigation.type === 'reload';
    const own = reload ? sessionStorage.getItem(key) : null;
    const saved = JSON.parse(own ?? (first ? storage.snapshot(key) : null) ?? 'null');
    if (!Array.isArray(saved?.groups) || !saved.groups.length) return fresh;
    const paths = /** Validated local paths. @type {string[]} - Indexed by new session ID. */ ([]);
    const layout = /** Ordered groups. @type {number[][]} - Nonempty lists of session IDs. */ ([]);
    for (const group of saved.groups) {
      if (!Array.isArray(group) || !group.length) return fresh;
      layout.push(group.map((path) => paths.push(route(path)) - 1));
    }
    /** Check a persisted pane.
     * @param {number} id - Possible index into the restored routes.
     */
    const valid = (id) => Number.isInteger(id) && id >= 0 && id < paths.length;
    let active = valid(saved.active) ? saved.active : 0;
    let split = valid(saved.split) && saved.split !== active ? saved.split : -1;
    if (launch !== '/' && paths[active] !== launch) {
      const index = paths.indexOf(launch);
      if (index >= 0 && index === split) split = active;
      active = index >= 0 ? index : paths.push(launch) - 1;
      if (index < 0) layout.push([active]);
    }
    const collapsed = layout.map(
      (group, index) =>
        group.length > 1 && Array.isArray(saved.collapsed) && saved.collapsed[index] === true,
    );
    return { paths, layout, collapsed, active, split };
  } catch {
    return fresh;
  }
}

/** Save only local routes and layout, or forget the session when disabled.
 * @param {boolean} enabled - Whether persistence is enabled.
 * @param {number[][]} layout - Ordered groups of live IDs.
 * @param {{id:number,path:string}[]} tabs - Pages in creation order.
 * @param {number} active - Selected session ID.
 * @param {number} split - Other visible session ID or -1.
 * @param {boolean[]} collapsed - Whether each group in layout order is folded.
 * @param {boolean} [publish=true] - Skip the shared write for a new secondary window’s initial page.
 */
export function saveSession(enabled, layout, tabs, active, split, collapsed, publish = true) {
  try {
    if (!enabled) {
      forgetSession();
      return;
    }
    const paths = new Map(tabs.map((item) => [item.id, route(item.path)]));
    const order = layout.flat();
    const groups = layout.map((group) => group.map((id) => paths.get(id)));
    const record = {
      groups,
      collapsed,
      active: order.indexOf(active),
      split: order.indexOf(split),
    };
    const snapshot = JSON.stringify(record);
    if (publish && storage.snapshot(key) !== snapshot) storage.save(key, record);
    sessionStorage.setItem(key, snapshot);
  } catch {
    /* A full storage quota must not interrupt navigation. */
  }
}

/** Remove saved routes immediately, including when Settings runs outside standalone mode. */
export function forgetSession() {
  storage.removeItem(key);
  sessionStorage.removeItem(key);
}
