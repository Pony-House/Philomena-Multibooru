import { useAppOnlyMenu, setAppOnlyMenu } from '../../pwaPreferences.js';
import { useLanguage, languages, languageOptions, resolveLanguage } from '../../i18n.js';
import {
  getImageMemory,
  saveImageMemory,
  imageLimits,
  subscribeImageMemory,
  offlineBlocks,
  retryOffline,
  getBlockedBoards,
  retryMedia,
} from '../../services/imageMemory.js';
import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { alert, confirm } from '../../dialogs.js';

import { checkPersistentStorage, requestPersistentStorage } from './persistentStorage.js';
import { getHoverDelay, isHoverEnabled, maxHoverDelay } from '../../services/galleryHover.js';
import { logger } from '../../Console.mjs';
import { getActiveAccounts, updateSystemSettings } from '../../services/api/System.js';
import {
  exportLocalFaves,
  clearLocalFaves,
  importLocalFaves,
} from '../../services/api/LocalFaves.js';

/**
 * Renders application preferences.
 * @param {Object} config - Storage settings and update callbacks.
 * @param {boolean} config.isLoading - Whether settings are being loaded.
 * @param {number} config.maxItemsLimit - Maximum cached item count.
 * @param {boolean} config.isPersistent - Whether persistence is enabled.
 * @param {Dispatch<SetStateAction<boolean>>} config.setIsPersistent - Updates the persistence flag.
 * @param {Dispatch<SetStateAction<number>>} config.setMaxItemsLimit - Updates the cache limit.
 */
export const AppSettings = ({
  isPersistent,
  setIsPersistent,
  maxItemsLimit,
  setMaxItemsLimit,
  isLoading,
}) => {
  const appOnlyMenu = useAppOnlyMenu();
  const { t, preference, locale, setLanguage } = useLanguage();
  /**
   * Refresh preference.
   * @type {UseStateTemplate<boolean>} - Whether automatic updates are enabled.
   */
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(
    localStorage.getItem('app_autoRefreshEnabled') === 'true',
  );

  const [inAppProfileViewer, setInAppProfileViewer] = useState(
    localStorage.getItem('app_inAppProfileViewer') === 'true',
  );

  const [inAppViewer, setInAppViewer] = useState(
    localStorage.getItem('app_inAppViewer') === 'true',
  );

  const offline = useSyncExternalStore(subscribeImageMemory, offlineBlocks);
  const blockedBoards = useSyncExternalStore(subscribeImageMemory, getBlockedBoards);
  const [memory, setMemory] = useState(getImageMemory);
  useEffect(() => {
    const syncMemory = () => setMemory(getImageMemory());
    window.addEventListener('storage', syncMemory);
    const unsubscribe = subscribeImageMemory(syncMemory);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', syncMemory);
    };
  }, []);
  /**
   * Applies image memory preferences.
   * @param {Partial<typeof memory>} change - Changed limits or enablement flag.
   */
  const updateMemory = (change) => {
    saveImageMemory({ ...getImageMemory(), ...change });
    setMemory(getImageMemory());
  };
  const [hoverEnabled, setHoverEnabled] = useState(isHoverEnabled);
  const [hoverDelay, setHoverDelay] = useState(getHoverDelay);

  /* Player Settings */
  const [plyrAutoplay, setPlyrAutoplay] = useState(
    localStorage.getItem('app_plyrAutoplay') !== 'false',
  );

  /**
   * Video preference.
   * @type {UseStateTemplate<boolean>} - Whether to use video mode for recommendations.
   */
  const [recVideoMode, setRecVideoMode] = useState(() => {
    return localStorage.getItem('app_recVideoMode') === 'true';
  });

  const [plyrMuted, setPlyrMuted] = useState(localStorage.getItem('app_plyrMuted') !== 'false');
  const [plyrLoop, setPlyrLoop] = useState(localStorage.getItem('app_plyrLoop') !== 'false');
  const [plyrHideControls, setPlyrHideControls] = useState(
    localStorage.getItem('app_plyrHideControls') !== 'false',
  );
  const [plyrStorage, setPlyrStorage] = useState(
    localStorage.getItem('app_plyrStorage') === 'true',
  );

  /**
   * Favorites preference.
   * @type {UseStateTemplate<boolean>} - Whether browser favorites are enabled.
   */
  const [localFavesEnabled, setLocalFavesEnabled] = useState(false);

  /**
   * Import control.
   * @type {Ref<HTMLInputElement | null>} - File input for a favorites backup.
   */
  const fileInputRef = useRef(null);

  /**
   * Permission progress.
   * @type {UseStateTemplate<boolean>} - Whether the browser is considering persistence.
   */
  const [isRequestingStorage, setIsRequestingStorage] = useState(false);

  /**
   * Backup progress.
   * @type {UseStateTemplate<boolean>} - Whether a favorites operation is underway.
   */
  const [isProcessingFaves, setIsProcessingFaves] = useState(false);

  /**
   * It handles exporting the favorites list to a JSON file.
   */
  useEffect(() => {
    /**
     * Initializes browser favorites.
     * @returns {Promise<void>} - Resolves once the initial preference is determined.
     */
    const initLocalFavesSetting = async () => {
      /**
       * Saved preference.
       * @type {string | null} - Previously stored local favorites flag.
       */
      const storedVal = localStorage.getItem('app_localFavesEnabled');

      if (storedVal !== null) {
        setLocalFavesEnabled(storedVal === 'true');
      } else {
        /**
         * Account lookup.
         * @type {any[]} - Connections checked for anonymous access.
         */
        const accounts = await getActiveAccounts();
        /**
         * Anonymous mode.
         * @type {boolean} - Whether all accounts lack credentials.
         */
        const onlyAnonymous =
          accounts.length > 0 && accounts.every((acc) => !acc.apiKey || acc.apiKey.trim() === '');

        setLocalFavesEnabled(onlyAnonymous);
        localStorage.setItem('app_localFavesEnabled', onlyAnonymous.toString());
      }
    };

    initLocalFavesSetting();
  }, []);

  /**
   * Switches local favorites.
   * @param {import('react').ChangeEvent<HTMLInputElement>} e - Change to the favorites checkbox.
   */
  const handleToggleLocalFaves = (e) => {
    /**
     * Requested preference.
     * @type {boolean} - New checkbox state.
     */
    const isChecked = e.target.checked;
    setLocalFavesEnabled(isChecked);
    localStorage.setItem('app_localFavesEnabled', isChecked.toString());
  };

  /**
   * Switches automatic refresh.
   * @param {React.ChangeEvent<HTMLInputElement>} e - Change to the refresh checkbox.
   */
  const handleToggleAutoRefresh = (e) => {
    const isChecked = e.target.checked;
    setAutoRefreshEnabled(isChecked);
    localStorage.setItem('app_autoRefreshEnabled', isChecked ? 'true' : 'false');
  };

  /**
   * Saves a player option.
   * @param {string} key - Storage key for the option.
   * @param {Dispatch<SetStateAction<boolean>>} setter - Updates the corresponding control.
   * @param {boolean} value - New enabled state.
   */
  const handlePlyrSettingChange = (key, setter, value) => {
    setter(value);
    localStorage.setItem(key, value ? 'true' : 'false');
  };

  /**
   * Updates storage preferences.
   * @param {import('react').ChangeEvent<HTMLInputElement>} event - Change to the storage checkbox.
   */
  const handleSettingsChange = async (event) => {
    /**
     * Requested preference.
     * @type {boolean} - New checkbox state.
     */
    const isChecked = event.target.checked;
    setIsRequestingStorage(true);
    try {
      if (isChecked && !(await checkPersistentStorage()) && !(await requestPersistentStorage())) {
        return;
      }
      await updateSystemSettings(maxItemsLimit, isChecked ? 1 : 0);
      setIsPersistent(isChecked);
    } finally {
      setIsRequestingStorage(false);
    }
  };

  /**
   * Changes the cache limit.
   * @param {import('react').ChangeEvent<HTMLInputElement>} event - Edit to the item count input.
   */
  const handleLimitChange = async (event) => {
    /**
     * Requested capacity.
     * @type {number} - Item limit parsed from the input.
     */
    const val = parseInt(event.target.value, 10);
    setMaxItemsLimit(val);
    await updateSystemSettings(val, isPersistent ? 1 : 0);
  };

  /**
   * It handles exporting the favorites list to a JSON file.
   */
  const handleExportLocalFaves = async () => {
    if (isProcessingFaves) return;
    setIsProcessingFaves(true);
    try {
      // Retrieves the favorites array directly from the API/Database.
      const faves = await exportLocalFaves();

      if (!faves || faves.length === 0) {
        alert(t('noExport'));
        setIsProcessingFaves(false);
        return;
      }

      const blob = new Blob([JSON.stringify(faves, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `philomena-local-faves-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      logger.error(err);
      alert(t('exportError'));
    } finally {
      setIsProcessingFaves(false);
    }
  };

  /**
   * It handles importing a favorites list from a JSON file.
   * @param {import('react').ChangeEvent<HTMLInputElement>} event - File selection containing exported favorites.
   */
  const handleImportLocalFaves = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsProcessingFaves(true);
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const json = JSON.parse(typeof e.target?.result === 'string' ? e.target.result : '');

        if (!Array.isArray(json)) {
          alert(t('invalidFavorites'));
          return;
        }

        const successCount = await importLocalFaves(json);
        await alert(t('importedFavorites', { count: successCount }));

        // Reload the page to update the application status.
        location.reload();
      } catch (err) {
        logger.error(err);
        alert(t('importError'));
      } finally {
        setIsProcessingFaves(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    reader.readAsText(file);
  };

  /**
   * Resets the entire Local Favorites database.
   */
  const handleResetLocalFaves = async () => {
    if (isProcessingFaves) return;

    // Confirmation alert using confirm
    if (await confirm(t('resetPrompt'))) {
      setIsProcessingFaves(true);
      try {
        await clearLocalFaves();
        await alert(t('resetSuccess'));
        // Reload the page to clear the UI.
        location.reload();
      } catch (err) {
        logger.error(err);
        alert(t('resetError'));
      } finally {
        setIsProcessingFaves(false);
      }
    }
  };

  useEffect(() => {
    localStorage.setItem('app_recVideoMode', recVideoMode.toString());
  }, [recVideoMode]);

  return (
    <div className="fade-in pt-3">
      <div className="card no-anim">
        <div className="card-header fw-bold">{t('appStorageSettings')}</div>
        <div className="card-body">
          <div className="mb-3">
            <label className="form-label" htmlFor="appLanguage">
              {t('language')}
            </label>
            <select
              className="form-select"
              id="appLanguage"
              value={preference}
              onChange={(event) => setLanguage(event.target.value)}
            >
              <option value="auto">
                {t('automatic')} — {languageOptions[resolveLanguage('auto')].label}
              </option>
              {languages.map((code) => (
                <option key={code} value={code} lang={code}>
                  {languageOptions[code].label}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-3">
            <label className="form-label">{t('maximumCachedItems')}</label>
            <input
              type="number"
              className="form-control"
              value={maxItemsLimit}
              onChange={handleLimitChange}
              disabled={isLoading || isRequestingStorage || isPersistent}
              step="1000"
            />
            <small className="text-muted">{t('cacheLimitHelp')}</small>
          </div>
          <div className="form-check form-switch mb-2">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="persistSwitch"
              checked={isPersistent}
              onChange={handleSettingsChange}
              disabled={isLoading || isRequestingStorage}
            />
            <label className="form-check-label" htmlFor="persistSwitch">
              {t('skipCleanup')}
            </label>
          </div>
          <fieldset className="mt-3 pt-3 border-top">
            <div className="form-check form-switch">
              <input
                className="form-check-input"
                id="imageMemory"
                type="checkbox"
                role="switch"
                checked={memory.enabled}
                onChange={(event) => updateMemory({ enabled: event.target.checked })}
              />
              <label className="form-check-label fw-semibold" htmlFor="imageMemory">
                {t('keepImagesInMemory')}
              </label>
            </div>
            <select
              className="form-select"
              aria-label={t('keepImagesInMemory')}
              value={Number(memory.worker)}
              onChange={(e) => updateMemory({ worker: e.target.value === '1' })}
            >
              <option value="0">{t('keepImagesInMemory')}</option>
              <option value="1">Service Worker · Cache Storage</option>
            </select>
            <small className="text-muted">{t('imageMemoryHelp')}</small>
            {
              /** Boolean display preferences. @type {const} - Storage fields with localized labels. */ ([
                'staticVideo',
                'reloadTabs',
              ]).map((field) => (
                <label className="d-block mt-2" key={field}>
                  <input
                    type="checkbox"
                    checked={memory[field]}
                    onChange={(e) => updateMemory({ [field]: e.target.checked })}
                  />{' '}
                  {t(field)}
                </label>
              ))
            }
            {offline.size > 0 && (
              <div className="mt-3">
                OPFS · {t('corsBlocklist')}{' '}
                <button className="btn btn-sm btn-secondary" onClick={() => retryOffline()}>
                  {t('retryAllBoards')}
                </button>
                {[...offline].map((board) => (
                  <div key={board}>
                    {board}{' '}
                    <button className="btn btn-sm btn-link" onClick={() => retryOffline(board)}>
                      {t('retry')}
                    </button>
                  </div>
                ))}
              </div>
            )}
            {
              /**
               * Memory controls.
               * @type {const} - Keys for entry count and size limits.
               */ (['count', 'size']).map((field) => {
                const limit = imageLimits[field];
                return (
                  <div className="mt-2" key={field}>
                    <label htmlFor={'imageMemory-' + field}>
                      {t(field === 'count' ? 'maxImages' : 'maxSize')} ({limit.min}–{limit.max}) ·{' '}
                      <strong>{memory[field]}</strong>
                    </label>
                    <input
                      type="range"
                      className="form-range"
                      id={'imageMemory-' + field}
                      min={limit.min}
                      max={limit.max}
                      disabled={!memory.enabled}
                      value={memory[field]}
                      onChange={(event) => updateMemory({ [field]: event.target.valueAsNumber })}
                    />
                  </div>
                );
              })
            }
          </fieldset>
          <section className="mt-3 pt-3 border-top" aria-labelledby="corsBlocklist">
            <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
              <h3 id="corsBlocklist" className="fs-6 fw-semibold mb-0">
                {t('corsBlocklist')} ({blockedBoards.size})
              </h3>
              {blockedBoards.size > 1 && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => retryMedia()}
                >
                  {t('retryAllBoards')}
                </button>
              )}
            </div>
            {blockedBoards.size > 0 && (
              <ul className="list-unstyled mb-0">
                {[...blockedBoards].sort().map((board) => (
                  <li
                    key={board}
                    className="d-flex align-items-center justify-content-between gap-2 mt-2 flex-wrap"
                  >
                    <bdi className="text-break" dir="ltr">
                      {board}
                    </bdi>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => retryMedia(board)}
                    >
                      {t('retry')}
                      <span className="visually-hidden"> {board}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <div className="form-check form-switch mt-3 pt-3 border-top">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="galleryHoverSwitch"
              checked={hoverEnabled}
              disabled={isLoading}
              onChange={(e) => {
                setHoverEnabled(e.target.checked);
                localStorage.setItem('app_galleryHover', String(e.target.checked));
              }}
            />
            <label className="form-check-label fw-semibold" htmlFor="galleryHoverSwitch">
              {t('galleryHover')}
            </label>
          </div>
          <div className="mt-2" style={{ maxWidth: '22rem' }}>
            <label className="form-label mb-0" htmlFor="galleryHoverDelay">
              {t('hoverDelay')} (
              {new Intl.NumberFormat(locale, {
                style: 'unit',
                unit: 'second',
                unitDisplay: 'short',
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }).format(hoverDelay / 1000)}
              )
            </label>
            <input
              className="form-range"
              id="galleryHoverDelay"
              type="range"
              min={0}
              max={maxHoverDelay}
              step={100}
              value={hoverDelay}
              aria-valuetext={`${hoverDelay / 1000} seconds`}
              disabled={isLoading || !hoverEnabled}
              onChange={(e) => {
                setHoverDelay(e.target.valueAsNumber);
                localStorage.setItem('app_galleryHoverDelay', e.target.value);
              }}
            />
          </div>
          <div
            className="form-check form-switch mt-3 pt-3 border-top"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="inAppViewerSwitch"
              checked={inAppViewer}
              onChange={(e) => {
                setInAppViewer(e.target.checked);
                localStorage.setItem('app_inAppViewer', String(e.target.checked));
              }}
              disabled={isLoading}
            />
            <label
              className="form-check-label fw-semibold text-primary"
              htmlFor="inAppViewerSwitch"
            >
              {t('enableInAppImageViewer')}
            </label>
          </div>
          <div className="form-check form-switch mt-2">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="inAppProfileViewerSwitch"
              checked={inAppProfileViewer}
              onChange={(e) => {
                setInAppProfileViewer(e.target.checked);
                localStorage.setItem('app_inAppProfileViewer', String(e.target.checked));
              }}
              disabled={isLoading}
            />
            <label
              className="form-check-label fw-semibold text-primary"
              htmlFor="inAppProfileViewerSwitch"
            >
              {t('enableInAppProfileViewer')}
            </label>
          </div>
          <div className="form-check form-switch mt-2">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="appOnlyMenu"
              checked={appOnlyMenu}
              disabled={isLoading}
              onChange={(event) => setAppOnlyMenu(event.target.checked)}
            />
            <label className="form-check-label fw-semibold text-primary" htmlFor="appOnlyMenu">
              {t('appOnlyMenu')}
            </label>
          </div>
          <div className="form-check form-switch my-3">
            <input
              className="form-check-input"
              type="checkbox"
              id="autoRefreshToggle"
              checked={autoRefreshEnabled}
              onChange={handleToggleAutoRefresh}
            />
            <label className="form-check-label fw-bold" htmlFor="autoRefreshToggle">
              {t('autoRefresh')}
            </label>
            <div className="form-text text-muted small">{t('autoRefreshHelp')}</div>
          </div>
          <div className="form-check form-switch mb-4">
            <input
              type="checkbox"
              className="form-check-input"
              id="videoModeCheck"
              checked={recVideoMode}
              onChange={(e) => setRecVideoMode(e.target.checked)}
            />
            <label
              className="form-check-label fw-bold"
              htmlFor="videoModeCheck"
              style={{ color: 'var(--app-text)' }}
            >
              {t('videoMode')}
            </label>
            <div className="form-text" style={{ color: 'var(--app-text)' }}>
              {t('videoModeHelp')}
            </div>
          </div>
        </div>
      </div>

      <div className="card no-anim mt-4">
        <div className="card-header fw-bold">{t('videoPlayerSettings')}</div>
        <div className="card-body">
          <div className="form-check form-switch mb-2">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="plyrAutoplaySwitch"
              checked={plyrAutoplay}
              onChange={(e) =>
                handlePlyrSettingChange('app_plyrAutoplay', setPlyrAutoplay, e.target.checked)
              }
            />
            <label className="form-check-label fw-semibold" htmlFor="plyrAutoplaySwitch">
              {t('autoplayVideos')}
            </label>
          </div>
          <div className="form-check form-switch mb-2">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="plyrMutedSwitch"
              checked={plyrMuted}
              onChange={(e) =>
                handlePlyrSettingChange('app_plyrMuted', setPlyrMuted, e.target.checked)
              }
            />
            <label className="form-check-label fw-semibold" htmlFor="plyrMutedSwitch">
              {t('startMuted')}
            </label>
          </div>
          <div className="form-check form-switch mb-2">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="plyrLoopSwitch"
              checked={plyrLoop}
              onChange={(e) =>
                handlePlyrSettingChange('app_plyrLoop', setPlyrLoop, e.target.checked)
              }
            />
            <label className="form-check-label fw-semibold" htmlFor="plyrLoopSwitch">
              {t('loopVideos')}
            </label>
          </div>
          <div className="form-check form-switch mb-2">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="plyrHideControlsSwitch"
              checked={plyrHideControls}
              onChange={(e) =>
                handlePlyrSettingChange(
                  'app_plyrHideControls',
                  setPlyrHideControls,
                  e.target.checked,
                )
              }
            />
            <label className="form-check-label fw-semibold" htmlFor="plyrHideControlsSwitch">
              {t('hideControls')}
            </label>
          </div>
          <div
            className="form-check form-switch mt-3 pt-3 border-top"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="plyrStorageSwitch"
              checked={plyrStorage}
              onChange={(e) =>
                handlePlyrSettingChange('app_plyrStorage', setPlyrStorage, e.target.checked)
              }
            />
            <label
              className="form-check-label fw-semibold text-primary"
              htmlFor="plyrStorageSwitch"
            >
              {t('enablePlayerLocalStorage')}
            </label>
          </div>
        </div>
      </div>

      <div className="card no-anim mt-4">
        <div className="card-header fw-bold">{t('localFavoritesManagement')}</div>
        <div className="card-body">
          <div className={`form-check form-switch${localFavesEnabled ? ' mb-4' : ''}`}>
            <input
              className="form-check-input"
              type="checkbox"
              id="localFavesToggle"
              checked={localFavesEnabled}
              onChange={handleToggleLocalFaves}
            />
            <label className="form-check-label fw-bold text-info" htmlFor="localFavesToggle">
              {t('enableLocalFavorites')}
            </label>
            <div className="form-text text-muted small">{t('localFavoritesHelp')}</div>
          </div>

          {localFavesEnabled && (
            <div
              className="d-flex flex-column gap-3 border-top pt-3"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <div className="d-flex align-items-center flex-wrap gap-2">
                <input
                  type="file"
                  accept=".json"
                  style={{ display: 'none' }}
                  ref={fileInputRef}
                  onChange={handleImportLocalFaves}
                  disabled={isProcessingFaves}
                />

                <button
                  className="btn btn-sm btn-primary fw-bold"
                  onClick={handleExportLocalFaves}
                  disabled={isProcessingFaves}
                >
                  <i className="fa-solid fa-file-export me-2"></i>
                  {t('exportJSON')}
                </button>

                <button
                  className="btn btn-sm btn-outline-primary fw-bold"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessingFaves}
                >
                  <i className="fa-solid fa-file-import me-2"></i>
                  {t('importJSON')}
                </button>

                <div className="ms-auto">
                  <button
                    className="btn btn-sm btn-danger fw-bold"
                    onClick={handleResetLocalFaves}
                    disabled={isProcessingFaves}
                  >
                    <i className="fa-solid fa-trash me-2"></i>
                    {t('resetAll')}
                  </button>
                </div>
              </div>

              {isProcessingFaves && (
                <div className="text-center text-primary mt-2">
                  <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                  <span className="fw-bold small">{t('processing')}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
