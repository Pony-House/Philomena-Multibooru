import TagListEditor from './TagListEditor.jsx';
import { storage } from '../../storage.js';
import { readAnonymousTags, saveAnonymousTags } from '../../services/api/anonymousTags.js';
import { t } from '../../i18n.js';
import { useEffect, useRef, useState } from 'react';
import { alert } from '../../dialogs.js';
import { logger } from '../../Console.mjs';
import {
  filterDestination,
  needsSizeCheck,
  expectedCount,
  conflictingPages,
  matchesPage,
  pageHistory,
  rememberPage,
  pageLifetime,
} from '../../services/api/pagination.js';
import { fixBooruUrl } from '../../services/api/utils.js';
import {
  fetchSystemFilters,
  fetchUserFilters,
  readBooruFilters,
  saveBooruFilters,
} from '../../services/api/Filters.js';

/**
 * Board connection.
 * @typedef {import('../../services/api/System.js').Account} Account - Account used to query a Philomena instance.
 */

/**
 * Filter choice.
 * @typedef {import('../../services/api/Filters.js').FilterItem} FilterItem - Board filter available for selection.
 */

/** Distinguish invalid page boundaries from a request that can be retried unchanged. */
class FilterBoundaryError extends Error {}

/** Keep the last successful filter page visible while another page loads or fails.
 * @param {Account|null} account - Selected account, or null before selection.
 * @param {boolean} personal - Whether to request the authenticated list.
 */
function useFilterPages(account, personal) {
  const enabled = !!account && (!personal || !!account.apiKey?.trim());
  const initial = {
    account,
    page: 1,
    last: 1,
    total: 0,
    history: pageHistory(),
    expires: 0,
    size: 0,
    failed: false,
    refresh: false,
    filters:
      /** Visible choices. @type {FilterItem[]} - Last complete page for this account. */ ([]),
    target: enabled ? 1 : 0,
  };
  const [state, setState] = useState(initial);
  if (state.account !== account) setState(initial);

  useEffect(() => {
    if (!account || state.account !== account || !state.target || state.failed) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      if (!account) return;
      const url = fixBooruUrl(account.booruUrl);
      /** Reuse responses within this navigation only.
       * @type {Map<number,import('../../services/api/Filters.js').FilterObj>} - Fresh pages by number.
       */
      const responses = new Map();
      /** Fetch each necessary page once, including source and conflict checks.
       * @param {number} number - One-based page of the same list.
       */
      const read = async (number) => {
        const existing = responses.get(number);
        if (existing) return existing;
        const response = personal
          ? await fetchUserFilters(url, account.apiKey, number, signal)
          : await fetchSystemFilters(url, number, signal);
        signal.throwIfAborted();
        responses.set(number, response);
        return response;
      };
      const requested = state.target;
      const batch = await read(requested);
      const { total } = batch;
      const restart = state.refresh && requested === 1;
      const expired = Date.now() >= state.expires;
      const history = expired || restart ? pageHistory() : new Map(state.history);
      if (!restart && state.filters.length) rememberPage(history, state.page, state.filters);
      const conflicts = conflictingPages(history, requested, batch.filters);
      const totalChanged = total !== state.total;
      const verify =
        total &&
        (expired ||
          totalChanged ||
          conflicts.length ||
          needsSizeCheck(total, requested, batch.filters.length, state.size));
      const first = requested === 1 ? batch : verify ? await read(1) : null;
      const size = total ? (first?.filters.length ?? state.size) : 0;
      if ((total && !size) || size > total)
        throw new FilterBoundaryError('Invalid filter page size');

      let page = size ? Math.min(requested, Math.ceil(total / size)) : 1;
      const sameSize = !!size && size === state.size;
      const baseline = history.get(1);
      const changedFirst = first && baseline && !matchesPage(baseline.ids, first.filters);
      if (!restart && size && state.filters.length) {
        const forward = requested > state.page;
        const edge = forward ? state.filters.length - 1 : 0;
        const anchor = state.filters[edge].id;
        const last = Math.ceil(total / size);
        if (sameSize) {
          for (const number of conflicts) await read(number);
          // An insertion and deletion can cancel out in the total.
          const source = await read(state.page);
          const index = source.filters.findIndex((filter) => filter.id === anchor);
          if (changedFirst || conflicts.length) page = 1;
          else if (!source.filters.length) page = last;
          else if (index < 0) page = 1;
          else if (forward ? index + 1 < source.filters.length : index > 0) page = state.page;
        } else {
          // Locate the old edge under the new limit, allowing a shift in either direction.
          const offset = (state.page - 1) * state.size + edge;
          const center = Math.min(last, Math.floor(offset / size) + 1);
          page = offset >= total ? last : 1;
          for (const number of [center, center - 1, center + 1]) {
            if (number < 1 || number > last) continue;
            const source = await read(number);
            const index = source.filters.findIndex((filter) => filter.id === anchor);
            if (index < 0) continue;
            page = filterDestination(
              state.page,
              state.size,
              requested,
              size,
              total,
              (number - 1) * size + index,
            );
            break;
          }
        }
      }
      const result = total ? await read(page) : batch;
      // Reject conflicting fresh results before updating any visible state or history.
      const fresh = pageHistory();
      for (const [number, response] of responses) {
        const rows = response.filters;
        if (
          response.total !== total ||
          rows.length !== expectedCount(total, number, size) ||
          new Set(rows.map((row) => row.id)).size !== rows.length ||
          conflictingPages(fresh, number, rows).length
        )
          throw new FilterBoundaryError('Inconsistent filter pages');
        rememberPage(fresh, number, rows);
      }
      // A changed count alone does not invalidate earlier IDs. Keep them as hints,
      // never as proof of a duplicate until both pages have been fetched again.
      if (!sameSize) history.clear();
      for (const number of responses.keys()) history.delete(number);
      for (const [number, response] of responses) {
        for (const stale of conflictingPages(history, number, response.filters))
          history.delete(stale);
        rememberPage(history, number, response.filters);
      }
      setState({
        account,
        page,
        last: total ? Math.ceil(total / size) : 1,
        total,
        history,
        expires: expired || restart || !sameSize ? Date.now() + pageLifetime : state.expires,
        size,
        filters: result.filters,
        target: 0,
        failed: false,
        refresh: false,
      });
    }
    void load().catch((error) => {
      if (!signal.aborted)
        setState({ ...state, failed: true, refresh: error instanceof FilterBoundaryError });
    });
    return () => controller.abort();
  }, [account, personal, state]);

  /** Request a page without replacing previously loaded choices.
   * @param {number} target - One-based page to load.
   */
  const go = (target) => setState({ ...state, target, failed: false });
  return { ...state, loading: !!state.target && !state.failed, go };
}

/**
 * Manages board filters.
 * @param {{loadAccounts:()=>Promise<void>, accounts:Account[], activeTab:string}} props - Accounts and refresh callback.
 */
export const Filters = ({ loadAccounts, accounts, activeTab }) => {
  const [pendingFilters, setPendingFilters] = useState(
    /** Draft choices. @type {Record<string, number>} - Unsaved filter IDs by board. */ ({}),
  );

  const [savedFilters, setSavedFilters] = useState(
    /** Persisted choices. @type {Record<string, number>} - Saved filter IDs by board. */ ({}),
  );

  const [savedTags, setSavedTags] = useState(readAnonymousTags);
  const [drafts, setDrafts] = useState(
    /** Edited anonymous boards. @type {ReturnType<typeof readAnonymousTags>} - Unsaved lists by URL. */ ({}),
  );

  const [selectedFilterAccount, setSelectedFilterAccount] = useState(
    /**
     * Current board.
     * @type {Account|null} - Account whose filters are displayed.
     */ (null),
  );

  useEffect(() => {
    loadAccounts();
    /**
     * Filter baseline.
     * @type {Record<string, number>} - Saved choices used to detect edits.
     */
    const currentSavedFilters = readBooruFilters();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSavedFilters(currentSavedFilters);
    setPendingFilters(currentSavedFilters);
  }, []);

  useEffect(() => {
    if (accounts.length > 0 && !selectedFilterAccount) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedFilterAccount(accounts[0]);
    } else if (accounts.length === 0 && selectedFilterAccount) {
      setSelectedFilterAccount(null);
    }
  }, [activeTab, accounts, selectedFilterAccount]);

  const url = selectedFilterAccount?.booruUrl ?? '';
  const lists = drafts[url] ?? savedTags[url] ?? { hidden: '', watched: '' };
  const [modern, setModern] = useState(() => storage.getBool('app_modernTagEditor') ?? true);
  const tagFile = useRef(
    /** Local file picker. @type {HTMLInputElement|null} - Mounted for anonymous boards only. */ (
      null
    ),
  );

  /** Stage both lists for the selected board until the user saves.
   * @param {{hidden:string, watched:string}} next - Raw exclusion and watch list text.
   */
  function editTags(next) {
    const original = savedTags[url];
    setDrafts((current) => {
      const updated = { ...current };
      if (next.hidden === (original?.hidden ?? '') && next.watched === (original?.watched ?? ''))
        delete updated[url];
      else updated[url] = next;
      return updated;
    });
  }

  /** Download the visible fields, including unsaved edits. */
  function exportTags() {
    const link = document.createElement('a');
    link.download = new URL(url).hostname + '-tags.json';
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(lists, null, 2)], { type: 'application/json' }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  /** Validate both fields before replacing either draft.
   * @param {File} file - Local JSON file selected by the user.
   */
  async function importTags(file) {
    try {
      const { hidden, watched } = JSON.parse(await file.text());
      if (typeof hidden !== 'string' || typeof watched !== 'string')
        throw new Error('Invalid tag lists');
      editTags({ hidden, watched });
    } catch {
      await alert(t('importError'));
    }
  }

  const system = useFilterPages(selectedFilterAccount, false);
  const user = useFilterPages(selectedFilterAccount, true);
  const systemFilters = system.filters;
  const userFilters = user.filters;

  /**
   * Stages a filter choice.
   * @param {string} booruUrl - Board to update.
   * @param {number} filterId - Selected filter identifier.
   * @returns {void} - Changes the draft without saving.
   */
  const handleSelectFilter = (booruUrl, filterId) => {
    /**
     * Filter lookup key.
     * @type {string} - Normalized board URL.
     */
    const fixedUrl = fixBooruUrl(booruUrl);
    setPendingFilters((prev) => ({ ...prev, [fixedUrl]: filterId }));
  };

  /**
   * Persists filter choices.
   * @returns {Promise<void>} - Resolves after the save attempt.
   */
  const handleSaveFilters = async () => {
    try {
      if (Object.keys(drafts).length) saveAnonymousTags(drafts);
      await saveBooruFilters(pendingFilters);
      setSavedTags(readAnonymousTags());
      setDrafts({});
      setSavedFilters(pendingFilters);
      await alert(t('filtersSaved'));
    } catch (err) {
      logger.error('Failed to save filters', err);
      await alert(t('filtersError'));
    }
  };

  /**
   * Dirty state.
   * @type {boolean} - Whether draft choices differ from saved filters.
   */
  const hasUnsavedChanges =
    Object.keys(drafts).length > 0 ||
    JSON.stringify(pendingFilters) !== JSON.stringify(savedFilters);

  return (
    <div className="fade-in">
      <div
        className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 pb-3 border-bottom"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div className="pt-3">
          <h5 className="fw-bold mb-1">{t('globalFilters')}</h5>
          <p className="text-muted small m-0">{t('filterHelp')}</p>
        </div>

        <div className="d-flex align-items-center gap-3 mt-3 mt-md-0">
          {hasUnsavedChanges && (
            <span className="badge bg-warning text-dark px-3 py-2 fw-bold animate-pulse">
              <i className="fa-solid fa-triangle-exclamation"></i> {t('unsaved')}
            </span>
          )}
          <button
            className={`btn fw-bold px-4 ${hasUnsavedChanges ? 'btn-success shadow' : 'btn-secondary'}`}
            onClick={handleSaveFilters}
            disabled={!hasUnsavedChanges}
          >
            {t('saveChanges')}
          </button>
        </div>
      </div>

      {accounts.length === 0 ? (
        <div className="alert alert-info">{t('filtersConnect')}</div>
      ) : (
        <div className="row g-4">
          <div className="col-12 col-lg-3">
            <h6 className="fw-bold text-muted mb-3">{t('selectBoard')}</h6>
            <div className="list-group shadow-sm">
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  className={`list-group-item list-group-item-action fw-semibold d-flex justify-content-between align-items-center ${selectedFilterAccount?.id === acc.id ? 'active' : ''}`}
                  style={
                    selectedFilterAccount?.id === acc.id
                      ? {}
                      : {
                          backgroundColor: 'var(--app-bg)',
                          color: 'var(--app-text)',
                          borderColor: 'var(--app-border)',
                        }
                  }
                  onClick={() => {
                    setSelectedFilterAccount(acc);
                  }}
                >
                  <span className="text-truncate">{new URL(acc.booruUrl).hostname}</span>
                  {(!acc.apiKey || acc.apiKey.trim() === '') && (
                    <span className="badge bg-secondary" style={{ fontSize: '0.65rem' }}>
                      {t('anon')}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="col-12 col-lg-9">
            {system.loading && systemFilters.length === 0 && !user.filters.length ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status"></div>
              </div>
            ) : selectedFilterAccount ? (
              <div className="row g-4">
                {/* SYSTEM FILTERS */}
                <div className="col-12 col-md-6">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="fw-bold m-0 text-primary">{t('systemFilters')}</h6>
                    <div className="btn-group btn-group-sm">
                      {system.failed && (
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          onClick={() => system.go(system.refresh ? 1 : system.target)}
                        >
                          {t(system.refresh ? 'refresh' : 'retry')}
                        </button>
                      )}
                      <button
                        className="btn btn-outline-secondary"
                        disabled={system.loading || system.page <= 1}
                        onClick={() => system.go(system.page - 1)}
                      >
                        {t('prev')}
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        disabled={system.loading || system.page >= system.last}
                        onClick={() => system.go(system.page + 1)}
                      >
                        {t('next')}
                      </button>
                    </div>
                  </div>

                  <div
                    className="list-group shadow-sm border"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    {systemFilters.length === 0 && system.failed ? null : systemFilters.length ===
                        0 && system.loading ? (
                      <div role="status" className="spinner-border" />
                    ) : systemFilters.length === 0 ? (
                      <div
                        className="list-group-item text-muted text-center py-3"
                        style={{ backgroundColor: 'var(--app-bg)' }}
                      >
                        {t('noSystemFilters')}
                      </div>
                    ) : (
                      systemFilters.map((filter) => {
                        /**
                         * Active option.
                         * @type {boolean} - Whether this filter matches the board selection.
                         */
                        const isSelected =
                          pendingFilters[fixBooruUrl(selectedFilterAccount.booruUrl)] === filter.id;
                        return (
                          <label
                            key={`sys-${filter.id}`}
                            className="list-group-item d-flex gap-3 align-items-center cursor-pointer"
                            style={{
                              backgroundColor: isSelected ? 'var(--app-surface)' : 'var(--app-bg)',
                              color: 'var(--app-text)',
                              borderColor: 'var(--app-border)',
                            }}
                          >
                            <input
                              className="form-check-input flex-shrink-0 m-0"
                              type="radio"
                              name={`filter-${selectedFilterAccount.id}`}
                              checked={isSelected}
                              onChange={() =>
                                handleSelectFilter(selectedFilterAccount.booruUrl, filter.id)
                              }
                            />
                            <div>
                              <div className="fw-bold">{filter.name}</div>
                              <small
                                className="text-muted d-block text-truncate"
                                style={{ maxWidth: '250px' }}
                              >
                                {filter.description || t('missingDescription')}
                              </small>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* USER FILTERS */}
                <div className="col-12 col-md-6">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="fw-bold m-0 text-success">{t('userFilters')}</h6>
                    <div className="btn-group btn-group-sm">
                      {user.failed && (
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          onClick={() => user.go(user.refresh ? 1 : user.target)}
                        >
                          {t(user.refresh ? 'refresh' : 'retry')}
                        </button>
                      )}
                      <button
                        className="btn btn-outline-secondary"
                        disabled={user.loading || user.page <= 1 || !selectedFilterAccount.apiKey}
                        onClick={() => user.go(user.page - 1)}
                      >
                        {t('prev')}
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        disabled={
                          user.loading || user.page >= user.last || !selectedFilterAccount.apiKey
                        }
                        onClick={() => user.go(user.page + 1)}
                      >
                        {t('next')}
                      </button>
                    </div>
                  </div>

                  <div
                    className="list-group shadow-sm border"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    {!selectedFilterAccount.apiKey || selectedFilterAccount.apiKey.trim() === '' ? (
                      <div className="list-group-item">
                        <strong>{t('anonymousSession')}</strong>
                        <p className="small text-muted">{t('anonymousTagsHelp')}</p>
                        <div className="form-check form-switch mb-3">
                          <input
                            type="checkbox"
                            role="switch"
                            className="form-check-input"
                            id="modern-tag-editor"
                            checked={modern}
                            onChange={(event) => {
                              setModern(event.target.checked);
                              storage.setBool('app_modernTagEditor', event.target.checked);
                            }}
                          />
                          <label className="form-check-label" htmlFor="modern-tag-editor">
                            {t('modernTagEditor')}
                          </label>
                        </div>
                        {
                          /** Editable lists. @type {const} - Keys for the two tag fields. */ ([
                            'hidden',
                            'watched',
                          ]).map((field) => (
                            <TagListEditor
                              key={url + field}
                              modern={modern}
                              label={t(field === 'hidden' ? 'hiddenTags' : 'watchList')}
                              value={lists[field]}
                              onChange={(value) => editTags({ ...lists, [field]: value })}
                            />
                          ))
                        }
                        <div className="d-flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => tagFile.current?.click()}
                          >
                            {t('importJSON')}
                          </button>
                          <input
                            hidden
                            type="file"
                            ref={tagFile}
                            accept=".json,application/json"
                            onChange={(event) => {
                              const file = event.currentTarget.files?.[0];
                              event.currentTarget.value = '';
                              if (file) void importTags(file);
                            }}
                          />
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={exportTags}
                          >
                            {t('exportJSON')}
                          </button>
                        </div>
                      </div>
                    ) : userFilters.length === 0 && user.failed ? null : userFilters.length === 0 &&
                      user.loading ? (
                      <div role="status" className="spinner-border" />
                    ) : userFilters.length === 0 ? (
                      <div
                        className="list-group-item text-muted text-center py-3"
                        style={{ backgroundColor: 'var(--app-bg)' }}
                      >
                        {t('noFilters')}
                      </div>
                    ) : (
                      userFilters.map((filter) => {
                        /**
                         * Active option.
                         * @type {boolean} - Whether this filter matches the board selection.
                         */
                        const isSelected =
                          pendingFilters[fixBooruUrl(selectedFilterAccount.booruUrl)] === filter.id;
                        return (
                          <label
                            key={`user-${filter.id}`}
                            className="list-group-item d-flex gap-3 align-items-center cursor-pointer"
                            style={{
                              backgroundColor: isSelected ? 'var(--app-surface)' : 'var(--app-bg)',
                              color: 'var(--app-text)',
                              borderColor: 'var(--app-border)',
                            }}
                          >
                            <input
                              className="form-check-input flex-shrink-0 m-0"
                              type="radio"
                              name={`filter-${selectedFilterAccount.id}`}
                              checked={isSelected}
                              onChange={() =>
                                handleSelectFilter(selectedFilterAccount.booruUrl, filter.id)
                              }
                            />
                            <div>
                              <div className="fw-bold">{filter.name}</div>
                              <small
                                className="text-muted d-block text-truncate"
                                style={{ maxWidth: '250px' }}
                              >
                                {filter.description || t('missingDescription')}
                              </small>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
