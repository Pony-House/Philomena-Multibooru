import { dbConnection, initDatabase } from './db/connection.js';
import { getActiveAccounts } from './services/api/System.js';
import { getImageMemory } from './services/imageMemory.js';
import { boardPath } from './boardLinks.js';
import { shell, connectTab } from './tabEvents.js';
import { useLayoutEffect, useEffect, useRef, useState, useSyncExternalStore } from 'react';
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
 * @param {string} url - Menu destination.
 */
export function openTab(url) {
  const target = new URL(url, location.href);
  if (
    shell &&
    target.origin === location.origin &&
    /^\/[^/]+\/(images|profiles)\/[^/]+$/.test(target.pathname)
  ) {
    shell.winEmit('add', { path: target.pathname + target.search });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
/** Use independent app documents only in the top-level installed window.
 * @param {{children:import('react').ReactNode}} props - Ordinary browser or nested app.
 */
export default function PwaTabs({ children }) {
  const installed = useSyncExternalStore(subscribe, standalone);
  useEffect(() => {
    if (window !== window.parent) return;
    swManager.onApi('probe', () => ({ installed }));
    return () => {
      swManager.offApi('probe');
    };
  }, [installed]);
  return installed ? <TabStrip /> : children;
}
/** Initialize a tab without sharing the page's JS context.
 * @param {number} id - Stable session ID.
 * @param {string} path - Local route.
 */
const tab = (id, path) => ({
  id,
  path,
  entries: [{ path, fromGallery: false }],
  cursor: 0,
  ready: false,
  title: path,
  address: new URL(path, location.origin).href,
  forbidden: false,
  scan: false,
  scannerReady: false,
  bytes: 0,
});
/** Download history rows.
 * @typedef {{path:string,saved:number,bytes:number}} Download - Public board URL, completion time in milliseconds and file length.
 */
function TabStrip() {
  const { t } = useLanguage();
  const next = useRef(1);
  const [tabs, setTabs] = useState(() => [tab(0, currentPath())]);
  const [active, select] = useState(0);
  const [split, pin] = useState(-1);
  const [panel, show] = useState('');
  const [reload, setReload] = useState(() => getImageMemory().reloadTabs);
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
    /** Native dialog. @type {HTMLDialogElement|null} - Mounted while a panel is open. */ (null),
  );
  useEffect(() => {
    if (panel) modal.current?.showModal();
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
  const pendingScan = useRef(-1);
  const current = tabs.find((item) => item.id === active) ?? tabs[0];
  /** Give the selected pane the toolbar without moving either document.
   * @param {number} id - Tab selected by pointer, keyboard or tab strip.
   */
  function choose(id) {
    if (id === split) pin(active);
    select(id);
  }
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
        x.id === item.id ? { ...x, cursor, path: destination.path, ready: false } : x,
      ),
    );
    target.winEmit('navigate', destination);
  }
  /** Mount an additional destination.
   * @param {string} [path] - Local destination, defaulting to Home.
   */
  function add(path = '/') {
    const id = next.current++;
    setTabs((list) => [...list, tab(id, path)]);
    select(id);
    show('');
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
    document.querySelector('.pwa-tabs [aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [current.path, current.title, active]);
  useLayoutEffect(() => {
    const cleanups = tabs.map((item) => {
      const channel = frames.current.get(item.id);
      if (!channel) return;
      /** Open a local route from a menu or notification.
       * @param {{path:string,focus?:boolean}} request - App route and optional window focus request.
       */
      function open({ path, focus }) {
        if (!/^\/(?![\/\\])/.test(path)) return;
        if (focus) window.focus();
        add(path);
      }
      const choosePane = () => {
        if (item.id === split) choose(item.id);
      };
      const back = () => {
        if (item.cursor > 0) travel(item, -1);
        else channel?.winEmit('navigate', { path: '/' });
      };
      /** Patch only the tab that owns this channel.
       * @param {Partial<ReturnType<typeof tab>>} fields - Changed display or loading state.
       */
      const update = (fields) =>
        setTabs((list) => list.map((x) => (x.id === item.id ? { ...x, ...fields } : x)));
      const loading = () => update({ ready: false });
      /** Record resolved routes while preserving the cursor during history traversal.
       * @param {{path:string,title:string,address:string,fromGallery:boolean}} data - Local route, title, public address and gallery return flag.
       */
      const page = (data) =>
        setTabs((list) =>
          list.map((x) => {
            if (x.id !== item.id) return x;
            const entry = { path: data.path, fromGallery: data.fromGallery };
            const same = x.entries[x.cursor].path === data.path;
            const entries = same ? x.entries : [...x.entries.slice(0, x.cursor + 1), entry];
            return {
              ...x,
              entries,
              cursor: same ? x.cursor : entries.length - 1,
              ready: true,
              path: data.path,
              address: data.address,
              title: data.title,
              forbidden: x.forbidden && x.path === data.path,
            };
          }),
        );
      /** Report current memory usage.
       * @param {number} bytes - Cached file bytes in this tab.
       */
      const memory = (bytes) => {
        if (bytes !== item.bytes) update({ bytes });
      };
      /** Start a requested scan once its settings and permissions are ready.
       * @param {{available:boolean,active:boolean}} status - Button availability and active scan state.
       */
      const scanner = ({ available, active }) => {
        update({ scan: active, scannerReady: available });
        if (available && pendingScan.current === item.id) {
          pendingScan.current = -1;
          if (!active) channel.winEmit('toggle-scan', null);
        }
      };
      const handlers = {
        add: open,
        'select-pane': choosePane,
        'tab-back': back,
        routing: loading,
        unloading: loading,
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
  const frame = () => frames.current.get(active);
  async function historyPanel() {
    await ready.current;
    setDownloads(
      await dbConnection.select({ from: 'Downloads', order: { by: 'saved', type: 'desc' } }),
    );
    show('downloads');
  }
  function toggleScan() {
    const target =
      tabs.find((x) => x.id === active && x.path === '/notifications') ??
      tabs.find((x) => x.scan) ??
      tabs.find((x) => x.path === '/notifications');
    const control = target && frames.current.get(target.id);
    if (control && target.scannerReady) {
      control.winEmit('toggle-scan', null);
      return;
    }
    if (target) {
      if (target.id === split) pin(active);
      select(target.id);
      if (!control) pendingScan.current = target.id;
    } else {
      pendingScan.current = next.current;
      add('/notifications');
    }
  }
  return (
    <main className="pwa-shell d-flex flex-column">
      <div className="pwa-tabs d-flex align-items-center px-2 gap-2 position-relative">
        <div className="pwa-tab-list d-flex gap-2 overflow-x-auto">
          {tabs.map(({ id, title }, index) => (
            <div key={id} className="pwa-tab d-flex align-items-center" data-active={id === active}>
              <button
                className="text-truncate"
                title={title}
                aria-current={id === active ? 'page' : undefined}
                onClick={() => choose(id)}
              >
                {title}
              </button>
              {tabs.length > 1 && (
                <button
                  aria-label={t('close') + ' ' + title}
                  onClick={() => {
                    const neighbor = (tabs[index + 1] ?? tabs[index - 1]).id;
                    if (id === active) select(neighbor);
                    if (id === split || (id === active && neighbor === split)) pin(-1);
                    setTabs(tabs.filter((x) => x.id !== id));
                  }}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
        <button title={t('newTab')} onClick={() => add()}>
          +
        </button>
        <hr />
      </div>
      <form
        className="pwa-tabs d-flex align-items-center gap-2 px-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const input = String(new FormData(e.currentTarget).get('address'));
          if (input === current.address && !current.forbidden) {
            frame()?.winEmit('reload', null);
            return;
          }
          await ready.current;
          const path = boardPath(
            input,
            (await getActiveAccounts()).map((a) => a.booruUrl),
          );
          if (!path) {
            setTabs((list) => list.map((x) => (x.id === active ? { ...x, forbidden: true } : x)));
            return;
          }
          setTabs((list) => list.map((x) => (x.id === active ? { ...x, forbidden: false } : x)));
          frame()?.winEmit('navigate', { path });
        }}
      >
        <button
          type="button"
          title={t('back')}
          disabled={!current.forbidden && (!current.ready || current.cursor === 0)}
          onClick={() => travel(current, -1)}
        >
          ←
        </button>
        <button
          type="button"
          title={t('next')}
          disabled={
            current.forbidden || !current.ready || current.cursor >= current.entries.length - 1
          }
          onClick={() => travel(current, 1)}
        >
          →
        </button>
        <button type="button" title={t('refresh')} onClick={() => frame()?.winEmit('reload', null)}>
          ↻
        </button>
        <input
          className="form-control form-control-sm flex-grow-1"
          style={{ minWidth: 0 }}
          name="address"
          aria-label="URL"
          key={active + current.address + current.forbidden}
          defaultValue={current.address}
        />
        <button
          type="button"
          title={t('splitView')}
          aria-pressed={split >= 0}
          onClick={() => {
            if (split >= 0) pin(-1);
            else if (tabs.length === 1) {
              pin(active);
              add();
            } else pin(tabs.find((x) => x.id !== active)?.id ?? -1);
          }}
        >
          <i className="fa-solid fa-table-columns" />
        </button>
        <button
          type="button"
          title={t('tasks')}
          onClick={() => show(panel === 'tasks' ? '' : 'tasks')}
        >
          <i className="fa-solid fa-microchip" />
        </button>
        <button
          type="button"
          title={t('downloads')}
          onClick={() => (panel === 'downloads' ? show('') : historyPanel())}
        >
          <i className="fa-solid fa-download" />
        </button>
        <button type="button" title={t('notifications')} onClick={toggleScan}>
          <i
            className={
              'fa-solid fa-bell' +
              (tabs.some((x) => x.scan && frames.current.has(x.id)) ? ' text-warning' : '-slash')
            }
          />
        </button>
      </form>
      {panel && (
        <dialog
          ref={modal}
          className="pwa-dialog"
          aria-labelledby="panel-title"
          onClose={() => show('')}
        >
          <header className="d-flex align-items-center justify-content-between gap-3 p-3 border-bottom">
            <h5 className="m-0" id="panel-title">
              {t(panel === 'tasks' ? 'tasks' : 'downloads')}
            </h5>
            <button className="btn btn-secondary" onClick={() => modal.current?.close()}>
              {t('close')}
            </button>
          </header>
          <div className="overflow-auto p-3 text-break">
            {panel === 'tasks' ? (
              tabs.map((x) => (
                <div key={x.id}>
                  {x.title} ·{' '}
                  {((reload && x.id !== active && x.id !== split ? 0 : x.bytes) / 1048576).toFixed(
                    2,
                  )}{' '}
                  MiB
                </div>
              ))
            ) : (
              <>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={async () => {
                    await dbConnection.clear('Downloads');
                    setDownloads([]);
                  }}
                >
                  {t('deleteAll')}
                </button>
                {downloads.map((row, index) => (
                  <div key={index}>
                    {new Date(row.saved).toLocaleString()} · {row.path} ·{' '}
                    {(row.bytes / 1048576).toFixed(2)} MiB
                  </div>
                ))}
              </>
            )}
          </div>
        </dialog>
      )}
      <div className="pwa-panes d-flex flex-column flex-sm-row">
        {tabs.map((item) => {
          const visible = item.id === active || item.id === split;
          if (!visible && reload) return null;
          return (
            <section
              key={item.id}
              className={split >= 0 && item.id === active ? 'pwa-selected-pane' : ''}
              onPointerDown={() => choose(item.id)}
              hidden={!visible}
            >
              {item.forbidden && (
                <div className="p-4">
                  <h1>403 · {t('forbidden')}</h1>
                  <button
                    className="btn btn-secondary"
                    onClick={() =>
                      setTabs(tabs.map((x) => (x === item ? { ...x, forbidden: false } : x)))
                    }
                  >
                    {t('back')}
                  </button>
                </div>
              )}
              <TabFrame item={item} frames={frames} />
            </section>
          );
        })}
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
    const channel = connectTab(element);
    frames.current.set(id, channel);
    if (!element.hasAttribute('src')) element.src = initialPath;
    return () => {
      frames.current.delete(id);
      channel.destroy();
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
