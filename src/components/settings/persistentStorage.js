import { t } from '../../i18n.js';
import { alert } from 'tiny-essentials/webTemplates/bootstrap/5.3/html/BootstrapDialogs';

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
      throw new Error(t('storageUnavailable'));
    }
    if (!(await navigator.storage.persist())) {
      throw new Error(t('storageDenied'));
    }
    return true;
  } catch (error) {
    await alert(error instanceof Error ? error.message : String(error));
    return false;
  }
};
