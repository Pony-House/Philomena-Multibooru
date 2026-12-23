import { useEffect, useState } from 'react';
import { useLanguage } from '../../i18n.js';
import { confirm } from '../../dialogs.js';
import { checkPersistentStorage, requestPersistentStorage } from './persistentStorage.js';
import {
  library,
  usage,
  configure,
  discard,
  preview,
  events,
  changes,
  saveOffline,
  supported,
} from '../../services/offline.js';
import { ManagedImage } from '../utils/ManagedImage.jsx';

/** Saves an original from the viewer and reports the result.
 * @param {{image:import('../../services/api/Images.js').ImageResult}} props - Current image and board.
 */
export function OfflineButton({ image }) {
  const { t } = useLanguage();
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
      className="btn-tool"
      title={status === '!' ? t('offlineError') : t('offlineSave')}
      disabled={status === '…'}
      onClick={async () => {
        setStatus('…');
        try {
          await saveOffline(image, 'manual');
          setStatus('✓');
        } catch {
          setStatus('!');
        }
      }}
    >
      {status} {status === '!' ? t('offlineError') : t('offlineSave')}
    </button>
  );
}

/** Shows media only while expanded and releases its object URL on close.
 * @param {{item:import('../../services/offline.js').Entry}} props - Selected copy.
 */
function Preview({ item }) {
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
  if (!url) return t('loading');
  if (url === '!') return t('offlineError');
  return item.type?.startsWith('video/') ? (
    <video controls className="w-100" src={url} />
  ) : (
    <ManagedImage className="img-fluid" src={url} alt={item.tags.join(', ')} />
  );
}

/** Manages browser-local copies independently of active accounts and search caches. */
export function Offline() {
  const { t } = useLanguage();
  const [state, setState] = useState(
    /** Current index. @type {import('../../services/offline.js').Library|null} - Null until loaded. */ (
      null
    ),
  );
  const [auto, setAuto] = useState(false);
  const [persistent, setPersistent] = useState(false);
  const [limit, setLimit] = useState('100');
  const [unlimited, setUnlimited] = useState(false);
  const [query, setQuery] = useState('');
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
        const settings = JSON.stringify([data.automatic, data.mb, data.unlimited]);
        if (previous !== settings) {
          setAuto(data.automatic);
          setLimit(String(data.mb));
          setUnlimited(data.unlimited);
          previous = settings;
        }
      } catch {
        if (active) fail();
      }
    };
    void load();
    events.addEventListener('change', load);
    events.addEventListener('error', fail);
    changes?.addEventListener('message', load);
    window.addEventListener('focus', load);
    return () => {
      active = false;
      events.removeEventListener('change', load);
      events.removeEventListener('error', fail);
      changes?.removeEventListener('message', load);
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
    const text = [item.board, item.id, item.uploader, ...item.tags].join(' ').toLowerCase();
    return terms.every((term) => text.includes(term));
  });
  if (sort === 'new') results.reverse();
  if (sort === 'size') results.sort((a, b) => b.bytes - a.bytes);
  const current = Math.min(page, Math.max(0, Math.ceil(results.length / 20) - 1));
  const bytes = usage(state.items);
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
    <section className="py-4">
      <h3>{t('offlineTitle')} · OPFS</h3>
      <form
        onChange={() => setSaved(false)}
        className="d-flex flex-wrap gap-3 align-items-center mb-3"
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
          className="btn btn-outline-primary"
          disabled={persistent}
          onClick={async () => setPersistent(await requestPersistentStorage())}
        >
          {t(persistent ? 'storageEnabled' : 'storageDisabled')}
        </button>
        <label>
          <input
            type="checkbox"
            checked={auto}
            disabled={!persistent && !auto}
            onChange={(e) => setAuto(e.target.checked)}
          />{' '}
          {t('offlineAuto')}
        </label>
        {auto && (
          <>
            <label>
              <input
                type="checkbox"
                checked={unlimited}
                onChange={(e) => setUnlimited(e.target.checked)}
              />{' '}
              {t('offlineUnlimited')}
            </label>
            {!unlimited && (
              <label>
                MB{' '}
                <input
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
          className="btn btn-primary"
          disabled={busy || (auto && !persistent) || (!unlimited && auto && !(Number(limit) > 0))}
        >
          {saved ? '✓ ' : ''}
          {t('saveChanges')}
        </button>
      </form>
      <p>{t('offlineHelp')}</p>
      {error && (
        <p role="alert" className="text-danger">
          {t('offlineError')}
        </p>
      )}
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <input
          type="search"
          className="form-control flex-grow-1 w-auto"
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
          <option value="new">📅 ↓</option>
          <option value="old">📅 ↑</option>
          <option value="size">MB ↓</option>
        </select>
        <span>
          {results.length} / {state.items.length} ·{' '}
          {(bytes / 1e6).toLocaleString(undefined, { maximumFractionDigits: 6 })} MB
        </span>
        <button
          className="btn btn-outline-danger"
          disabled={busy || !results.length}
          onClick={() => remove(results.map((item) => item.file))}
        >
          {t('remove')} ({results.length})
        </button>
      </div>
      {!results.length && <p>{t('noImages')}</p>}
      {results.slice(current * 20, current * 20 + 20).map((item) => (
        <article key={item.file} className="border-top py-3 text-break">
          <button
            className="btn btn-outline-danger float-end"
            disabled={busy}
            onClick={() => remove([item.file])}
          >
            {t('remove')}
          </button>
          <button
            className="btn btn-link p-0"
            aria-expanded={opened === item.file}
            onClick={() => setOpened(opened === item.file ? '' : item.file)}
          >
            {item.board} #{item.id}
          </button>{' '}
          · {item.uploader} · {new Date(item.saved).toLocaleString()} ·{' '}
          {(item.bytes / 1e6).toLocaleString(undefined, { maximumFractionDigits: 6 })} MB
          <div className="small">{item.tags.join(', ')}</div>
          {opened === item.file && <Preview item={item} />}
        </article>
      ))}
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
