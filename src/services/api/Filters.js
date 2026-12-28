import { t } from '../../i18n.js';
import { logger } from '../../Console.mjs';
import { clearImageCache } from './Images.js';
import { fetchPhilomena, throwApiError } from './Philomena.js';

/** Validate a remote or stored filter identifier before using it in a search.
 * @param {unknown} value - Untrusted filter ID.
 * @returns {value is number} - True for positive safe integers.
 */
export function validFilterId(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/** Recover individual valid board choices even when another preference is damaged.
 * @returns {Record<string,number>} - Valid saved IDs, empty when the record is absent or malformed.
 */
export function readBooruFilters() {
  const raw = localStorage.getItem('app_booruFilters');
  if (raw === null) return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    localStorage.removeItem('app_booruFilters');
    return {};
  }
  let changed = false;
  for (const [board, id] of Object.entries(parsed)) {
    if (!validFilterId(id)) {
      delete parsed[board];
      changed = true;
    }
  }
  if (changed) localStorage.setItem('app_booruFilters', JSON.stringify(parsed));
  return parsed;
}

/**
 * Represents a content filter configuration from the Philomena API.
 * @typedef {Object} FilterItem - Tags and expressions to hide or obscure.
 * @property {string} description Markdown description of the filter.
 * @property {string|null} hiddenComplex Complex search string for hidden content.
 * @property {number[]} hiddenTagIds List of tag IDs to hide.
 * @property {number} id Unique identifier for the filter.
 * @property {string} name Display name of the filter.
 * @property {boolean} public Whether the filter is visible to all.
 * @property {string|null} spoileredComplex Search string for content to spoiler.
 * @property {number[]} spoileredTagIds List of tag IDs to spoiler.
 * @property {boolean} system Whether it's a built-in booru filter.
 * @property {number} userCount Number of users using this filter.
 * @property {number|null} userId ID of the filter creator.
 */

/**
 * A wrapper object containing a paginated list of filters and the total count.
 * @typedef {Object} FilterObj - Available choices and total count.
 * @property {FilterItem[]} filters List of filters.
 * @property {number} total Total available filters.
 */

/**
 * Parses raw JSON responses containing lists of Philomena filters.
 * @param {Record<string, any>} result The raw API response.
 * @returns {FilterObj} Formatted and validated filter list.
 */
const parseFilterList = (result) => {
  const ctx = t('apiFilters');
  if (!Number.isSafeInteger(result.total) || result.total < 0) throwApiError(ctx, 'result.total');
  if (!Array.isArray(result.filters)) throwApiError(ctx, 'result.filters');

  return {
    total: result.total,
    filters: result.filters.map((filter) => {
      if (typeof filter.description !== 'string') throwApiError(ctx, 'filter.description');
      if (typeof filter.hidden_complex !== 'string' && filter.hidden_complex !== null)
        throwApiError(ctx, 'filter.hidden_complex');
      if (typeof filter.spoilered_complex !== 'string' && filter.spoilered_complex !== null)
        throwApiError(ctx, 'filter.spoilered_complex');

      if (
        !Array.isArray(filter.hidden_tag_ids) ||
        !filter.hidden_tag_ids.every(
          (
            /** Hidden tag validation. @type {unknown} - Candidate ID checked before hiding content. */ tagId,
          ) => typeof tagId === 'number',
        )
      ) {
        throwApiError(ctx, 'filter.hidden_tag_ids');
      }

      if (
        !Array.isArray(filter.spoilered_tag_ids) ||
        !filter.spoilered_tag_ids.every(
          (
            /** Spoiler tag validation. @type {unknown} - Candidate ID checked before obscuring content. */ tagId,
          ) => typeof tagId === 'number',
        )
      ) {
        throwApiError(ctx, 'filter.spoilered_tag_ids');
      }

      if (!validFilterId(filter.id)) throwApiError(ctx, 'filter.id');
      if (typeof filter.name !== 'string') throwApiError(ctx, 'filter.name');
      if (typeof filter.public !== 'boolean') throwApiError(ctx, 'filter.public');
      if (typeof filter.system !== 'boolean') throwApiError(ctx, 'filter.system');
      if (typeof filter.user_count !== 'number') throwApiError(ctx, 'filter.user_count');
      if (typeof filter.user_id !== 'number' && filter.user_id !== null)
        throwApiError(ctx, 'filter.user_id');

      return {
        description: filter.description,
        hiddenComplex: filter.hidden_complex,
        hiddenTagIds: filter.hidden_tag_ids,
        id: filter.id,
        name: filter.name,
        public: filter.public,
        spoileredComplex: filter.spoilered_complex,
        spoileredTagIds: filter.spoilered_tag_ids,
        system: filter.system,
        userCount: filter.user_count,
        userId: filter.user_id,
      };
    }),
  };
};

/**
 * Fetches the system-wide filters natively available on the specific booru.
 * @param {string} booruUrl Target booru URL.
 * @param {number} [page=1] Page number.
 * @param {AbortSignal} [signal] - Cancel when leaving the settings page or changing filters.
 * @returns {Promise<FilterObj>} List of system filters.
 */
export const fetchSystemFilters = async (booruUrl, page = 1, signal) => {
  const data = await fetchPhilomena(booruUrl, 'filters/system', '', { page }, signal);
  return parseFilterList(data);
};

/**
 * Fetches the customized filters tied to the given user's API key.
 * @param {string} booruUrl Target booru URL.
 * @param {string} apiKey User authentication key.
 * @param {number} [page=1] Page number.
 * @param {AbortSignal} [signal] - Cancel when leaving the settings page or changing filters.
 * @returns {Promise<FilterObj>} List of user filters.
 */
export const fetchUserFilters = async (booruUrl, apiKey, page = 1, signal) => {
  const data = await fetchPhilomena(booruUrl, 'filters/user', apiKey, { page }, signal);
  return parseFilterList(data);
};

/**
 * Retrieves the currently selected filter ID for the given booru from local storage, auto-assigning one if empty.
 * @param {string} booruUrl Target booru URL.
 * @returns {Promise<number|null>} The active filter ID.
 */
export const getBooruFilterId = async (booruUrl) => {
  /**
   * Filter preferences.
   * @type {Record<string, number>} - Stored choices indexed by board.
   */
  const storedFilters = readBooruFilters();

  if (storedFilters[booruUrl]) {
    return storedFilters[booruUrl];
  }

  // Auto-defines default system filter if none is set
  try {
    /**
     * Default filter lookup.
     * @type {FilterObj} - First page of system filters.
     */
    const result = await fetchSystemFilters(booruUrl, 1);

    if (result && Array.isArray(result.filters) && result.filters.length > 0) {
      /**
       * Initial selection.
       * @type {number} - ID of the first available system filter.
       */
      const defaultFilterId = result.filters[0].id;
      // A concurrent board lookup or a manual selection can finish during the request.
      const latest = readBooruFilters();
      if (latest[booruUrl]) return latest[booruUrl];
      latest[booruUrl] = defaultFilterId;
      localStorage.setItem('app_booruFilters', JSON.stringify(latest));
      await clearImageCache();
      return defaultFilterId;
    }
  } catch (error) {
    logger.error(`Failed to fetch default filter for ${booruUrl}:`, error);
  }

  return null;
};

/**
 * Saves filter preferences for boorus to local storage and flushes the image cache.
 * @param {Record<string, number>} newFiltersData Map of booru URLs to filter IDs.
 * @throws {Error} Rejects an invalid choice before writing any preferences.
 * @returns {Promise<void>} - Resolves after saving choices and refreshing the cache.
 */
export const saveBooruFilters = async (newFiltersData) => {
  if (!Object.values(newFiltersData).every(validFilterId))
    throwApiError(t('apiFilters'), 'filter.id');
  localStorage.setItem('app_booruFilters', JSON.stringify(newFiltersData));
  await clearImageCache();
};
