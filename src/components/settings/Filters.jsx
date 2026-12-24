import { t } from '../../i18n.js';
import { useEffect, useState } from 'react';
import { alert } from '../../dialogs.js';
import { logger } from '../../Console.mjs';
import { fixBooruUrl } from '../../services/api/utils.js';
import {
  fetchSystemFilters,
  fetchUserFilters,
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

/**
 * Manages board filters.
 * @param {{loadAccounts:()=>Promise<void>, accounts:Account[], activeTab:string}} props - Accounts and refresh callback.
 */
export const Filters = ({ loadAccounts, accounts, activeTab }) => {
  const [systemFilters, setSystemFilters] = useState(
    /** Public options. @type {FilterItem[]} - System filters for the selected board. */ ([]),
  );

  const [userFilters, setUserFilters] = useState(
    /** Personal options. @type {FilterItem[]} - Filters belonging to the account. */ ([]),
  );

  /**
   * Public pagination.
   * @type {UseStateTemplate<number>} - Current page of system filters.
   */
  const [sysPage, setSysPage] = useState(1);

  /**
   * Personal pagination.
   * @type {UseStateTemplate<number>} - Current page of user filters.
   */
  const [userPage, setUserPage] = useState(1);

  /**
   * Filter progress.
   * @type {UseStateTemplate<boolean>} - Whether filter lists are loading.
   */
  const [isLoadingFilters, setIsLoadingFilters] = useState(false);

  const [pendingFilters, setPendingFilters] = useState(
    /** Draft choices. @type {Record<string, number>} - Unsaved filter IDs by board. */ ({}),
  );

  const [savedFilters, setSavedFilters] = useState(
    /** Persisted choices. @type {Record<string, number>} - Saved filter IDs by board. */ ({}),
  );

  // --- Filters State ---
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
    const currentSavedFilters = JSON.parse(localStorage.getItem('app_booruFilters') || '{}');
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

  useEffect(() => {
    if (selectedFilterAccount) {
      const controller = new AbortController();
      const { signal } = controller;
      /**
       * Fetches filter options.
       * @param {Account} account - Board account to query.
       * @param {number} sPage - System filters page.
       * @param {number} uPage - User filters page.
       * @returns {Promise<void>} - Resolves after both lists are processed.
       */
      const loadFiltersData = async (account, sPage, uPage) => {
        setIsLoadingFilters(true);
        try {
          /**
           * Filter lookup key.
           * @type {string} - Normalized board URL.
           */
          const fixedUrl = fixBooruUrl(account.booruUrl);

          const sysPromise = fetchSystemFilters(fixedUrl, sPage, signal).catch(() => ({
            filters: [],
          }));
          const userPromise =
            account.apiKey && account.apiKey.trim() !== ''
              ? fetchUserFilters(fixedUrl, account.apiKey, uPage, signal).catch(() => ({
                  filters: [],
                }))
              : Promise.resolve({ filters: [] });

          const [sysRes, userRes] = await Promise.all([sysPromise, userPromise]);

          if (signal.aborted) return;
          setSystemFilters(sysRes.filters || []);
          setUserFilters(userRes.filters || []);
        } catch (err) {
          logger.error('Failed to load filters', err);
        } finally {
          if (!signal.aborted) setIsLoadingFilters(false);
        }
      };

      void loadFiltersData(selectedFilterAccount, sysPage, userPage);
      return () => controller.abort();
    }
  }, [selectedFilterAccount, sysPage, userPage]);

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
      await saveBooruFilters(pendingFilters);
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
  const hasUnsavedChanges = JSON.stringify(pendingFilters) !== JSON.stringify(savedFilters);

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
                    setSysPage(1);
                    setUserPage(1);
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
            {isLoadingFilters && systemFilters.length === 0 ? (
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
                      <button
                        className="btn btn-outline-secondary"
                        disabled={sysPage <= 1}
                        onClick={() => setSysPage((p) => p - 1)}
                      >
                        {t('prev')}
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        disabled={systemFilters.length < 50}
                        onClick={() => setSysPage((p) => p + 1)}
                      >
                        {t('next')}
                      </button>
                    </div>
                  </div>

                  <div
                    className="list-group shadow-sm border"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    {systemFilters.length === 0 ? (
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
                      <button
                        className="btn btn-outline-secondary"
                        disabled={userPage <= 1 || !selectedFilterAccount.apiKey}
                        onClick={() => setUserPage((p) => p - 1)}
                      >
                        {t('prev')}
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        disabled={userFilters.length < 50 || !selectedFilterAccount.apiKey}
                        onClick={() => setUserPage((p) => p + 1)}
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
                      <div
                        className="list-group-item text-muted text-center py-4"
                        style={{ backgroundColor: 'var(--app-bg)' }}
                      >
                        <strong className="d-block mb-1">{t('anonymousSession')}</strong>
                        <small>{t('customFiltersHelp')}</small>
                      </div>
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
