import { forgetAddress } from '../../addressHistory.js';
import { retryMedia, retryOffline } from '../imageMemory.js';
import { resetOffline } from '../offline.js';
import { logger } from '../../Console.mjs';
import { dbConnection } from '../../db/connection.js';

/**
 * Represents the global application configuration stored in the local database.
 * @typedef {Object} SystemSettings - Cache capacity and persistence preference.
 * @property {number} id Fixed ID (usually 1) for the settings record.
 * @property {number} maxItems Maximum number of images to keep in local storage.
 * @property {number} persistentStorage Flag (0/1) indicating if cache cleaning should be skipped.
 */

/**
 * Retrieves the global system settings from the local database.
 * @returns {Promise<SystemSettings>} The current system settings.
 */
export const getSystemSettings = async () => {
  /**
   * Settings lookup.
   * @type {SystemSettings[]} - Configuration rows read from storage.
   */
  const settings = await dbConnection.select({ from: 'Settings', where: { id: 1 } });
  if (settings.length > 0) return settings[0];

  /**
   * Initial configuration.
   * @type {SystemSettings} - Fallback settings for a new database.
   */
  const defaultSettings = { id: 1, maxItems: 10000, persistentStorage: 0 };
  try {
    await dbConnection.insert({ into: 'Settings', values: [defaultSettings] });
  } catch (error) {
    // Another settings panel may have initialized the same row after our first read.
    if (
      !error ||
      typeof error !== 'object' ||
      !('type' in error) ||
      error.type !== 'ConstraintError'
    )
      throw error;
    const [existing] = await dbConnection.select({ from: 'Settings', where: { id: 1 } });
    if (!existing) throw error;
    return existing;
  }
  return defaultSettings;
};

/**
 * Enforces the local storage limit by deleting the oldest images if the max limit is exceeded.
 * @returns {Promise<void>} - Resolves after pruning excess images and counters.
 */
export const enforceStorageLimit = async () => {
  /**
   * Active limits.
   * @type {SystemSettings} - Settings used to calculate cache overflow.
   */
  const settings = await getSystemSettings();
  if (settings.persistentStorage === 1) return;

  /**
   * Image count.
   * @type {number} - Records currently in the image cache.
   */
  const totalImages = await dbConnection.count({ from: 'BoardImages' });

  if (totalImages > settings.maxItems) {
    /**
     * Image overflow.
     * @type {number} - Number of images above the limit.
     */
    const excess = totalImages - settings.maxItems;

    /**
     * Eviction candidates.
     * @type {any[]} - Oldest cached images selected for removal.
     */
    const oldestImages = await dbConnection.select({
      from: 'BoardImages',
      order: { by: 'createdAt', type: 'asc' },
      limit: excess,
    });

    const keys = oldestImages.map((img) => img.imageKey);
    await dbConnection.remove({ from: 'Interactions', where: { id: { in: keys } } });
    await dbConnection.remove({ from: 'BoardImages', where: { imageKey: { in: keys } } });
    const removed = new Set(keys);
    const pages = await dbConnection.select({ from: 'GalleryPages' });
    const invalid = pages
      .filter((page) =>
        page.keys.some((/** Check an evicted image. @type {string} - Board image key. */ key) =>
          removed.has(key),
        ),
      )
      .map((page) => page.id);
    if (invalid.length)
      await dbConnection.remove({ from: 'GalleryPages', where: { id: { in: invalid } } });
  }
  const pageCount = await dbConnection.count({ from: 'GalleryPages' });
  if (pageCount > settings.maxItems) {
    const oldest = await dbConnection.select({
      from: 'GalleryPages',
      order: { by: 'updatedAt', type: 'asc' },
      limit: pageCount - settings.maxItems,
    });
    await dbConnection.remove({
      from: 'GalleryPages',
      where: { id: { in: oldest.map((row) => row.id) } },
    });
  }

  /**
   * Counter usage.
   * @type {number} - Number of cached search totals.
   */
  const totalCounters = await dbConnection.count({ from: 'TotalImagesCounter' });

  if (totalCounters > settings.maxItems) {
    /**
     * Counter overflow.
     * @type {number} - Number of totals above the limit.
     */
    const excessCounters = totalCounters - settings.maxItems;

    /**
     * Counter eviction.
     * @type {any[]} - Oldest totals selected for removal.
     */
    const oldestCounters = await dbConnection.select({
      from: 'TotalImagesCounter',
      order: { by: 'updatedAt', type: 'asc' },
      limit: excessCounters,
    });

    /**
     * Counter cleanup.
     * @type {string[]} - Keys of the selected search totals.
     */
    const counterIdsToDelete = oldestCounters.map((c) => c.id);

    await dbConnection.remove({
      from: 'TotalImagesCounter',
      where: { id: { in: counterIdsToDelete } },
    });
  }
};

/**
 * Updates the global system settings in the local database.
 * @param {number} maxItems New limit for stored images.
 * @param {number} persistentStorage New persistence state (0/1).
 * @returns {Promise<void>} - Resolves after writing the new limits.
 */
export const updateSystemSettings = async (maxItems, persistentStorage) => {
  await dbConnection.update({
    in: 'Settings',
    set: { maxItems, persistentStorage },
    where: { id: 1 },
  });
};

/**
 * Clears cache for specific booru URLs from Images, Queries, and Interactions tables.
 * @param {string[]} booruUrls Array of URLs to target for removal.
 * @returns {Promise<void>} - Resolves after deleting the selected boards’ cached data.
 */
export const clearSpecificBooruCache = async (booruUrls) => {
  if (!Array.isArray(booruUrls) || booruUrls.length === 0) return;

  /**
   * Cleanup scope.
   * @type {string[]} - Normalized URLs of boards to clear.
   */
  const normalizedUrls = booruUrls.map((url) => url);

  try {
    /**
     * Deletion criteria.
     * @type {object} - Database restriction for the selected boards.
     */
    const whereClause = {
      booruUrl: { in: normalizedUrls },
    };

    // Deleting from all related tables to maintain data integrity
    await dbConnection.remove({ from: 'GalleryPages', where: whereClause });
    await dbConnection.remove({ from: 'Interactions', where: whereClause });
    await dbConnection.remove({ from: 'BoardImages', where: whereClause });
    await dbConnection.remove({ from: 'TotalImagesCounter', where: whereClause });

    logger.log(`Cache cleared for: ${normalizedUrls.join(', ')}`);
  } catch (error) {
    logger.error('Failed to clear specific booru cache:', error);
  }
};

/**
 * Represents a connected booru account and its API credentials.
 * @typedef {Object} Account - Account used to query a Philomena instance.
 * @property {number} id Internal database ID.
 * @property {string} booruUrl The booru instance URL.
 * @property {string} apiKey User's API key for this booru.
 * @property {number} isActive Flag (0/1) for account enabled status.
 */

/**
 * Fetches all active accounts stored in the local database.
 * @returns {Promise<Account[]>} List of active accounts.
 */
export const getActiveAccounts = async () => {
  return await dbConnection.select({
    from: 'Accounts',
    where: {
      isActive: 1,
    },
  });
};

/**
 * Adds a new booru account to the local database.
 * @param {string} booruUrl URL of the booru.
 * @param {string} apiKey API key for authentication.
 * @returns {Promise<void>} - Resolves after storing the account.
 */
export const addAccount = async (booruUrl, apiKey) => {
  /**
   * New account row.
   * @type {Partial<Account>[]} - Board URL, credentials and initial activation flag for insertion.
   */
  const accountData = [
    {
      booruUrl: booruUrl,
      apiKey: apiKey,
      isActive: 1,
    },
  ];

  await dbConnection.insert({
    into: 'Accounts',
    values: accountData,
  });
};

/**
 * Toggles the active status of an account in the local database.
 * @param {number} accountId ID of the account.
 * @param {number|boolean} isActive New active state.
 * @returns {Promise<void>} - Resolves after updating the activation flag.
 */
export const toggleAccountStatus = async (accountId, isActive) => {
  await dbConnection.update({
    in: 'Accounts',
    set: {
      isActive: isActive ? 1 : 0,
    },
    where: {
      id: accountId,
    },
  });
};

/**
 * Fetches all registered accounts from the database, including inactive ones.
 * @returns {Promise<Account[]>} All accounts in DB.
 */
export const getAllAccounts = async () => {
  return await dbConnection.select({
    from: 'Accounts',
  });
};

/**
 * Fetches the API key for a specific booru URL.
 * @param {string} booruUrl Target booru URL.
 * @returns {Promise<string|null>} The API key or null if not found.
 */
export const getAccountBooruApi = async (booruUrl) => {
  const accounts = await dbConnection.select({
    from: 'Accounts',
    where: {
      booruUrl,
    },
  });
  return accounts[0]?.apiKey ?? null;
};

/**
 * Fetches the complete account details for a specific booru URL.
 * @param {string} booruUrl Target booru URL.
 * @returns {Promise<Account|null>} The account object or null if not found.
 */
export const getAccountBooru = async (booruUrl) => {
  const accounts = await dbConnection.select({
    from: 'Accounts',
    where: {
      booruUrl,
    },
  });
  return accounts[0] ?? null;
};

/**
 * Permanently deletes an account from the local database.
 * @param {number} accountId ID of the account to remove.
 * @returns {Promise<void>} - Resolves after deleting the selected account.
 */
export const deleteAccount = async (accountId) => {
  await dbConnection.remove({
    from: 'Accounts',
    where: {
      id: accountId,
    },
  });
};

/**
 * Clears all registered accounts from the database.
 * @returns {Promise<void>} - Resolves after removing all accounts.
 */
export const deleteAllAccounts = async () => {
  await dbConnection.clear('Accounts');
};

/**
 * Completely drops the local IndexedDB database.
 * @returns {Promise<void>} - Resolves after database reset processing.
 */
export const factoryResetDatabase = async () => {
  await resetOffline();
  retryOffline();
  await window.caches?.delete('philomena-media');
  await forgetAddress();
  await dbConnection.dropDb();
  retryMedia();
};
