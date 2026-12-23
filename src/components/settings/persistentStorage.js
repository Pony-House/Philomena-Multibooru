import { t } from '../../i18n.js';
import { alert } from '../../dialogs.js';

/**
 * Checks whether browser storage is persistent.
 * @returns {Promise<boolean | null>} Null means the browser status is unknown.
 */
export const checkPersistentStorage = async () => {
  try {
    return (await navigator.storage?.persisted?.()) ?? null;
  } catch {
    return null;
  }
};

/**
 * Requests persistent storage.
 * @returns {Promise<boolean>} - Resolves to whether the browser granted persistence.
 */
export const requestPersistentStorage = async () => {
  try {
    if (!navigator.storage?.persist) {
      await alert(t('storageUnavailable'));
      return false;
    }
    if (!(await navigator.storage.persist())) {
      await alert(t('storageDenied'));
      return false;
    }
    return true;
  } catch {
    await alert(t('storageFailed'));
    return false;
  }
};
