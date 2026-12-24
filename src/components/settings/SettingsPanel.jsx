import { PwaSettings } from './PwaSettings.jsx';
import { Offline } from './Offline.jsx';
import { useLanguage } from '../../i18n.js';
import { useState, useEffect } from 'react';
import { getActiveAccounts, getSystemSettings } from '../../services/api/System.js';

import { Privacy } from './Privacy.jsx';
import { About } from './About.jsx';
import { ThemeSettings } from './Theme.jsx';
import { AppSettings } from './AppSettings.jsx';
import { FactoryReset } from './FactoryReset.jsx';
import { Filters } from './Filters.jsx';
import { Accounts } from './Accounts.jsx';
import { RecommendationsSettings } from './RecommendationsSettings.jsx';

/**
 * Board connection.
 * @typedef {import('../../services/api/System.js').Account} Account - Account used to query a Philomena instance.
 */

/**
 * Filter summary.
 * @typedef {Object} FilterObj - Filter identity and display text.
 * @property {number} id - Board-specific filter identifier.
 * @property {string} name - Label shown in settings.
 * @property {string} description - Explanation of the filter rules.
 */

/**
 * Displays settings tabs.
 * @param {{ isDark: boolean; offlineSearch:string }} props - Theme and optional board image URL for OPFS entry.
 */
export const SettingsPanel = ({ isDark, offlineSearch }) => {
  const { t } = useLanguage();
  /**
   * Panel progress.
   * @type {UseStateTemplate<boolean>} - Whether a settings operation is running.
   */
  const [isLoading, setIsLoading] = useState(true);

  /**
   * Cache capacity.
   * @type {UseStateTemplate<number>} - Maximum stored items.
   */
  const [maxItemsLimit, setMaxItemsLimit] = useState(10000);

  /**
   * Storage preference.
   * @type {UseStateTemplate<boolean>} - Whether persistent storage is enabled.
   */
  const [isPersistent, setIsPersistent] = useState(false);

  /* More Stuff */
  /**
   * Panel navigation.
   * @type {UseStateTemplate<string>} - Selected settings section.
   */
  const [activeTab, setActiveTab] = useState(offlineSearch ? 'opfs' : 'accounts');
  // A direct OPFS launch skips the Accounts panel that normally loads these limits.
  useEffect(() => {
    if (!offlineSearch) return;
    let active = true;
    getSystemSettings()
      .then((data) => {
        if (!active) return;
        setMaxItemsLimit(data.maxItems);
        setIsPersistent(data.persistentStorage === 1);
        setIsLoading(false);
      })
      .catch(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [offlineSearch]);

  const [accounts, setAccounts] = useState(
    /** Configured boards. @type {Account[]} - Accounts loaded from browser storage. */ ([]),
  );

  /**
   * Refreshes the settings account list.
   * @returns {Promise<void>} - Resolves after reading configured connections.
   */
  const loadAccounts = async () => {
    const accs = await getActiveAccounts();
    setAccounts(accs);
  };

  return (
    <div
      className="container mt-4 mb-4 p-4 rounded shadow-sm border"
      style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
    >
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bold m-0" style={{ color: 'var(--app-text)' }}>
          {t('settings')}
        </h2>
      </div>

      <div
        className="border-0"
        style={{ backgroundColor: 'var(--app-surface)', color: 'var(--app-text)' }}
      >
        {/* MENU */}
        <div
          className="card-header border-bottom-0 pt-3 pb-0"
          style={{ backgroundColor: 'transparent' }}
        >
          <ul
            className="nav nav-tabs flex-wrap border-bottom"
            style={{ borderColor: 'var(--app-border)' }}
          >
            {[
              { name: t('accounts'), value: 'accounts' },
              { name: t('filters'), value: 'filters' },
              { name: t('recommendations'), value: 'recs' },
              { name: t('appStorage'), value: 'app' },
              { name: t('pwaMode'), value: 'pwa' },
              { name: 'OPFS (BETA)', value: 'opfs' },
              { name: t('theme'), value: 'theme' },
              { name: t('aboutFAQ'), value: 'about' },
              { name: t('privacyTerms'), value: 'privacy' },
            ].map((menu, key) => (
              <li key={key} className="nav-item">
                <button
                  className={`nav-link fw-bold ${activeTab === menu.value ? 'active bg-transparent' : 'text-muted border-transparent'}`}
                  style={{
                    color: activeTab === menu.value ? 'var(--app-primary)' : 'inherit',
                    borderBottomColor:
                      activeTab === menu.value ? 'var(--app-surface)' : 'transparent',
                  }}
                  onClick={() => setActiveTab(menu.value)}
                >
                  {menu.name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* ACCOUNTS TAB */}
        {activeTab === 'accounts' && (
          <Accounts
            setActiveTab={setActiveTab}
            setIsPersistent={setIsPersistent}
            setMaxItemsLimit={setMaxItemsLimit}
            loadAccounts={loadAccounts}
            isLoading={isLoading}
            setIsLoading={setIsLoading}
          />
        )}

        {/* FILTERS TAB */}
        {activeTab === 'filters' && (
          <Filters loadAccounts={loadAccounts} accounts={accounts} activeTab={activeTab} />
        )}

        {/* RECOMMENDATIONS TAB */}
        {activeTab === 'recs' && <RecommendationsSettings />}

        {activeTab === 'pwa' && <PwaSettings />}
        {activeTab === 'opfs' && <Offline initialQuery={offlineSearch} />}
        {/* APP TAB */}
        {activeTab === 'app' && (
          <AppSettings
            isPersistent={isPersistent}
            setIsPersistent={setIsPersistent}
            maxItemsLimit={maxItemsLimit}
            setMaxItemsLimit={setMaxItemsLimit}
            isLoading={isLoading}
          />
        )}

        {/* Theme TAB */}
        {activeTab === 'theme' && <ThemeSettings isDark={isDark} />}

        {/* ABOUT & FAQ TAB */}
        {activeTab === 'about' && <About />}

        {/* PRIVACY & TERMS TAB */}
        {activeTab === 'privacy' && <Privacy />}

        <FactoryReset isLoading={isLoading} />
      </div>
    </div>
  );
};
