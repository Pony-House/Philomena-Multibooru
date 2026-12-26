import { registerPwaWindow } from './pwaWindows.js';
import { restoreSession, saveSession } from './tabSession.js';
import { Modal } from 'bootstrap/dist/js/bootstrap.bundle.min.js';
import { usePwaPreferences } from './pwaPreferences.js';
import { moveTab } from './tabLayout.js';
import { PwaTabList } from './PwaTabList.jsx';
import { useWindowMemory } from './windowMemory.js';
import { routeTitle, siteTitle } from './pageTitle.js';
import { ErrorPage } from './components/errors/404.jsx';
import {
  events as offlineEvents,
  downloadsChanged,
  changes,
  library,
  exportOffline,
} from './services/offline.js';
import { useTheme } from './services/theme.js';
import { notifyScanError } from './services/notify.js';
import { ToolbarScan } from './components/home/NotificationsMode.jsx';
import { dbConnection, initDatabase } from './db/connection.js';
import { getActiveAccounts } from './services/api/System.js';
import { getImageMemory } from './services/imageMemory.js';
import { address, boardPath } from './boardLinks.js';
import { shell, connectTab } from './tabEvents.js';
import {
  useCallback,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { swManager } from './sw/browser/sw.mjs';
import { useLanguage } from './i18n.js';

/**
 * Subscribe to display changes even when the app launches in a browser tab.
 * @param {() => void} update - Ask React to read the current display mode.
 * @returns {() => void} Removes the manager listener.
 */
function subscribe(update) {
  swManager.on('sw:DisplayModeChanged', update);
  return () => {
    swManager.off('sw:DisplayModeChanged', update);
  };
}

const standalone = () => window === window.parent && swManager.displayMode === 'standalone';
const currentPath = () => location.pathname + location.search;
/** Open local image and profile links inside the installed shell.
 * @param {string} url - Browser destination.
 * @param {string} board - Source board base URL used for the public address.
 * @param {string} [tabUrl] - Equivalent local route for a board page in standalone mode.
 */
export function openTab(url, board, tabUrl = url) {
  const target = new URL(tabUrl, location.href);
  if (
    shell &&
    target.origin === location.origin &&
    /^\/[^/]+\/(images|profiles)\/[^/]+$/.test(target.pathname)
  ) {
    const path = boardPath(target.href, [board]);
    if (path) shell.winEmit('add', { path, address: address(path, [board]) });
    else window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
/** Use independent app documents only in the top-level installed window.
 * @param {{children:import('react').ReactNode}} props - Ordinary browser or nested app.
 */
export default function PwaTabs({ children }) {
  const installed = useSyncExternalStore(subscribe, standalone);
  useLayoutEffect(() => {
    if (shell) return bindRefresh(() => shell?.winEmit('refresh-tab', null));
  }, []);
  useEffect(() => {
    if (window !== window.parent) return;
    swManager.onApi('probe', () => ({ installed }));
    return () => {
      swManager.offApi('probe');
    };
  }, [installed]);
  return installed ? <InstalledWindow /> : children;
}
/** Keep ordinary browser documents and nested frames out of session detection. */
function InstalledWindow() {
  const [first, setFirst] = useState(
    /** Launch status. @type {boolean|null} - Null until the window check finishes. */ (null),
  );
  useEffect(() => {
    let release = registerPwaWindow(setFirst);
    const hide = () => release();
    /** Rejoin after a back/forward cache restore without mounting a different session.
     * @param {PageTransitionEvent} event - Document restoration details.
     */
    function resume(event) {
      if (event.persisted)
        release = registerPwaWindow((first) => setFirst((previous) => previous ?? first));
    }
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', resume);
    return () => {
      hide();
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', resume);
    };
  }, []);
  return first === null ? null : <TabStrip first={first} />;
}
/** Initialize a tab without sharing the page's JS context.
 * @param {number} id - Stable session ID.
 * @param {string} path - Local route.
 */
const tab = (id, path) => ({
  id,
  path,
  entries: [{ path }],
  cursor: 0,
  dormant: false,
  ready: false,
  title: routeTitle(path),
  address: new URL(path, location.origin).href,
  rejectedAddress: '',
  queuedPath: '',
  submittedAddress: '',
  forbidden: false,
  scan: false,
  scannerReady: false,
  bytes: 0,
});
/** Start a dormant frame at the requested destination without fetching its previous page.
 * @param {ReturnType<typeof tab>} item - Target session, including its navigation history.
 * @param {string} path - Validated local destination.
 * @param {string} submittedAddress - Address to display until the frame reports its page.
 * @returns {ReturnType<typeof tab>} Activated tab or pending navigation for an existing frame.
 */
function submitRoute(item, path, submittedAddress) {
  return {
    ...item,
    dormant: false,
    forbidden: false,
    rejectedAddress: '',
    submittedAddress,
    ...(item.dormant
      ? { path, title: routeTitle(path), address: submittedAddress }
      : { queuedPath: path }),
  };
}

/** Route F5 through the toolbar even when focus is inside a tab document.
 * @param {() => void} refresh - Reload the selected app page or activate its dormant tab.
 * @returns {() => void} Remove the shortcut when the PWA shell unmounts.
 */
function bindRefresh(refresh) {
  /** Suppress browser reload and ignore auto-repeat.
   * @param {KeyboardEvent} event - Key pressed in the shell or a child document.
   */
  function keydown(event) {
    if (event.key !== 'F5') return;
    event.preventDefault();
    if (!event.repeat) refresh();
  }
  window.addEventListener('keydown', keydown, true);
  return () => window.removeEventListener('keydown', keydown, true);
}

/** Download history rows.
 * @typedef {{path:string,saved:number,bytes:number,item?:import('./services/offline.js').Entry}} Download - Public board URL, completion time in milliseconds, file length and current OPFS copy if retained.
 */
/** Mount the session once, before starting any frame requests.
 * @param {{first:boolean}} props - Whether this is the first open PWA window.
 */
function TabStrip({ first }) {
  useTheme();
  const { t } = useLanguage();
  const { groupTabs, verticalTabs, backgroundTabs, rememberTabs } = usePwaPreferences();
  const [initial] = useState(() => restoreSession(currentPath(), rememberTabs, first));
  const next = useRef(initial.paths.length);
  const [tabs, setTabs] = useState(() =>
    initial.paths.map((path, id) => ({ ...tab(id, path), dormant: true })),
  );
  const [{ layout, collapsed }, setGroups] = useState({
    layout: initial.layout,
    collapsed: initial.collapsed,
  });
  const setLayout = useCallback(
    /** Keep a folded group identifiable after reordering or closing its first tab.
     * @param {(layout:number[][])=>number[][]} change - Operation on the ordered tab IDs.
     */
    (change) =>
      setGroups((previous) => {
        const layout = change(previous.layout);
        const folded = new Set(
          previous.layout.flatMap((group, index) => (previous.collapsed[index] ? group : [])),
        );
        // A lone remaining member becomes an independent tab.
        const collapsed = layout.map((group) => group.filter((id) => folded.has(id)).length >= 2);
        return { layout, collapsed };
      }),
    [],
  );
  /** Toggle only the controls, leaving the live panes and their selection intact.
   * @param {number} index - Group position in the current layout.
   */
  function toggleGroup(index) {
    setGroups((previous) => ({
      ...previous,
      collapsed: previous.collapsed.map((value, i) => (i === index ? !value : value)),
    }));
  }
  const [active, select] = useState(initial.active);
  const [split, pin] = useState(initial.split);
  // Avoid rewriting another window’s session when only titles or memory reports change.
  const lastSession = useRef('');
  useLayoutEffect(() => {
    const nextSession = rememberTabs
      ? JSON.stringify([layout, collapsed, tabs.map((item) => item.path), active, split])
      : 'off';
    if (nextSession === lastSession.current) return;
    const publish = first || lastSession.current !== '';
    lastSession.current = nextSession;
    saveSession(rememberTabs, layout, tabs, active, split, collapsed, publish);
  }, [rememberTabs, layout, collapsed, tabs, active, split, first]);
  const [panel, show] = useState('');
  const [draft, setDraft] = useState(
    /** Address being edited. @type {string|null} - Null follows the active page. */ (null),
  );
  useLayoutEffect(() => setDraft(null), [active]);
  const [reload, setReload] = useState(() => getImageMemory().reloadTabs);
  const [downloadPulse, setDownloadPulse] = useState(0);
  const [downloadError, setDownloadError] = useState(false);
  const [downloads, setDownloads] = useState(
    /** History snapshot. @type {Download[]} - Newest saves first. */ ([]),
  );
  const ready = useRef(
    /** Shared initialization. @type {Promise<void>|null} - Shell database readiness. */ (null),
  );
  const frames = useRef(
    /** Mounted tab channels. @type {TabChannels} - Connection per session ID. */ (new Map()),
  );

  const modal = useRef(
    /** Bootstrap panel. @type {HTMLDivElement|null} - Shared modal root. */ (null),
  );
  const hide = () => {
    if (modal.current) Modal.getInstance(modal.current)?.hide();
  };
  useEffect(() => {
    const element = modal.current;
    if (!element) return;
    const instance = Modal.getOrCreateInstance(element);
    /** Restore the opener after Bootstrap removes the backdrop and focus trap. */
    const hidden = () => {
      show('');
      opener?.focus();
    };
    let opener =
      /** Focus target. @type {HTMLElement|null} - Toolbar button that opened the panel. */ (null);
    const opening = () => {
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    };
    const shown = () =>
      element.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
    element.addEventListener('show.bs.modal', opening);
    element.addEventListener('hidden.bs.modal', hidden);
    element.addEventListener('shown.bs.modal', shown);
    return () => {
      element.removeEventListener('show.bs.modal', opening);
      element.removeEventListener('hidden.bs.modal', hidden);
      element.removeEventListener('shown.bs.modal', shown);
      instance.dispose();
    };
  }, []);
  useEffect(() => {
    if (panel && modal.current) Modal.getOrCreateInstance(modal.current).show();
  }, [panel]);
  // Recreated frames must report their first resolved route before accepting navigation.
  useEffect(() => {
    if (reload)
      setTabs((list) =>
        list.map((item) =>
          item.id === active || item.id === split
            ? item
            : { ...item, ready: false, scan: false, scannerReady: false, bytes: 0 },
        ),
      );
  }, [reload, active, split]);
  const [starting, setStarting] = useState(false);
  const [scan, setScan] = useState(
    /** Toolbar scan snapshot. @type {{accounts:import('./services/api/System.js').Account[],visibleBoorus:string[]}|null} - Boards selected at startup, or null when idle. */ (
      null
    ),
  );
  const scanningTab =
    tabs.find((tab) => tab.scan && tab.scannerReady && tab.id === active) ??
    tabs.find((tab) => tab.scan && tab.scannerReady);
  const scanning = !!scan || !!scanningTab;

  const displayTabs = tabs.map((item) =>
    item.forbidden ? { ...item, title: '403 · ' + t('forbidden') + ' - ' + siteTitle } : item,
  );
  const current = displayTabs.find((item) => item.id === active) ?? tabs[0];
  /** Give the selected pane the toolbar without moving either document.
   * @param {number} id - Tab selected by pointer, keyboard or tab strip.
   */
  function choose(id) {
    if (tabs.some((item) => item.id === id && item.dormant && !item.forbidden))
      setTabs((list) => list.map((item) => (item.id === id ? { ...item, dormant: false } : item)));
    if (id === split) pin(active);
    select(id);
  }
  /** Reload only the selected document, or mount it on its first refresh. */
  function refreshTab() {
    if (current.forbidden) return;
    if (current.dormant) choose(active);
    else if (current.ready) frames.current.get(active)?.winEmit('reload', null);
  }
  useLayoutEffect(() => bindRefresh(refreshTab));

  /** Replay one tab's route through its router, preserving other panes' positions.
   * @param {ReturnType<typeof tab>} item - Tab requesting navigation.
   * @param {number} delta - Negative for Back, positive for Forward.
   */
  function travel(item, delta) {
    if (item.forbidden) {
      setTabs((list) => list.map((x) => (x.id === item.id ? { ...x, forbidden: false } : x)));
      return;
    }
    const cursor = item.cursor + delta;
    const destination = item.entries[cursor];
    const target = frames.current.get(item.id);
    if (!item.ready || !destination || !target) return;
    setTabs((list) =>
      list.map((x) =>
        x.id === item.id
          ? {
              ...x,
              cursor,
              path: destination.path,
              title: routeTitle(destination.path),
              ready: false,
            }
          : x,
      ),
    );
    target.winEmit('navigate', destination);
  }
  /** Insert a single tab beside its opener and preserve independent groups for batch copies.
   * @param {number[][]} incoming - New tab IDs in visual order.
   */
  function insertTabs(incoming) {
    setLayout((layout) => {
      const index = layout.findIndex((group) => group.includes(active));
      const group = layout[index];
      if (!group) return [...layout, ...incoming];
      const next = layout.slice();
      if (group.length > 1 && incoming.flat().length === 1) {
        next[index] = group.slice();
        next[index].splice(group.indexOf(active) + 1, 0, incoming[0][0]);
      } else next.splice(index + 1, 0, ...incoming);
      return next;
    });
  }
  /** Mount an additional destination.
   * @param {string} [path] - Local destination, defaulting to Home.
   * @param {string} [publicUrl] - Board address to display while the frame loads.
   * @param {boolean} [activate] - Override background opening when replacing the last tab or creating a split.
   */
  function add(
    path = '/',
    publicUrl = new URL(path, location.origin).href,
    activate = !backgroundTabs,
  ) {
    const id = next.current++;
    setTabs((list) => [...list, { ...tab(id, path), address: publicUrl }]);
    insertTabs([[id]]);
    if (activate) select(id);
    hide();
  }
  useEffect(() => {
    ready.current ??= initDatabase();
    const storage = () => setReload(getImageMemory().reloadTabs);
    window.addEventListener('storage', storage);
    return () => window.removeEventListener('storage', storage);
  }, []);
  useEffect(() => {
    document.title = current.title;
    if (current.path !== currentPath() && /^\/(?![\/\\])/.test(current.path))
      history.replaceState(null, '', current.path);
    document.querySelector('.tabs-bar [aria-current]')?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }, [current.path, current.title, active, groupTabs, verticalTabs]);
  useLayoutEffect(() => {
    const cleanups = tabs.map((item) => {
      const channel = frames.current.get(item.id);
      if (!channel) return;
      /** Open a local route from a menu or notification.
       * @param {{path:string,address?:string,focus?:boolean}} request - App route and optional window focus request.
       */
      function open({ path, address, focus }) {
        if (!/^\/(?![\/\\])/.test(path)) return;
        if (focus) window.focus();
        add(path, address);
      }
      const choosePane = () => {
        if (item.id === split) choose(item.id);
      };
      const back = () => {
        let destination = item.cursor - 1;
        while (
          destination >= 0 &&
          item.entries[destination].path.split('?')[0] === item.path.split('?')[0]
        )
          destination--;
        if (destination >= 0) travel(item, destination - item.cursor);
        else channel?.winEmit('navigate', { path: '/' });
      };
      /** Patch only the tab that owns this channel.
       * @param {Partial<ReturnType<typeof tab>>} fields - Changed display or loading state.
       */
      const update = (fields) =>
        setTabs((list) => list.map((x) => (x.id === item.id ? { ...x, ...fields } : x)));
      /** Show the destination while its board request is pending.
       * @param {{title:string}|null} data - Provisional title, absent with older frames.
       */
      const loading = (data) => update({ ready: false, title: data?.title || item.title });
      /** Record resolved routes while preserving the cursor during history traversal.
       * @param {{path:string,title:string,address:string}} data - Local route, title and public address.
       */
      const page = (data) =>
        setTabs((list) =>
          list.map((x) => {
            if (x.id !== item.id) return x;
            const entry = { path: data.path };
            const same = x.entries[x.cursor].path === data.path;
            const entries = same ? x.entries : [...x.entries.slice(0, x.cursor + 1), entry];
            return {
              ...x,
              entries,
              cursor: same ? x.cursor : entries.length - 1,
              ready: true,
              path: data.path,
              address: data.address,
              title: data.title.trim() || routeTitle(data.path),
              submittedAddress: x.queuedPath ? x.submittedAddress : '',
            };
          }),
        );
      /** Report current memory usage.
       * @param {number} bytes - Cached file bytes in this tab.
       */
      const memory = (bytes) => {
        update({ bytes });
      };
      /** Track scans started from an open Notifications page.
       * @param {{available:boolean,active:boolean}} status - Scanner control and session state.
       */
      const scanner = ({ available, active }) => update({ scan: active, scannerReady: available });
      const handlers = {
        add: open,
        'select-pane': choosePane,
        'refresh-tab': refreshTab,
        'tab-back': back,
        'offline-save-start': () => setDownloadPulse((value) => value + 1),
        routing: loading,
        unloading: () => update({ ready: false, bytes: 0, scan: false, scannerReady: false }),
        page,
        memory,
        scanner,
      };
      for (const [name, handle] of Object.entries(handlers)) channel.on('win:' + name, handle);
      return () => {
        for (const [name, handle] of Object.entries(handlers)) channel.off('win:' + name, handle);
      };
    });
    return () => cleanups.forEach((cleanup) => cleanup?.());
  });
  useEffect(() => {
    const activate = () => add();

    swManager.on('open-home', activate);
    return () => {
      swManager.off('open-home', activate);
    };
  });
  // A new frame registers its router asynchronously. Hold submissions until it acknowledges a page.
  useEffect(() => {
    for (const item of tabs) {
      if (!item.ready || !item.queuedPath) continue;
      const channel = frames.current.get(item.id);
      if (!channel) continue;
      setTabs((list) =>
        list.map((tab) => (tab.id === item.id ? { ...tab, queuedPath: '', ready: false } : tab)),
      );
      if (item.queuedPath === item.path) channel.winEmit('reload', null);
      else channel.winEmit('navigate', { path: item.queuedPath });
    }
  }, [tabs]);
  const displayedAddress = current.forbidden
    ? current.rejectedAddress
    : current.submittedAddress || current.address;
  useEffect(() => {
    if (panel !== 'downloads') {
      setDownloads((previous) => (previous.length ? [] : previous));
      return;
    }
    let revision = 0;
    setDownloadError(false);
    const refresh = async () => {
      const current = ++revision;
      try {
        await ready.current;
        const [records, index] = await Promise.all([
          dbConnection.select({ from: 'Downloads', order: { by: 'saved', type: 'desc' } }),
          library().catch(() => null),
        ]);
        if (current !== revision) return;
        const copies = new Map(index?.items.map((item) => [item.key, item]));
        setDownloads(records.map((row) => ({ ...row, item: copies.get(row.path) })));
      } catch {
        if (current === revision) setDownloadError(true);
      }
    };
    /** File removal leaves the historical record but disables its export button.
     * @param {MessageEvent} event - Library or history update from an app frame.
     */
    const changed = (event) => {
      if (event.data !== 'downloads') void refresh();
    };
    changes?.addEventListener('message', changed);
    offlineEvents.addEventListener('downloads', refresh);
    void refresh();
    return () => {
      revision++;
      changes?.removeEventListener('message', changed);
      offlineEvents.removeEventListener('downloads', refresh);
    };
  }, [panel]);
  async function toggleScan() {
    if (scan) {
      setScan(null);
      return;
    }
    if (scanningTab) {
      frames.current.get(scanningTab.id)?.winEmit('toggle-scan', null);
      return;
    }
    if (!window.Notification) return notifyScanError(t('unavailableNotifications'));
    setStarting(true);
    try {
      const permission =
        Notification.permission === 'default'
          ? await Notification.requestPermission()
          : Notification.permission;
      if (permission !== 'granted') return notifyScanError(t('deniedNotifications'));
      await ready.current;
      const accounts = await getActiveAccounts();
      const visibleBoorus = JSON.parse(localStorage.getItem('app_visibleBoorus') || '[]');
      if (
        !Array.isArray(visibleBoorus) ||
        !accounts.some((a) => visibleBoorus.includes(a.booruUrl))
      )
        return notifyScanError(t('activeBoard'));
      setScan({ accounts, visibleBoorus });
    } catch {
      notifyScanError(t('scanError'));
    } finally {
      setStarting(false);
    }
  }
  const overview = panel === 'pwaTabs';
  const byId = new Map(displayTabs.map((item) => [item.id, item]));
  const order = layout.flat();
  const groups = (groupTabs ? layout : order.map((id) => [id]))
    .map((ids) => ids.flatMap((id) => byId.get(id) ?? []))
    .filter((items) => items.length);
  const move = useCallback(
    /** Apply the drop to the visual order, keeping iframe nodes mounted in creation order.
     * @param {number} id - Dragged tab.
     * @param {number} target - Tab under the pointer.
     * @param {import('./tabLayout.js').DropZone} zone - Edge or center of the target.
     * @param {boolean} wholeGroup - Move every member together.
     */
    (id, target, zone, wholeGroup) =>
      setLayout((previous) =>
        moveTab(
          groupTabs ? previous : previous.flat().map((value) => [value]),
          id,
          target,
          zone,
          wholeGroup,
        ),
      ),
    [groupTabs],
  );
  /** Release all members of a group in place.
   * @param {number} id - First tab in the group to dissolve.
   */
  function ungroup(id) {
    setLayout((previous) =>
      previous.flatMap((group) => (group[0] === id ? group.map((tab) => [tab]) : [group])),
    );
  }
  /** Close the selection atomically so neither pane can point at a removed tab.
   * @param {number[]} ids - Session IDs to remove in this window.
   */
  function closeTabs(ids) {
    const removed = new Set(ids);
    const remaining = order.filter((id) => !removed.has(id));
    if (!remaining.length) add('/', undefined, true);
    else if (removed.has(active)) {
      const neighbor =
        order.slice(order.indexOf(active) + 1).find((id) => !removed.has(id)) ??
        remaining[remaining.length - 1];
      select(neighbor);
      if (neighbor === split) pin(-1);
    }
    if (removed.has(split)) pin(-1);
    setTabs((list) => list.filter((item) => !removed.has(item.id)));
    setLayout((previous) =>
      previous
        .map((group) => group.filter((id) => !removed.has(id)))
        .filter((group) => group.length),
    );
  }
  /** Duplicate current routes in visual order with independent documents and fresh history.
   * @param {number[]} ids - Selected sessions, including any complete groups.
   */
  function duplicate(ids) {
    const selected = new Set(ids);
    const copies = groups
      .map((group) =>
        group
          .filter((item) => selected.has(item.id))
          .map((item) => ({
            ...tab(next.current++, item.path),
            address: item.address,
            forbidden: item.forbidden,
            rejectedAddress: item.rejectedAddress,
          })),
      )
      .filter((group) => group.length);
    if (!copies.length) return;
    setTabs((list) => [...list, ...copies.flat()]);
    insertTabs(copies.map((group) => group.map((item) => item.id)));
    if (!backgroundTabs) select(copies[0][0].id);
    hide();
  }
  const listProps = {
    groups,
    collapsed,
    toggleGroup,
    grouping: groupTabs,
    move,
    ungroup,
    active,
    split,
    vertical: verticalTabs,
    close: closeTabs,
    duplicate,
  };
  const tasks = panel === 'tasks';
  useEffect(() => {
    if (!tasks) return;
    const refresh = () => {
      for (const channel of frames.current.values()) channel.winEmit('request-memory', null);
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [tasks]);
  const panes = displayTabs.filter(
    (item) => !item.dormant && (!reload || item.id === active || item.id === split),
  );
  const frameBytes = tabs.reduce(
    (sum, item) => sum + (reload && item.id !== active && item.id !== split ? 0 : item.bytes),
    0,
  );
  const memory = useWindowMemory(frameBytes, tasks);
  const total = tasks
    ? memory.local + memory.other
    : downloads.reduce((sum, row) => sum + row.bytes, 0);
  return (
    <main className="pwa-shell d-flex flex-column">
      {scan && (
        <ToolbarScan
          {...scan}
          onGoHome={() => add()}
          onStop={() => setScan((current) => (current === scan ? null : current))}
        />
      )}
      <div
        className={
          'pwa-workspace d-flex flex-column flex-grow-1 ' +
          (verticalTabs ? 'flex-md-row pwa-vertical' : '')
        }
      >
        <nav
          className="pwa-tabs tabs-bar navbar flex-nowrap px-2 py-1 gap-2"
          aria-label={t('pwaTabs')}
        >
          <div className="desktop-tabs d-none d-md-flex align-items-center gap-2">
            <PwaTabList {...listProps} choose={choose} />
            <button
              className="btn btn-sm"
              title={t('newTab')}
              aria-label={t('newTab')}
              onClick={() => add()}
            >
              <i className="fa-solid fa-plus" />
            </button>
          </div>
          <div className="d-flex d-md-none align-items-center gap-2 w-100">
            <span className="text-truncate flex-grow-1">{current.title}</span>
            <button
              className="btn btn-sm"
              title={t('newTab')}
              aria-label={t('newTab')}
              onClick={() => add()}
            >
              <i className="fa-solid fa-plus" />
            </button>
            <button
              className="btn btn-sm tab-count"
              title={t('pwaTabs')}
              aria-label={t('pwaTabs') + ' (' + tabs.length + ')'}
              aria-haspopup="dialog"
              onClick={() => show('pwaTabs')}
            >
              {tabs.length}
            </button>
          </div>
          {verticalTabs && <TabResizeHandle />}
        </nav>
        <div className="pwa-browser d-flex flex-column flex-grow-1">
          <form
            className="pwa-tabs search-bar navbar flex-nowrap gap-2 px-2 py-1"
            onSubmit={async (e) => {
              e.preventDefault();
              const input = (draft ?? displayedAddress).trim();
              setDraft(null);
              const id = current.id;
              await ready.current;
              const boards = (await getActiveAccounts()).map((a) => a.booruUrl);
              const destination = boardPath(input, boards, true);
              const path =
                destination &&
                input === current.address &&
                !current.forbidden &&
                (address(current.path, boards) === input ||
                  /^\/[^/]+\/profiles\//.test(current.path))
                  ? current.path
                  : destination;
              if (!path) {
                // Never put credentials or arbitrary query parameters in a blocked tab's state.
                const rejectedAddress = input
                  .split(/[?#]/)[0]
                  .replace(/^[^/]*:\/\/[^/]*@/, '')
                  .replace(/^[^/]*@/, '');

                setTabs((list) =>
                  list.map((tab) =>
                    tab.id === id
                      ? {
                          ...tab,
                          forbidden: true,
                          rejectedAddress,
                          queuedPath: '',
                          submittedAddress: '',
                        }
                      : tab,
                  ),
                );
                return;
              }
              const submittedAddress =
                path === current.path && input === current.address ? input : address(path, boards);

              setTabs((list) =>
                list.map((tab) => (tab.id === id ? submitRoute(tab, path, submittedAddress) : tab)),
              );
            }}
          >
            <button
              className="btn btn-sm fw-bold"
              type="button"
              title={t('back')}
              aria-label={t('back')}
              disabled={!current.forbidden && (!current.ready || current.cursor === 0)}
              onClick={() => travel(current, -1)}
            >
              <i className="fa-solid fa-arrow-left" aria-hidden="true" />
            </button>
            <button
              className="btn btn-sm fw-bold"
              type="button"
              title={t('next')}
              aria-label={t('next')}
              disabled={
                current.forbidden || !current.ready || current.cursor >= current.entries.length - 1
              }
              onClick={() => travel(current, 1)}
            >
              <i className="fa-solid fa-arrow-right" aria-hidden="true" />
            </button>
            <button
              className="btn btn-sm fw-bold"
              type="button"
              title={t('refresh')}
              aria-label={t('refresh')}
              disabled={current.forbidden || (!current.dormant && !current.ready)}
              onClick={refreshTab}
            >
              <i className="fa-solid fa-rotate-right" aria-hidden="true" />
            </button>
            <input
              className="form-control form-control-sm flex-grow-1"
              style={{ minWidth: 0 }}
              name="address"
              aria-label="URL"
              value={draft ?? displayedAddress}
              onChange={(event) => setDraft(event.currentTarget.value)}
              onBlur={() => setDraft(null)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              inputMode="url"
              onKeyDown={(event) => {
                if (event.key === 'Escape') setDraft(null);
              }}
            />
            <button
              type="button"
              className="btn btn-sm"
              title={t('splitView')}
              aria-label={t('splitView')}
              aria-pressed={split >= 0}
              onClick={() => {
                if (split >= 0) pin(-1);
                else if (tabs.length === 1) {
                  pin(active);
                  add('/', undefined, true);
                } else pin(order.find((id) => id !== active) ?? -1);
              }}
            >
              <i className="fa-solid fa-table-columns" />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              title={t('tasks')}
              aria-label={t('tasks')}
              aria-haspopup="dialog"
              onClick={() => show('tasks')}
            >
              <i className="fa-solid fa-microchip" />
            </button>
            <button
              type="button"
              className="btn btn-sm position-relative"
              title={t('downloads')}
              aria-label={t('downloads')}
              aria-haspopup="dialog"
              onClick={() => show('downloads')}
            >
              <i className="fa-solid fa-download" />
              {downloadPulse > 0 && (
                <i
                  key={downloadPulse}
                  className="fa-solid fa-circle-arrow-down save-pulse"
                  aria-hidden="true"
                />
              )}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              title={t('notifications')}
              aria-label={t(scanning ? 'stopScan' : 'startScan')}
              aria-pressed={scanning}
              disabled={starting}
              onClick={toggleScan}
            >
              <i
                className={
                  starting
                    ? 'fa-solid fa-spinner fa-spin'
                    : scanning
                      ? 'fa-solid fa-bell'
                      : 'fa-solid fa-bell-slash'
                }
              />
            </button>
          </form>
          <div
            ref={modal}
            className="modal fade pwa-modal"
            tabIndex={-1}
            aria-labelledby="panel-title"
          >
            <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable">
              {panel && (
                <div className="modal-content pwa-dialog">
                  <header className="modal-header">
                    <i
                      className={
                        overview
                          ? 'fa-solid fa-layer-group'
                          : tasks
                            ? 'fa-solid fa-microchip'
                            : 'fa-solid fa-download'
                      }
                    />
                    <h2 className="modal-title" id="panel-title">
                      {t(overview ? 'pwaTabs' : tasks ? 'tasks' : 'downloads')}
                    </h2>
                    <span className="panel-count">
                      {overview ? tabs.length : tasks ? 1 + memory.count : downloads.length}
                    </span>
                    <button className="btn btn-sm" aria-label={t('close')} data-bs-dismiss="modal">
                      <i className="fa-solid fa-xmark" />
                    </button>
                  </header>
                  <div
                    className={'modal-body p-0 overflow-auto' + (overview ? ' tab-viewport' : '')}
                    tabIndex={0}
                  >
                    {overview && (
                      <PwaTabList
                        {...listProps}
                        mobile
                        choose={(id) => {
                          choose(id);
                          hide();
                        }}
                      />
                    )}
                    {tasks && (
                      <div className="panel-row">
                        <i className="fa-regular fa-window-maximize" />
                        <strong className="panel-details">{t('currentWindow')}</strong>
                        <span className="panel-size">{formatBytes(memory.local)}</span>
                      </div>
                    )}
                    {tasks &&
                      panes.map((row) => (
                        <button
                          key={row.id}
                          className="panel-row ps-5"
                          aria-current={active === row.id}
                          onClick={() => {
                            choose(row.id);
                            hide();
                          }}
                        >
                          <i className="fa-solid fa-table-columns" />
                          <span className="panel-details">
                            <strong className="text-truncate">{row.title}</strong>
                            <small className="text-truncate" dir="auto">
                              {row.address || row.path}
                            </small>
                          </span>
                          <span className="panel-size">
                            {formatBytes(row.bytes)}
                            <span className="panel-track">
                              <span
                                style={{
                                  width:
                                    (memory.local ? (100 * row.bytes) / memory.local : 0) + '%',
                                }}
                              />
                            </span>
                          </span>
                        </button>
                      ))}
                    {tasks && memory.count > 0 && (
                      <div className="panel-row">
                        <i className="fa-regular fa-window-restore" />
                        <strong className="panel-details">
                          {t('otherWindows')} ({memory.count})
                        </strong>
                        <span className="panel-size">{formatBytes(memory.other)}</span>
                      </div>
                    )}
                    {panel === 'downloads' && downloadError && (
                      <div className="alert alert-danger m-2" role="alert">
                        {t('offlineError')}
                      </div>
                    )}
                    {panel === 'downloads' &&
                      downloads.map((row, index) => (
                        <div key={index} className="panel-row download-row">
                          <i className="fa-regular fa-file-image" />
                          <span className="panel-details">
                            <strong className="text-truncate" title={row.path} dir="auto">
                              {row.path.replace(/^https?:\/\//, '')}
                            </strong>
                            <small>{new Date(row.saved).toLocaleString()}</small>
                          </span>
                          <span className="panel-size">{formatBytes(row.bytes)}</span>
                          <div className="d-flex">
                            <button
                              type="button"
                              disabled={!row.item}
                              title={row.item ? t('download') : t('imageLinkMissing')}
                              aria-label={t('download') + ' ' + row.path}
                              onClick={async () => {
                                if (!row.item) return;
                                setDownloadError(false);
                                try {
                                  await exportOffline(row.item);
                                } catch {
                                  setDownloadError(true);
                                }
                              }}
                            >
                              <i className="fa-solid fa-download" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              title={t('offlineTitle')}
                              aria-label={t('offlineTitle') + ' ' + row.path}
                              onClick={() => {
                                const path = '/settings?' + new URLSearchParams({ opfs: row.path });
                                setDraft(null);
                                setTabs((list) =>
                                  list.map((tab) =>
                                    tab.id === active
                                      ? submitRoute(tab, path, new URL(path, location.origin).href)
                                      : tab,
                                  ),
                                );
                                hide();
                              }}
                            >
                              <i className="fa-solid fa-folder-open" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    {panel === 'downloads' && !downloads.length && (
                      <div className="panel-empty">
                        <i className="fa-solid fa-inbox" />
                        {t('noDownloads')}
                      </div>
                    )}
                  </div>
                  <footer className="modal-footer">
                    {overview ? (
                      <button className="btn btn-sm" onClick={() => add()}>
                        <i className="fa-solid fa-plus me-2" />
                        {t('newTab')}
                      </button>
                    ) : (
                      <>
                        <strong>
                          {tasks ? (
                            <>
                              <i className="fa-solid fa-memory me-2" />
                              {t('allWindows')} ·{' '}
                            </>
                          ) : (
                            <i className="fa-solid fa-hard-drive me-2" />
                          )}
                          {formatBytes(total)}
                        </strong>
                        {!tasks && (
                          <button
                            className="clear-history"
                            disabled={!downloads.length}
                            onClick={async () => {
                              await dbConnection.clear('Downloads');
                              downloadsChanged();
                            }}
                          >
                            <i className="fa-solid fa-trash-can me-2" />
                            {t('clearHistory')}
                          </button>
                        )}
                      </>
                    )}
                  </footer>
                </div>
              )}
            </div>
          </div>
          <div className="pwa-panes d-flex flex-column flex-sm-row">
            {split >= 0 && <TabResizeHandle panes />}
            {displayTabs.map((item) => {
              const visible = item.id === active || item.id === split;
              if (!visible && reload) return null;
              return (
                <section
                  key={item.id}
                  className={split >= 0 && item.id === active ? 'pwa-selected-pane' : ''}
                  onPointerDown={item.dormant ? undefined : () => choose(item.id)}
                  hidden={!visible}
                >
                  {item.forbidden && (
                    <ErrorPage title="403" action={t('back')} onAction={() => travel(item, -1)}>
                      {t('forbidden')}
                    </ErrorPage>
                  )}
                  {item.dormant ? (
                    !item.forbidden &&
                    visible && (
                      <button
                        type="button"
                        className="btn w-100 h-100 d-flex flex-column align-items-center justify-content-center gap-3 p-4"
                        style={{ color: 'var(--app-text)', background: 'var(--app-bg)' }}
                        onClick={() => choose(item.id)}
                      >
                        <i className="fa-regular fa-moon fs-2 opacity-50" aria-hidden="true" />
                        <span className="text-truncate mw-100" title={item.title}>
                          {item.title}
                        </span>
                        <span className="btn btn-primary btn-sm">
                          <i className="fa-solid fa-play me-2" aria-hidden="true" />
                          {t('activateTab')}
                        </span>
                      </button>
                    )
                  ) : (
                    <TabFrame item={item} frames={frames} />
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}

/** One live connection for each mounted app document.
 * @typedef {Map<number,ReturnType<typeof connectTab>>} TabChannels - Channels by tab ID.
 */
/** Keep the iframe and its port stable when the tab title or route changes.
 * @param {{item:ReturnType<typeof tab>,frames:import('react').RefObject<TabChannels>}} props - Tab metadata and the shell's channel registry.
 */
function TabFrame({ item, frames }) {
  const { id } = item;
  const [initialPath] = useState(item.path);
  const ref = useRef(
    /** Mounted app. @type {HTMLIFrameElement|null} - Frame until unmount. */ (null),
  );
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    // Strict Mode replays the child effect without rebinding the parent listeners.
    const channel = frames.current.get(id) ?? connectTab(element);
    frames.current.set(id, channel);
    if (!element.hasAttribute('src')) element.src = initialPath;
    return () => {
      queueMicrotask(() => {
        if (element.isConnected) return;
        frames.current.delete(id);
        channel.destroy();
      });
    };
  }, [id, initialPath, frames]);
  return (
    <iframe
      ref={ref}
      title={item.title}
      name={'philomena-' + id}
      hidden={item.forbidden}
      className="w-100 h-100 border-0"
      allow="fullscreen; autoplay"
    />
  );
}

/** Format cached or downloaded data for the PWA panels.
 * @param {number} bytes - Size in bytes.
 * @returns {string} Localized value with its binary unit.
 */
function formatBytes(bytes) {
  const unit = bytes >= 1048576 ? 2 : bytes >= 1024 ? 1 : 0;
  return (
    (bytes / 1024 ** unit).toLocaleString(undefined, { maximumFractionDigits: 2 }) +
    ' ' +
    ['B', 'KiB', 'MiB'][unit]
  );
}

/** Resize a sidebar in pixels or divide available pane space by percentage.
 * @param {{panes?:boolean}} props - Use split view geometry instead of the desktop sidebar when enabled.
 */
function TabResizeHandle({ panes = false }) {
  const { t } = useLanguage();
  const handle = useRef(
    /** Mounted separator. @type {HTMLDivElement|null} - Null before mount. */ (null),
  );
  const key = panes ? 'app_splitPercent' : 'app_tabWidth';
  const property = panes ? '--split-percent' : '--tab-width';
  const min = panes ? 15 : 160;
  const [value, setValue] = useState(panes ? 50 : 192);
  const [stacked, setStacked] = useState(false);
  const drag = useRef({ id: -1, start: 0, position: 0 });
  useLayoutEffect(() => {
    const parent = handle.current?.parentElement;
    if (!parent) return;
    const restore = () => {
      const saved = Number(localStorage.getItem(key));
      if (Number.isFinite(saved) && saved >= min && (!panes || saved <= 85))
        parent.style.setProperty(property, String(saved) + (panes ? '' : 'px'));
      else parent.style.removeProperty(property);
      if (panes) setValue(Number(parent.style.getPropertyValue(property)) || 50);
    };
    /** Synchronize completed gestures across windows.
     * @param {StorageEvent} event - Preference update or storage reset.
     */
    const sync = (event) => {
      if (event.key === key || event.key === null) restore();
    };
    restore();
    const observer = new ResizeObserver(() => {
      if (panes) setStacked(getComputedStyle(parent).flexDirection === 'column');
      else setValue(parent.offsetWidth);
    });
    observer.observe(parent);
    window.addEventListener('storage', sync);
    return () => {
      observer.disconnect();
      window.removeEventListener('storage', sync);
      parent.style.removeProperty(property);
    };
  }, [key, property, min, panes]);
  const max = panes ? 85 : Math.round(innerWidth * 0.45);
  /** Apply physical movement along the current axis.
   * @param {number} start - Original pixels or percentage.
   * @param {number} delta - Pointer or keyboard displacement in CSS pixels.
   * @param {boolean} save - Persist a completed gesture.
   */
  function resize(start, delta, save) {
    const bar = handle.current;
    const parent = bar?.parentElement;
    if (!parent || !bar) return;
    const extent = stacked
      ? parent.clientHeight - bar.offsetHeight
      : parent.clientWidth - bar.offsetWidth;
    const sign = !stacked && getComputedStyle(parent).direction === 'rtl' ? -1 : 1;
    const next = Math.round(
      Math.max(min, Math.min(max, start + sign * delta * (panes ? 100 / Math.max(1, extent) : 1))),
    );
    parent.style.setProperty(property, String(next) + (panes ? '' : 'px'));
    setValue(next);
    if (save) localStorage.setItem(key, String(next));
  }
  const backward = stacked ? 'ArrowUp' : 'ArrowLeft';
  const forward = stacked ? 'ArrowDown' : 'ArrowRight';
  return (
    <div
      ref={handle}
      className={panes ? 'split-resize' : 'tab-resize d-none d-md-block'}
      role="separator"
      tabIndex={0}
      aria-label={t(panes ? 'splitView' : 'pwaTabs')}
      aria-orientation={stacked ? 'horizontal' : 'vertical'}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, start: value, position: stacked ? e.clientY : e.clientX };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d.id === e.pointerId)
          resize(d.start, (stacked ? e.clientY : e.clientX) - d.position, false);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (d.id === e.pointerId) {
          resize(d.start, (stacked ? e.clientY : e.clientX) - d.position, true);
          d.id = -1;
        }
      }}
      onLostPointerCapture={(e) => {
        const d = drag.current;
        if (d.id === e.pointerId) {
          resize(d.start, 0, false);
          d.id = -1;
        }
      }}
      onKeyDown={(e) => {
        if (e.key !== backward && e.key !== forward) return;
        e.preventDefault();
        resize(value, e.key === backward ? -16 : 16, true);
      }}
    />
  );
}
