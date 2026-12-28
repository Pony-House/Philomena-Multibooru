import { shell } from '../../tabEvents.js';
import { useEffect, useState } from 'react';
import { useLanguage } from '../../i18n.js';
import { confirm } from '../../dialogs.js';
import { checkPersistentStorage, requestPersistentStorage } from './persistentStorage.js';
import {
  library,
  usage,
  configure,
  discard,
  exportOffline,
  preview,
  events,
  changes,
  saveOffline,
  supported,
} from '../../services/offline.js';

/** Saves an original from the viewer and reports the result.
 * @param {{image:import('../../services/api/Images.js').ImageResult}} props - Current image and board.
 */
export function OfflineButton({ image }) {
  const { t } = useLanguage();
  const [pulse, setPulse] = useState(0);
  const [status, setStatus] = useState('');
  useEffect(() => {
    let active = true;
    setStatus('');
    saveOffline(image, 'view')
      .then((saved) => {
        if (active && saved) setStatus('✓');
      })
      .catch(() => {
        if (active) setStatus('!');
      });
    return () => {
      active = false;
    };
  }, [image]);
  if (!supported) return null;
  return (
    <button
      className="btn-tool position-relative"
      title={status === '!' ? t('offlineError') : t('offlineSave')}
      disabled={status === '…'}
      onClick={async () => {
        setStatus('…');
        setPulse((value) => value + 1);
        shell?.winEmit('offline-save-start', null);
        try {
          await saveOffline(image, 'manual');
          setStatus('✓');
        } catch {
          setStatus('!');
        }
      }}
    >
      {!shell && pulse > 0 && (
        <i key={pulse} className="fa-solid fa-circle-arrow-down save-pulse" aria-hidden="true" />
      )}
      {status} {status === '!' ? t('offlineError') : t('offlineSave')}
    </button>
  );
}

/** Show a local image thumbnail or expanded media and release its URL on unmount.
 * @param {{item:import('../../services/offline.js').Entry,compact?:boolean}} props - Saved copy and optional thumbnail presentation.
 */
function Preview({ item, compact = false }) {
  const { t } = useLanguage();
  const [url, setUrl] = useState('');
  useEffect(() => {
    let active = true,
      src = '';
    preview(item)
      .then((blob) => {
        if (active) {
          src = URL.createObjectURL(blob);
          setUrl(src);
        }
      })
      .catch(() => {
        if (active) setUrl('!');
      });
    return () => {
      active = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [item.file]);
  if (!url)
    return (
      <span className="spinner-border spinner-border-sm" role="status" aria-label={t('loading')} />
    );
  if (url === '!')
    return compact ? <i className="fa-regular fa-image" aria-hidden="true" /> : t('offlineError');
  return item.type?.startsWith('video/') ? (
    <video controls playsInline className="w-100" src={url} onError={() => setUrl('!')} />
  ) : (
    <img
      loading={compact ? 'lazy' : 'eager'}
      decoding="async"
      src={url}
      alt={compact ? '' : item.tags.join(', ')}
      onError={() => setUrl('!')}
    />
  );
}

/** Manage local copies independently of active accounts and gallery caches.
 * @param {{initialQuery:string}} props - Exact board image link from a download or an empty search.
 */
export function Offline({ initialQuery }) {
  const { t, locale } = useLanguage();
  const [state, setState] = useState(
    /** Current index. @type {import('../../services/offline.js').Library|null} - Null until loaded. */ (
      null
    ),
  );
  const [favorites, setFavorites] = useState(true);
  const [auto, setAuto] = useState(false);
  const [persistent, setPersistent] = useState(false);
  const [limit, setLimit] = useState('100');
  const [unlimited, setUnlimited] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState('new');
  const [opened, setOpened] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (!supported) return;
    let active = true,
      revision = 0,
      previous = '';
    const fail = () => setError(true);
    const load = async () => {
      const request = ++revision;
      try {
        const [data, allowed] = await Promise.all([library(), checkPersistentStorage()]);
        if (!active || request !== revision) return;
        setState(data);
        setPersistent(!!allowed);
        const settings = JSON.stringify([data.favorites, data.automatic, data.mb, data.unlimited]);
        if (previous !== settings) {
          setFavorites(data.favorites);
          setAuto(data.automatic);
          setLimit(String(data.mb));
          setUnlimited(data.unlimited);
          previous = settings;
        }
      } catch {
        if (active) fail();
      }
    };
    /** Ignore download-history notifications that do not change the library index.
     * @param {MessageEvent} event - Cross-window OPFS notification.
     */
    const refreshLibrary = (event) => {
      if (event.data !== 'downloads') void load();
    };
    void load();
    events.addEventListener('change', load);
    events.addEventListener('error', fail);
    changes?.addEventListener('message', refreshLibrary);
    window.addEventListener('focus', load);
    return () => {
      active = false;
      events.removeEventListener('change', load);
      events.removeEventListener('error', fail);
      changes?.removeEventListener('message', refreshLibrary);
      window.removeEventListener('focus', load);
    };
  }, []);
  if (!supported || (!state && error)) return <p role="alert">{t('offlineError')}</p>;
  if (!state) return <p>{t('loading')}</p>;
  const terms = query
    .toLowerCase()
    .split(',')
    .map((term) => term.trim())
    .filter(Boolean);
  const results = state.items.filter((item) => {
    if (query && query === initialQuery) return item.key === query;
    if (!terms.length) return true;
    const text = [item.board, item.id, item.uploader, ...item.tags].join(' ').toLowerCase();
    return terms.every((term) => text.includes(term));
  });
  results.sort((a, b) =>
    sort === 'size' ? b.bytes - a.bytes : sort === 'new' ? b.saved - a.saved : a.saved - b.saved,
  );
  const current = Math.min(page, Math.max(0, Math.ceil(results.length / 20) - 1));
  const bytes = usage(state.items);
  const percentage = Math.min(100, (bytes / (state.mb * 1e6)) * 100);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const sizes = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  /** Format saved file sizes in binary units.
   * @param {number} value - File or library bytes.
   */
  function size(value) {
    const units = /** Localized labels. @type {const} - Bytes through tebibytes. */ ([
      'byteUnit',
      'kibUnit',
      'mibUnit',
      'gibUnit',
      'tibUnit',
    ]);
    const index = Math.min(
      units.length - 1,
      Math.floor(Math.log(Math.max(1, value)) / Math.log(1024)),
    );
    return sizes.format(value / 1024 ** index) + ' ' + t(units[index]);
  }
  /** Confirms removal and reports storage failures.
   * @param {string[]} files - Selected media names.
   */
  async function remove(files) {
    if (!(await confirm(t('remove') + ' (' + files.length + ')?'))) return;
    setBusy(true);
    setError(false);
    try {
      await discard(files);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="offline-library py-4">
      <header className="d-flex gap-3 align-items-center flex-wrap mb-3">
        <i className="fa-solid fa-hard-drive fs-4 library-symbol" aria-hidden="true" />
        <h3 className="h5 mb-0 fw-bold me-auto">
          {t('offlineTitle')} <span className="library-count">{state.items.length}</span>
        </h3>
        <strong className="library-size">
          {size(bytes)}{' '}
          {state.automatic && !state.unlimited && <small>/ {sizes.format(state.mb)} MB</small>}
        </strong>
      </header>
      {state.automatic && !state.unlimited && (
        <div
          className="progress mb-3"
          role="progressbar"
          aria-label={t('fileSize')}
          aria-valuenow={Math.round(percentage)}
        >
          <div className="progress-bar" style={{ width: percentage + '%' }} />
        </div>
      )}
      <form
        onChange={() => setSaved(false)}
        className="library-options d-flex flex-wrap gap-3 align-items-center p-3 rounded-3 mb-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setError(false);
          setSaved(false);
          setBusy(true);
          try {
            if (
              auto &&
              !unlimited &&
              bytes > Number(limit) * 1e6 &&
              !(await confirm(t('offlineTrim')))
            )
              return;
            await configure({
              favorites,
              automatic: auto,
              mb: unlimited || !auto ? state.mb : Number(limit),
              unlimited,
            });
            setSaved(true);
          } catch {
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          disabled={persistent}
          onClick={async () => setPersistent(await requestPersistentStorage())}
        >
          <i className="fa-solid fa-shield-halved me-2" aria-hidden="true" />
          {t(persistent ? 'storageEnabled' : 'storageDisabled')}
        </button>
        <label className="form-check form-switch mb-0 flex-grow-1">
          <input
            className="form-check-input"
            role="switch"
            type="checkbox"
            checked={favorites}
            onChange={(e) => setFavorites(e.target.checked)}
          />{' '}
          {t('offlineFavorites')}
        </label>
        <label className="form-check form-switch mb-0 flex-grow-1">
          <input
            className="form-check-input"
            role="switch"
            type="checkbox"
            checked={auto}
            disabled={!persistent && !auto}
            onChange={(e) => setAuto(e.target.checked)}
          />{' '}
          {t('offlineAuto')}
        </label>
        {auto && (
          <>
            <label className="form-check form-switch mb-0">
              <input
                className="form-check-input"
                role="switch"
                type="checkbox"
                checked={unlimited}
                onChange={(e) => setUnlimited(e.target.checked)}
              />{' '}
              {t('offlineUnlimited')}
            </label>
            {!unlimited && (
              <label className="input-group input-group-sm w-auto">
                <span className="input-group-text">MB</span>
                <input
                  className="form-control"
                  type="number"
                  required
                  min="0.000001"
                  step="any"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  style={{ width: '8em' }}
                />
              </label>
            )}
          </>
        )}
        <button
          className="btn btn-primary btn-sm"
          disabled={busy || (auto && !persistent) || (!unlimited && auto && !(Number(limit) > 0))}
        >
          {saved ? '✓ ' : ''}
          {t('saveChanges')}
        </button>
        <p className="small text-muted w-100 mb-0">{t('offlineHelp')}</p>
      </form>
      {error && (
        <p role="alert" className="text-danger">
          {t('offlineError')}
        </p>
      )}
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <input
          type="search"
          className="form-control library-query"
          aria-label={t('search')}
          placeholder={t('offlineSearch')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
        />
        <select
          className="form-select w-auto"
          aria-label={t('sortBy')}
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(0);
          }}
        >
          <option value="new">{t('created')} ↓</option>
          <option value="old">{t('created')} ↑</option>
          <option value="size">{t('fileSize')} ↓</option>
        </select>
        <button
          className="btn btn-outline-danger"
          disabled={busy || !results.length}
          onClick={() => remove(results.map((item) => item.file))}
        >
          <i className="fa-regular fa-trash-can me-2" aria-hidden="true" />
          {t('remove')} ({results.length})
        </button>
      </div>
      {results.length === 0 ? (
        <div className="text-center py-5 rounded-3 library-options">
          <i className="fa-regular fa-images fs-2 mb-3" aria-hidden="true" />
          <p className="mb-0">{t('noImages')}</p>
        </div>
      ) : (
        <div className="small text-muted mb-2" role="status">
          {t('resultRange', {
            start: current * 20 + 1,
            end: Math.min(results.length, current * 20 + 20),
            total: results.length,
          })}
        </div>
      )}
      <div className="d-grid gap-2 mb-3">
        {results.slice(current * 20, current * 20 + 20).map((item) => {
          const expanded = opened === item.file;
          const video = item.type?.startsWith('video/');
          const label = new URL(item.board).host + ' #' + item.id;
          return (
            <article key={item.file} className="library-entry rounded-3">
              <div className="d-flex align-items-center gap-2 p-2">
                <button
                  type="button"
                  className="library-open text-start"
                  aria-expanded={expanded}
                  onClick={() => setOpened(expanded ? '' : item.file)}
                >
                  <span className="library-thumb">
                    {video ? (
                      <i className="fa-solid fa-film" aria-hidden="true" />
                    ) : (
                      <Preview item={item} compact />
                    )}
                  </span>
                  <span className="library-description">
                    <strong className="d-block text-truncate" title={label}>
                      {label}
                    </strong>
                    <small className="d-block text-truncate">
                      <i className="fa-regular fa-user me-1" aria-hidden="true" />
                      {item.uploader || t('unknownUploader')}
                    </small>
                    <small className="d-block text-truncate">{dates.format(item.saved)}</small>
                  </span>
                  <span className="library-info">
                    <span className="library-count">{item.type?.split('/')[1]?.toUpperCase()}</span>
                    <small>{size(item.bytes)}</small>
                  </span>
                  <i
                    className={'fa-solid fa-chevron-' + (expanded ? 'up' : 'down')}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  className="btn btn-sm library-download"
                  aria-label={t('download') + ' ' + label}
                  title={t('download')}
                  disabled={busy}
                  onClick={async () => {
                    setError(false);
                    try {
                      await exportOffline(item);
                    } catch {
                      setError(true);
                    }
                  }}
                >
                  <i className="fa-solid fa-download" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-sm library-remove"
                  aria-label={t('remove') + ' ' + label}
                  title={t('remove')}
                  disabled={busy}
                  onClick={() => remove([item.file])}
                >
                  <i className="fa-regular fa-trash-can" aria-hidden="true" />
                </button>
              </div>
              {expanded && (
                <div className="library-detail p-3">
                  <Preview item={item} />
                  <div className="d-flex gap-1 flex-wrap mt-3">
                    {item.tags.map((tag) => (
                      <span className="library-tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {results.length > 20 && (
        <div className="d-flex gap-2 align-items-center">
          <button
            className="btn btn-secondary"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            {t('previous')}
          </button>
          {current + 1} / {Math.ceil(results.length / 20)}
          <button
            className="btn btn-secondary"
            disabled={(current + 1) * 20 >= results.length}
            onClick={() => setPage(current + 1)}
          >
            {t('next')}
          </button>
        </div>
      )}
    </section>
  );
}
