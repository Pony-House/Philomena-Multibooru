import { notifyScanError } from '../../services/notify.js';
import { shell } from '../../tabEvents.js';
import { t } from '../../i18n.js';
import { useState, useEffect, useRef } from 'react';
import { logger } from '../../Console.mjs';
import { searchImagesApi } from '../../services/api/Images.js';
import { geString, parseQueryResults } from '../../queries/globalTags.js';
import { runScanner, ScannerError } from './scannerLock.js';
import { swManager } from '../../sw/browser/sw.mjs';

// Browser timers use a signed 32-bit delay in milliseconds.
const maxMinutes = Math.floor(2147483647 / 60000);
/**
 * Bounds the scan interval.
 * @param {number} value - Requested delay in minutes.
 */
const clampMinutes = (value) =>
  Number.isFinite(value) ? Math.min(maxMinutes, Math.max(30, Math.floor(value))) : 30;
// Chromium can deny notification access inside a frame even when the shell has permission.
const notificationHost = shell
  ? /** Same-origin PWA shell. @type {Window & typeof globalThis} - Window owning notification permission. */ (
      window.parent
    )
  : window;
const readPermission = () =>
  typeof notificationHost.Notification === 'undefined'
    ? 'unsupported'
    : notificationHost.Notification.permission;

/** Share the same polling session between the settings page and the standalone shortcut.
 * @param {{ accounts: import('../../services/api/System.js').Account[], visibleBoorus: string[], onGoHome: () => void }} options - Selected board accounts and fallback navigation.
 * @param {boolean} [background] - Report startup failures by toast for the toolbar session. Defaults to false.
 */
function useNotificationScanner({ accounts, visibleBoorus, onGoHome }, background = false) {
  const [permission, setPermission] = useState(readPermission);

  /**
   * Scan frequency.
   * @type {UseStateTemplate<number>} - Minutes between checks.
   */
  const [intervalMinutes, setIntervalMinutes] = useState(() => {
    /**
     * Stored interval.
     * @type {string | null} - Previous delay read from browser storage.
     */
    const saved = localStorage.getItem('app_notifInterval');
    return clampMinutes(Number(saved));
  });

  /**
   * Notification destination.
   * @type {UseStateTemplate<'app' | 'booru'>} - Where a click opens the match.
   */
  const [clickAction, setClickAction] = useState(
    /**
     * Persisted destination.
     * @type {() => 'booru'|'app'} - Saved click preference.
     */ () => {
      return localStorage.getItem('app_notifAction') === 'booru' ? 'booru' : 'app';
    },
  );

  /**
   * Scanner mode.
   * @type {UseStateTemplate<'default' | 'watched' | 'custom'>} - Preset or custom query selection.
   */
  const [searchType, setSearchType] = useState(
    /**
     * Stored mode.
     * @type {() => 'default' | 'watched' | 'custom'} - Previously selected search type.
     */ () => {
      /**
       * Saved search preference.
       * @type {string | null} - Value read during scanner initialization.
       */
      const saved = localStorage.getItem('app_notifSearchType');
      return saved === 'watched' || saved === 'custom' ? saved : 'default';
    },
  );

  /**
   * Custom scan.
   * @type {UseStateTemplate<string>} - User-supplied tag expression.
   */
  const [customQuery, setCustomQuery] = useState(() => {
    return localStorage.getItem('app_notifCustomQuery') || '';
  });

  /**
   * Audio preference.
   * @type {UseStateTemplate<boolean>} - Whether matches trigger a sound.
   */
  const [enableSound, setEnableSound] = useState(() => {
    return localStorage.getItem('app_notifSound') !== 'false';
  });

  /**
   * Scanner status.
   * @type {UseStateTemplate<boolean>} - Whether periodic checks are running.
   */
  const [isActive, setIsActive] = useState(false);

  const [lastChecked, setLastChecked] = useState(
    /** Scan history. @type {Date | null} - Time of the latest check. */ (null),
  );

  /**
   * Failure notice.
   * @type {UseStateTemplate<string>} - Problem reported by the scanner.
   */
  const [scanError, setScanError] = useState('');

  /**
   * Startup progress.
   * @type {UseStateTemplate<boolean>} - Whether scanner activation is pending.
   */
  const [isStarting, setIsStarting] = useState(false);

  const session = useRef(
    /** Cancellation handle. @type {AbortController | null} - Controller for the current scanning session. */ (
      null
    ),
  );
  // Keep successful checks across account list refreshes within the same session.
  const baseline = useRef(
    /** Scan history. @type {Map<string,number>} - Latest acknowledged image ID per board. */ (
      new Map()
    ),
  );
  const hasBoard = accounts.some((account) => visibleBoorus.includes(account.booruUrl));
  const query = parseQueryResults(
    searchType === 'custom'
      ? customQuery.trim()
      : searchType === 'watched'
        ? 'my:watched'
        : geString,
  );
  const canStart = hasBoard && (searchType !== 'custom' || !!customQuery.trim());

  useEffect(() => {
    const refresh = () => setPermission(readPermission());
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      session.current?.abort();
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    if (permission !== 'granted' || !canStart) session.current?.abort();
  }, [permission, canStart]);

  const requestPermission = async () => {
    setScanError('');
    try {
      setPermission(await notificationHost.Notification.requestPermission());
    } catch {
      setScanError(t('permissionError'));
    }
  };

  const toggleScanner = async () => {
    if (session.current) {
      session.current.abort();
      return;
    }
    const controller = new AbortController();
    baseline.current = new Map();
    session.current = controller;
    setIsStarting(true);
    setLastChecked(null);
    setScanError('');
    try {
      await runScanner(query, controller.signal, () => {
        setIsActive(true);
        setIsStarting(false);
      });
    } catch (error) {
      if (!controller.signal.aborted) {
        const message = error instanceof ScannerError ? error.message : t('scanError');
        if (background) notifyScanError(message);
        else setScanError(message);
      }
    } finally {
      session.current = null;
      setIsActive(false);
      setIsStarting(false);
    }
  };

  /**
   * Announces new matches.
   * @param {string} booruUrl - Board that produced the matches.
   * @param {string} title - Notification heading.
   * @param {string} body - Message describing the matches.
   * @returns {Promise<void>} Resolves after the browser accepts the notification.
   */
  const sendNotification = async (booruUrl, title, body) => {
    if (readPermission() !== 'granted') throw new Error('Notification permission revoked');
    const options = {
      body,
      icon: '/icon/512.png',
      silent: true,
      data: clickAction === 'booru' ? { url: new URL(booruUrl).origin } : { philomenaScan: true },
    };
    const registration = swManager.isSwAvailable ? swManager.registration : null;
    if (registration?.active && typeof registration.showNotification === 'function') {
      await registration.showNotification(title, options);
    } else {
      const notification = new notificationHost.Notification(title, options);
      /**
       * Handles notification activation.
       * @param {Event} e - Browser click event on the notification.
       */
      notification.onclick = (e) => {
        e.preventDefault();
        notification.close();

        if (clickAction === 'booru') {
          open(booruUrl, '_blank', 'noopener,noreferrer');
        } else {
          if (shell) {
            shell?.winEmit('add', { path: '/', focus: true });
            return;
          }
          const opened = window.open('/', '_blank');
          if (opened) {
            opened.opener = null;
            opened.focus();
          } else {
            window.focus();
            onGoHome();
          }
        }
      };
    }
    if (enableSound) {
      try {
        /**
         * Alert sound.
         * @type {HTMLAudioElement} - Audio object used for new matches.
         */
        const audio = new Audio('/sounds/notification.mp3');
        audio.play().catch((err) => logger.warn('Audio playback prevented by browser:', err));
      } catch (err) {
        logger.error('Failed to play notification sound:', err);
      }
    }
  };

  useEffect(() => {
    const scan = session.current;
    if (!isActive || !scan || permission !== 'granted') return;
    const controller = new AbortController();
    const { signal } = controller;
    const cancel = () => controller.abort();
    scan.signal.addEventListener('abort', cancel, { once: true });
    const selected = accounts.filter((account) => visibleBoorus.includes(account.booruUrl));
    /**
     * Scan baseline.
     * @type {Map<string, number>} - Last observed result per board.
     */
    const lastSeen = baseline.current;
    /**
     * Scheduled check.
     * @type {ReturnType<typeof setTimeout> | undefined} - Timer handle used during cleanup.
     */
    let timer;
    const checkNewImages = async () => {
      if (signal.aborted || scan.signal.aborted) return;
      if (readPermission() !== 'granted') {
        setPermission(readPermission());
        return;
      }
      const failures = [];
      for (const acc of selected) {
        let host = t('scanError');
        try {
          host = new URL(acc.booruUrl).hostname;
          const data = await searchImagesApi(
            acc.booruUrl,
            acc.apiKey,
            query,
            1,
            1,
            'desc',
            'created_at',
            undefined,
            signal,
          );
          if (signal.aborted) return;
          const latest = data.images[0]?.id ?? 0;
          const previous = lastSeen.get(acc.booruUrl);
          const matched = previous !== undefined && latest > previous;
          if (matched) {
            await sendNotification(
              acc.booruUrl,
              t('newImages', { board: host }),
              searchType === 'watched'
                ? t('watchedMatch')
                : searchType === 'custom'
                  ? t('queryMatch')
                  : t('galleryMatch'),
            );
            if (signal.aborted) return;
          }
          lastSeen.set(acc.booruUrl, Math.max(previous ?? 0, latest));
          if (matched && swManager.isSwAvailable)
            swManager.emitMessage('FAVICON_UPDATE', { icon: 'alert' });
        } catch {
          if (signal.aborted) return;
          failures.push(host);
        }
      }
      setScanError(failures.length ? t('scanFailure', { boards: failures.join(', ') }) : '');
      setLastChecked(new Date());
      timer = setTimeout(checkNewImages, clampMinutes(intervalMinutes) * 60000);
    };
    checkNewImages();
    return () => {
      clearTimeout(timer);
      scan.signal.removeEventListener('abort', cancel);
      cancel();
    };
  }, [isActive, intervalMinutes, permission, visibleBoorus, accounts, query, searchType]);

  return {
    permission,
    intervalMinutes,
    setIntervalMinutes,
    clickAction,
    setClickAction,
    searchType,
    setSearchType,
    customQuery,
    setCustomQuery,
    enableSound,
    setEnableSound,
    isActive,
    lastChecked,
    scanError,
    isStarting,
    hasBoard,
    canStart,
    requestPermission,
    toggleScanner,
  };
}

/** Run the saved scan for the lifetime of the toolbar toggle without mounting a page.
 * @param {{accounts: import('../../services/api/System.js').Account[], visibleBoorus:string[],onGoHome:()=>void,onStop:()=>void}} props - Session snapshot, notification destination and cleanup callback.
 */
export function ToolbarScan(props) {
  const { permission, canStart, hasBoard, toggleScanner, scanError } = useNotificationScanner(
    props,
    true,
  );
  const { onStop } = props;
  useEffect(() => {
    if (permission !== 'granted' || !canStart) {
      notifyScanError(
        !hasBoard
          ? t('activeBoard')
          : permission !== 'granted'
            ? t('deniedNotifications')
            : t('scanError'),
      );
      onStop();
      return;
    }
    // Defer until the mount survives React's development cleanup pass.
    const timer = setTimeout(() => {
      void toggleScanner().finally(onStop);
    }, 0);
    return () => clearTimeout(timer);
  }, [canStart, permission]);
  useEffect(() => {
    if (scanError) notifyScanError(scanError);
  }, [scanError]);
  return null;
}

/**
 * Renders notification controls.
 * @param {{ accounts: import('../../services/api/System.js').Account[], visibleBoorus: string[], onClose: () => void, onGoHome: () => void }} props - Accounts available for scanning.
 * @returns {import('react').JSX.Element} - Scanner settings and status panel.
 */
export const NotificationsMode = ({ accounts, visibleBoorus, onClose, onGoHome }) => {
  const {
    permission,
    intervalMinutes,
    setIntervalMinutes,
    clickAction,
    setClickAction,
    searchType,
    setSearchType,
    customQuery,
    setCustomQuery,
    enableSound,
    setEnableSound,
    isActive,
    lastChecked,
    scanError,
    isStarting,
    hasBoard,
    canStart,
    requestPermission,
    toggleScanner,
  } = useNotificationScanner({ accounts, visibleBoorus, onGoHome });
  useEffect(() => {
    localStorage.setItem('app_notifInterval', intervalMinutes.toString());
  }, [intervalMinutes]);

  useEffect(() => {
    localStorage.setItem('app_notifAction', clickAction);
  }, [clickAction]);

  useEffect(() => {
    localStorage.setItem('app_notifSound', enableSound.toString());
  }, [enableSound]);

  useEffect(() => {
    localStorage.setItem('app_notifSearchType', searchType);
  }, [searchType]);

  useEffect(() => {
    localStorage.setItem('app_notifCustomQuery', customQuery);
  }, [customQuery]);

  const available = permission === 'granted' && !isStarting && (isActive || canStart);
  useEffect(() => {
    if (!shell) return;
    const toggle = () => {
      if (available) void toggleScanner();
    };
    shell.on('win:toggle-scan', toggle);
    return () => {
      shell?.off('win:toggle-scan', toggle);
    };
  });
  useEffect(() => {
    shell?.winEmit('scanner', { available, active: isActive });
  }, [available, isActive]);
  useEffect(() => () => shell?.winEmit('scanner', { available: false, active: false }), []);

  /**
   * Updates the polling interval.
   * @param {import('react').ChangeEvent<HTMLInputElement>} e - Change to the minutes input.
   * @returns {void} - Updates the interval in place.
   */
  const handleIntervalChange = (e) => {
    /**
     * Parsed delay.
     * @type {number} - Minutes entered in the scanner controls.
     */
    let val = parseInt(e.target.value, 10);
    if (isNaN(val)) val = 30;
    setIntervalMinutes(val);
  };

  const enforceMinimum = () => {
    setIntervalMinutes(clampMinutes(intervalMinutes));
  };

  return (
    <div
      className="container-fluid d-flex flex-column justify-content-center align-items-center pt-5"
      style={{ color: 'var(--app-text)' }}
    >
      <div
        className="card no-anim shadow-lg border-0 p-5 text-center"
        style={{ backgroundColor: 'var(--app-surface)', maxWidth: '500px', width: '100%' }}
      >
        <div className="mb-4" style={{ fontSize: '4rem' }}>
          ⏰
        </div>
        <h2 className="fw-bold mb-4">{t('notificationMode')}</h2>

        {permission === 'unsupported' && (
          <div role="alert" className="alert alert-warning">
            {t('unavailableNotifications')}
          </div>
        )}
        {!hasBoard && (
          <div role="status" className="alert alert-info">
            {t('activeBoard')}
          </div>
        )}
        {permission === 'denied' && (
          <div className="alert alert-danger fw-semibold small mb-4">
            {t('deniedNotifications')}
          </div>
        )}

        {permission === 'default' && (
          <div className="mb-4">
            <p className="text-muted fw-semibold small mb-2">{t('askNotifications')}</p>
            <button className="btn btn-primary fw-bold w-100" onClick={requestPermission}>
              {t('allowNotifications')}
            </button>
          </div>
        )}

        {scanError && (
          <div className="alert alert-danger py-2 px-3 text-sm fw-bold" role="alert">
            {scanError}
          </div>
        )}

        <div className="mb-3 text-start">
          <label className="form-label fw-bold">{t('searchType')}</label>
          <select
            className="form-select fw-semibold"
            style={{ backgroundColor: 'var(--app-bg)', color: 'var(--app-text)' }}
            value={searchType}
            onChange={(e) =>
              setSearchType(
                /** Query selection. @type {'default' | 'watched' | 'custom'} - Search type chosen in the menu. */ (
                  e.target.value
                ),
              )
            }
            disabled={isActive || isStarting}
          >
            <option value="default">
              {t('defaultGallery')}
              {geString})
            </option>
            <option value="watched">{t('watchList')}</option>
            <option value="custom">{t('customQuery')}</option>
          </select>
        </div>

        {searchType === 'custom' && (
          <div className="mb-3 text-start">
            <label className="form-label fw-bold">{t('customQuery')}</label>
            <input
              type="text"
              className="form-control fw-semibold"
              style={{ backgroundColor: 'var(--app-bg)', color: 'var(--app-text)' }}
              value={customQuery}
              onChange={(e) => setCustomQuery(e.target.value)}
              disabled={isActive || isStarting}
              placeholder={t('queryExample')}
            />
            <div className="form-text text-danger small mt-2 fw-bold">
              <i className="fa-solid fa-triangle-exclamation"></i> {t('queryWarning')}
            </div>
          </div>
        )}

        <div className="mb-3 text-start">
          <label className="form-label fw-bold">{t('checkInterval')}</label>
          <div className="input-group">
            <input
              type="number"
              className="form-control text-center fw-bold"
              style={{ backgroundColor: 'var(--app-bg)', color: 'var(--app-text)' }}
              value={intervalMinutes}
              onChange={handleIntervalChange}
              onBlur={enforceMinimum}
              min="30"
              max={maxMinutes}
              disabled={isActive || isStarting}
            />
          </div>
          <div className="form-text small" style={{ color: 'var(--app-text)' }}>
            {t('intervalHelp')}
          </div>
        </div>

        <div className="mb-4 text-start">
          <label className="form-label fw-bold">{t('notificationClick')}</label>
          <select
            className="form-select fw-semibold"
            style={{ backgroundColor: 'var(--app-bg)', color: 'var(--app-text)' }}
            value={clickAction}
            onChange={(e) =>
              setClickAction(
                /** Destination selection. @type {'app' | 'booru'} - Click action chosen in the menu. */ (
                  e.target.value
                ),
              )
            }
            disabled={isActive || isStarting}
          >
            <option value="app">{t('openHome')}</option>
            <option value="booru">{t('openBoard')}</option>
          </select>
        </div>

        <div className="mb-4 text-start">
          <div className="form-check form-switch">
            <input
              className="form-check-input"
              type="checkbox"
              id="enableSoundSwitch"
              checked={enableSound}
              onChange={(e) => setEnableSound(e.target.checked)}
              disabled={isActive || isStarting}
            />
            <label className="form-check-label fw-bold" htmlFor="enableSoundSwitch">
              {t('sound')}
            </label>
          </div>
        </div>

        {permission === 'granted' && (
          <button
            className={`btn fw-bold w-100 py-2 ${isActive ? 'btn-danger' : 'btn-success'}`}
            id="scan-toggle"
            aria-pressed={isActive}
            onClick={toggleScanner}
            disabled={isStarting || (!isActive && !canStart)}
          >
            {isStarting ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                ></span>
                {t('waiting')}
              </>
            ) : isActive ? (
              t('stopScan')
            ) : (
              t('startScan')
            )}
          </button>
        )}

        {isActive && lastChecked && (
          <div className="mt-4 text-muted small fw-semibold">
            {t('running')} {lastChecked.toLocaleTimeString(document.documentElement.lang)}
          </div>
        )}

        <div className="alert alert-warning d-flex align-items-center mt-3 shadow-sm" role="alert">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            fill="currentColor"
            className="bi bi-exclamation-triangle-fill flex-shrink-0 me-2"
            viewBox="0 0 16 16"
            role="img"
            aria-label={t('warning')}
          >
            <path d="M8.982 1.566a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767L8.982 1.566zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5zm.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2z" />
          </svg>
          <div>
            <strong>{t('note')}</strong> {t('keepOpen')}
          </div>
        </div>

        <hr className="my-4" style={{ borderColor: 'var(--app-border)' }} />

        <button className="btn btn-outline-secondary btn-sm fw-bold w-100" onClick={onClose}>
          {t('closeNotifications')}
        </button>
      </div>
    </div>
  );
};
