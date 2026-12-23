import { useEffect, useState } from 'react';
import { confirm } from 'tiny-essentials/webTemplates/bootstrap/5.3/html/BootstrapDialogs';

import {
  addAccount,
  clearSpecificBooruCache,
  deleteAccount,
  deleteAllAccounts,
  getAllAccounts,
  getSystemSettings,
} from '../../services/api/System.js';
import { checkPersistentStorage, requestPersistentStorage } from './persistentStorage.js';
import { fixBooruUrl } from '../../services/api/utils.js';

/**
 * Board connection.
 * @typedef {import('../../services/api/System.js').Account} Account - Account used to query a Philomena instance.
 */

/**
 * Manages board connections.
 * @param {{loadAccounts:()=>Promise<void>, setMaxItemsLimit: (limit:number)=>void, setIsPersistent: (persistent:boolean)=>void, setActiveTab: (tab:string)=>void, isLoading:boolean, setIsLoading:(loading:boolean)=>void}} props - Account refresh and loading controls.
 */
export const Accounts = ({
  setMaxItemsLimit,
  setIsPersistent,
  setActiveTab,
  isLoading,
  setIsLoading,
  loadAccounts,
}) => {
  const [accountsList, setAccountsList] = useState(
    /** Configured boards. @type {Account[]} - Accounts loaded from browser storage. */ ([]),
  );

  /**
   * Address draft.
   * @type {UseStateTemplate<string>} - Board host entered in the form.
   */
  const [urlInput, setUrlInput] = useState('');

  /**
   * Credential draft.
   * @type {UseStateTemplate<string>} - Optional key for authenticated requests.
   */
  const [keyInput, setKeyInput] = useState('');

  /**
   * Risk acknowledgment.
   * @type {UseStateTemplate<boolean>} - Whether the user accepted the warning.
   */
  const [acceptRisk, setAcceptRisk] = useState(false);

  /**
   * Validation feedback.
   * @type {UseStateTemplate<string>} - Problem shown in the account form.
   */
  const [errorMessage, setErrorMessage] = useState('');

  /**
   * Warning visibility.
   * @type {UseStateTemplate<boolean>} - Whether to show the account risk notice.
   */
  const [warnRisk, setWarnRisk] = useState(false);

  const [storageGranted, setStorageGranted] = useState(
    /** Persistence check. @type {boolean | null} - Browser grant status or null if unknown. */ (
      null
    ),
  );
  const [isRequestingStorage, setIsRequestingStorage] = useState(false);

  const refreshStorageStatus = async () => {
    const granted = await checkPersistentStorage();
    setStorageGranted(granted);
    return granted;
  };

  const enableStorage = async () => {
    setIsRequestingStorage(true);
    try {
      setStorageGranted(await requestPersistentStorage());
    } finally {
      setIsRequestingStorage(false);
    }
  };

  /**
   * Host input.
   * @type {string} - Board address stripped of its scheme.
   */
  const cleanHost = urlInput.trim().replace(/\/$/, '');

  /**
   * Scheme selection.
   * @type {boolean} - Whether the input resembles localhost or an IPv4 address.
   */
  const isLocal = /^(localhost|(\d{1,3}\.){3}\d{1,3})/i.test(cleanHost);

  /**
   * URL prefix.
   * @type {string} - Protocol chosen for the entered host.
   */
  const protocol = isLocal ? 'http://' : 'https://';

  /**
   * Board preview.
   * @type {string} - Complete address shown before saving.
   */
  const targetUrl = cleanHost ? `${protocol}${cleanHost}` : '';

  /**
   * Edits the board address.
   * @param {import('react').ChangeEvent<HTMLInputElement>} e - Change to the host input.
   * @returns {void} - Updates the draft in place.
   */
  const handleUrlChange = (e) => {
    /**
     * Address text.
     * @type {string} - Value read from the host input.
     */
    let val = e.target.value;

    val = val.replace(/^https?:\/\//i, '');
    setUrlInput(val);
  };

  /**
   * Saves a board connection.
   * @param {import('react').FormEvent<HTMLFormElement>} event - Account form submission.
   * @returns {Promise<void>} - Resolves after the save attempt.
   */
  const handleAddAccount = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (cleanHost && !isLoading && !isRequestingStorage) {
      /**
       * Account identity.
       * @type {string} - Canonical address used for comparison.
       */
      const normalizedUrl = fixBooruUrl(targetUrl);

      /**
       * Duplicate check.
       * @type {boolean} - Whether this board is already configured.
       */
      const urlExists = accountsList.some(
        (acc) => acc.booruUrl.replace(/\/$/, '') === normalizedUrl,
      );

      if (urlExists && !acceptRisk) {
        setErrorMessage(
          'This URL is already registered. Adding multiple accounts for the same website can result in an IP ban. Check the box below if you accept the risk.',
        );
        setWarnRisk(true);
        return;
      }

      setIsLoading(true);
      try {
        const apiKey = keyInput.trim();
        if (apiKey && !(await refreshStorageStatus())) {
          const activate = await confirm(
            'Enable persistent storage to help keep your local data? Your account will be saved either way.',
          );
          if (activate) await enableStorage();
        }

        await addAccount(normalizedUrl, apiKey);
        setUrlInput('');
        setKeyInput('');
        setAcceptRisk(false);
        setErrorMessage('');

        await loadAccounts();
        await loadData();
      } finally {
        setIsLoading(false);
      }
    }
  };

  /**
   * Removes a board connection.
   * @param {number} accountId - Local account key.
   * @param {string} booruUrl - Board address used to clean up preferences.
   */
  const handleRemoveAccount = async (accountId, booruUrl) => {
    setIsLoading(true);
    await deleteAccount(accountId);
    await clearSpecificBooruCache([booruUrl]);

    /**
     * Filter preferences.
     * @type {Record<string, number>} - Stored choices indexed by board.
     */
    const storedFilters = JSON.parse(localStorage.getItem('app_booruFilters') || '{}');
    if (storedFilters[booruUrl]) {
      delete storedFilters[booruUrl];
      localStorage.setItem('app_booruFilters', JSON.stringify(storedFilters));
    }
    await loadData();
  };

  /**
   * Clears configured accounts.
   * @returns {Promise<void>} - Resolves after confirmation and any deletion.
   */
  const handleClearAllAccounts = async () => {
    /**
     * Removal consent.
     * @type {boolean} - Whether to proceed with clearing accounts.
     */
    const isConfirmed = await confirm('Are you sure you want to delete all configured accounts?');
    if (isConfirmed) {
      setIsLoading(true);
      await deleteAllAccounts();
      await loadData();
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      /**
       * Account refresh.
       * @type {Account[]} - Records read after opening the panel.
       */
      const accData = await getAllAccounts();
      setAccountsList(accData);

      const sysData = await getSystemSettings();
      setMaxItemsLimit(sysData.maxItems);
      setIsPersistent(sysData.persistentStorage === 1);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    refreshStorageStatus();
  }, []);

  useEffect(() => {
    if (isRequestingStorage) return;
    window.addEventListener('focus', refreshStorageStatus);
    return () => window.removeEventListener('focus', refreshStorageStatus);
  }, [isRequestingStorage]);

  return (
    <div className="fade-in">
      {isLoading && (
        <div className="alert alert-info text-center">
          <div className="spinner-border spinner-border-sm me-2" role="status"></div>
          Processing database...
        </div>
      )}

      <div
        className="row pt-3"
        style={{ opacity: isLoading ? 0.6 : 1, pointerEvents: isLoading ? 'none' : 'auto' }}
      >
        <div className="col-md-6 mb-4">
          <div className="card no-anim h-100">
            <div className="card-header fw-bold" style={{ backgroundColor: 'var(--app-primary)' }}>
              Add New API Account
            </div>
            <div className="card-body">
              <form onSubmit={handleAddAccount}>
                <div className="mb-3">
                  <label className="form-label">Booru URL</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="derpibooru.org"
                    value={urlInput}
                    onChange={handleUrlChange}
                    required
                    disabled={isLoading}
                  />
                  {targetUrl && (
                    <small className="form-text text-primary d-block mt-1 fw-semibold">
                      Pointing to: {targetUrl}
                    </small>
                  )}
                </div>
                <div className="mb-3">
                  <label className="form-label">
                    API Key <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="Leave blank for an anonymous session"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    disabled={isLoading}
                  />
                  <small className="form-text d-block mt-2 mb-1">
                    {keyInput.trim().length > 0 ? (
                      <span className="text-success fw-bold">
                        <i className="fa-solid fa-check"></i> Adding as an API Account
                      </span>
                    ) : (
                      <span className="text-primary fw-bold">
                        <i className="fa-solid fa-user-secret"></i> Adding as an Anonymous Session
                      </span>
                    )}
                  </small>
                  <small className="form-text text-muted d-block mt-1">
                    You can find your API key at:{' '}
                    {targetUrl ? (
                      <a
                        href={`${targetUrl}/registrations/edit`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {targetUrl}/registrations/edit
                      </a>
                    ) : (
                      <span>[Booru URL]/registrations/edit</span>
                    )}
                  </small>
                </div>
                <div className="mb-3">
                  <small className="text-muted">
                    By adding an account, you agree to the app's{' '}
                    <button
                      type="button"
                      className="btn btn-link p-0 small fw-bold align-baseline"
                      onClick={() => setActiveTab('privacy')}
                    >
                      Privacy Policy & Terms of Use
                    </button>
                    .
                  </small>
                </div>
                {errorMessage && (
                  <div className="alert alert-danger py-2 px-3 text-sm" role="alert">
                    {errorMessage}
                  </div>
                )}
                {warnRisk && (
                  <div className="form-check mb-3">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="acceptRiskCheckbox"
                      checked={acceptRisk}
                      onChange={(e) => setAcceptRisk(e.target.checked)}
                      disabled={isLoading}
                    />
                    <label
                      className="form-check-label text-danger fw-semibold"
                      htmlFor="acceptRiskCheckbox"
                    >
                      I accept the risk of IP ban for multiple accounts on the same URL.
                    </label>
                  </div>
                )}
                <button
                  type="submit"
                  className="btn btn-primary w-100"
                  disabled={isLoading || isRequestingStorage}
                >
                  Save Account
                </button>
              </form>
              <button
                type="button"
                className="btn btn-outline-secondary w-100 mt-2"
                disabled={isLoading || isRequestingStorage || storageGranted === true}
                onClick={enableStorage}
              >
                {isRequestingStorage
                  ? 'Requesting persistent storage…'
                  : storageGranted
                    ? 'Persistent storage enabled'
                    : storageGranted === false
                      ? 'Persistent storage off — Enable'
                      : 'Persistent storage status unknown — Request permission'}
              </button>
            </div>
          </div>
        </div>

        <div className="col-md-6 mb-4">
          <div className="card no-anim h-100">
            <div className="card-header fw-bold">Connected Accounts</div>
            <ul
              className="list-group list-group-flush"
              style={{ maxHeight: '250px', overflowY: 'auto' }}
            >
              {accountsList.length === 0 ? (
                <li className="list-group-item text-muted text-center py-4">
                  No accounts configured yet.
                </li>
              ) : (
                accountsList.map((acc) => (
                  <li
                    key={acc.id}
                    className="list-group-item d-flex justify-content-between align-items-center"
                  >
                    <div className="text-truncate" style={{ maxWidth: '70%' }}>
                      <strong>{acc.booruUrl}</strong>
                      {!acc.apiKey && (
                        <span className="badge bg-secondary ms-2" style={{ fontSize: '0.7rem' }}>
                          Anonymous
                        </span>
                      )}
                    </div>
                    <button
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => handleRemoveAccount(acc.id, acc.booruUrl)}
                      disabled={isLoading}
                    >
                      Remove
                    </button>
                  </li>
                ))
              )}
            </ul>
            {accountsList.length > 0 && (
              <div className="card-footer text-end" style={{ backgroundColor: 'transparent' }}>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={handleClearAllAccounts}
                  disabled={isLoading}
                >
                  Delete All
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
