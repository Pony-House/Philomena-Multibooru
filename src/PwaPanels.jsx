import { useEffect, useState, useRef, useLayoutEffect } from 'react';
import { useLanguage } from './i18n.js';
import { useTheme } from './services/theme.js';
import { useTaskWindows } from './windowMemory.js';
import { dbConnection, initDatabase } from './db/connection.js';
import {
  events as offlineEvents,
  downloadsChanged,
  changes,
  library,
  exportOffline,
} from './services/offline.js';
/** Download history rows.
 * @typedef {{path:string,saved:number,bytes:number,item?:import('./services/offline.js').Entry}} Download - Public board URL, completion time in milliseconds, file length and current OPFS copy if retained.
 */
/** Observe shared history while a download view is mounted.
 * @param {boolean} open - Whether to load history and follow library changes.
 * @param {import('react').RefObject<Promise<void>|null>} ready - Shared database initialization for this document.
 */
export function useDownloads(open, ready) {
  const [downloadError, setDownloadError] = useState(false);
  const [downloads, setDownloads] = useState(
    /** History snapshot. @type {Download[]} - Newest saves first. */ ([]),
  );
  useEffect(() => {
    if (!open) {
      setDownloads((previous) => (previous.length ? [] : previous));
      return;
    }
    let revision = 0;
    setDownloadError(false);
    const refresh = async () => {
      const current = ++revision;
      try {
        await (ready.current ??= initDatabase());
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
  }, [open, ready]);
  return { downloads, downloadError, setDownloadError };
}
/** Display export and library actions in either download view.
 * @param {{history:ReturnType<typeof useDownloads>,openLibrary:(path:string)=>void}} props - Current records and navigation callback for local settings.
 */
export function DownloadRows({ history, openLibrary }) {
  const { downloads, downloadError, setDownloadError } = history;
  const { t } = useLanguage();
  return (
    <>
      {downloadError && (
        <div className="alert alert-danger m-2" role="alert">
          {t('offlineError')}
        </div>
      )}
      {downloads.map((row, index) => (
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
                openLibrary(path);
              }}
            >
              <i className="fa-solid fa-folder-open" aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
      {!downloads.length && (
        <div className="panel-empty">
          <i className="fa-solid fa-inbox" />
          {t('noDownloads')}
        </div>
      )}
    </>
  );
}
/** Clear only the history, leaving saved files intact.
 * @param {{disabled:boolean}} props - Disable when there are no records.
 */
export function ClearDownloads({ disabled }) {
  const { t } = useLanguage();
  return (
    <button
      className="clear-history"
      disabled={disabled}
      onClick={async () => {
        await dbConnection.clear('Downloads');
        downloadsChanged();
      }}
    >
      <i className="fa-solid fa-trash-can me-2" />
      {t('clearHistory')}
    </button>
  );
}
/** Format cached or downloaded data for the PWA panels.
 * @param {number} bytes - Size in bytes.
 * @returns {string} Localized value with its binary unit.
 */
export function formatBytes(bytes) {
  const unit = bytes >= 1048576 ? 2 : bytes >= 1024 ? 1 : 0;
  return (
    (bytes / 1024 ** unit).toLocaleString(undefined, { maximumFractionDigits: 2 }) +
    ' ' +
    ['B', 'KiB', 'MiB'][unit]
  );
}

/** Offer an independent popup from either toolbar button.
 * @param {{event:import('react').MouseEvent<HTMLButtonElement>,close:()=>void}} props - Context request and dismissal callback.
 */
export function PanelMenu({ event, close }) {
  const { t } = useLanguage();
  const button = /** Toolbar origin. @type {Element} - Button or its icon. */ (
    event.target
  ).closest('button');
  const action = useRef(
    /** Focus target. @type {HTMLButtonElement|null} - Mounted popup command. */ (null),
  );
  useLayoutEffect(() => {
    const menu = action.current?.parentElement;
    if (!menu || !button) return;
    const rect = button.getBoundingClientRect();
    menu.style.left =
      Math.max(0, Math.min(event.clientX || rect.left, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top =
      Math.max(0, Math.min(event.clientY || rect.bottom, innerHeight - menu.offsetHeight)) + 'px';
    action.current?.focus();
  }, [event, button]);
  useEffect(() => {
    window.addEventListener('resize', close);
    return () => window.removeEventListener('resize', close);
  }, [close]);
  return (
    <div
      className="pwa-context-backdrop position-fixed inset-0 top-0 start-0 w-100 h-100"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          button?.focus();
          close();
        }
      }}
    >
      <div className="dropdown-menu context-menu show shadow p-1 position-fixed pwa-context">
        <button
          type="button"
          ref={action}
          className="dropdown-item"
          onBlur={close}
          onClick={() => {
            window.open(
              '/popup.html#' + button?.dataset.panel,
              '_blank',
              'popup,noopener,noreferrer,width=640,height=680',
            );
            button?.focus();
            close();
          }}
        >
          <i className="fa-solid fa-up-right-from-square me-2" aria-hidden="true" />
          {t('newWindow')}
        </button>
      </div>
    </div>
  );
}

/** Render a standalone monitor without a PWA session, router or opener reference. */
export function PanelPopup() {
  useTheme();
  const { t } = useLanguage();
  const tasks = location.hash === '#tasks';
  const title = t(tasks ? 'tasks' : 'downloads');
  useEffect(() => {
    document.title = title;
  }, [title]);
  const ready = useRef(
    /** Popup connection. @type {Promise<void>|null} - Initialized only for downloads. */ (null),
  );
  const history = useDownloads(!tasks, ready);
  const windows = useTaskWindows(tasks);
  const rows = tasks ? windows : history.downloads;
  return (
    <main
      className="pwa-dialog d-flex flex-column vh-100 rounded-0"
      style={{ maxHeight: '100dvh' }}
    >
      <header>
        <i className={'fa-solid ' + (tasks ? 'fa-microchip' : 'fa-download')} aria-hidden="true" />
        <h1 className="h5 flex-grow-1 mb-0">{title}</h1>
        <span className="panel-count">{rows.length}</span>
      </header>
      <div className="flex-grow-1 overflow-auto">
        {tasks ? (
          windows.map((row, index) => (
            <section key={row.id}>
              <div className="panel-row">
                <i className="fa-regular fa-window-maximize" aria-hidden="true" />
                <strong className="panel-details">#{index + 1}</strong>
                <span className="panel-size">{formatBytes(row.bytes)}</span>
              </div>
              {row.tabs.map((tab, i) => (
                <div className="panel-row ps-5" key={i}>
                  <i className="fa-solid fa-table-columns" aria-hidden="true" />
                  <span className="panel-details">
                    <strong className="text-truncate" title={tab.title}>
                      {tab.title}
                    </strong>
                  </span>
                  <span className="panel-size">{formatBytes(tab.bytes)}</span>
                </div>
              ))}
            </section>
          ))
        ) : (
          <DownloadRows
            history={history}
            openLibrary={(path) => window.open(path, '_blank', 'noopener,noreferrer')}
          />
        )}
      </div>
      <footer>
        <strong>
          {tasks && t('allWindows') + ' · '}
          {formatBytes(rows.reduce((sum, row) => sum + row.bytes, 0))}
        </strong>
        {!tasks && <ClearDownloads disabled={!rows.length} />}
      </footer>
    </main>
  );
}
