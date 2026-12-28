import { events as offlineEvents, saveOffline } from '../offline.js';
import { imageKey, sortValue } from './pagination.js';
import { dbConnection } from '../../db/connection.js';
import { fixImageObj } from './Images.js';

/**
 * Board image.
 * @typedef {import('./Images.js').ImageObj} ImageObj - Media and metadata shared by search and favorites.
 */
/**
 * Gallery result.
 * @typedef {import('./Images.js').ImageResult} ImageResult - Image with board interaction data.
 */

/** Retain only ordered keys for the most recent search in this tab.
 * @type {{query:string,keys:string[]}|null} - Invalidated after any favorite write.
 */
let lastSearch = null;
let revision = 0;
const changes =
  typeof BroadcastChannel === 'function' ? new BroadcastChannel('philomena-favorite-pages') : null;
const invalidate = () => {
  lastSearch = null;
  revision++;
};
if (changes) changes.onmessage = invalidate;
const changed = () => {
  invalidate();
  changes?.postMessage(null);
};

/**
 * Formats the local fave data object.
 *
 * @param {ImageObj|ImageResult} img The image object to format.
 * @returns {ImageObj} - Storage copy with numeric flags and no interaction field.
 */
const formatLocalFaveData = (img) => {
  /**
   * Conversion buffer.
   * @type {ImageObj & Partial<Pick<ImageResult, "interaction">>} - Shallow copy that keeps the input unchanged.
   */
  const faveData = { ...img };

  faveData.animated = faveData.animated ? 1 : 0;
  faveData.hiddenFromUsers = faveData.hiddenFromUsers ? 1 : 0;
  faveData.processed = faveData.processed ? 1 : 0;
  faveData.spoilered = faveData.spoilered ? 1 : 0;
  faveData.thumbnailsGenerated = faveData.thumbnailsGenerated ? 1 : 0;

  delete faveData.interaction;

  return faveData;
};

/**
 * Refreshes a saved favorite.
 * @param {ImageObj|ImageResult} img - Updated image metadata to store.
 * @returns {Promise<void>} - Resolves after the database update.
 */
export const updateLocalFave = async (img) => {
  await dbConnection.update({
    in: 'BoardFavorites',
    set: formatLocalFaveData(img),
    where: { id: img.id, booruUrl: img.booruUrl },
  });
  changed();
};

/**
 * Checks local favorite membership.
 * @param {number} imageId - Image number on the source board.
 * @param {string} booruUrl - Source board address.
 * @returns {Promise<boolean>} - True if a matching local record exists.
 */
export const checkLocalFave = async (imageId, booruUrl) => {
  /**
   * Favorite lookup.
   * @type {ImageObj[]} - Records matching both board and image ID.
   */
  const results = await dbConnection.select({
    from: 'BoardFavorites',
    where: { id: imageId, booruUrl: booruUrl },
  });
  return results.length > 0;
};

/**
 * Adds or removes a local favorite. Offline saving runs independently after insertion.
 * @param {ImageObj|ImageResult} img - Image whose saved state should change.
 * @returns {Promise<boolean>} - True after insertion or false after removal.
 */
export const toggleLocalFave = async (img) => {
  /**
   * Previous selection.
   * @type {boolean} - Whether the image was already saved.
   */
  const isFaved = await checkLocalFave(img.id, img.booruUrl);

  if (isFaved) {
    await dbConnection.remove({
      from: 'BoardFavorites',
      where: { id: img.id, booruUrl: img.booruUrl },
    });
    changed();
    return false;
  }

  await dbConnection.insert({
    into: 'BoardFavorites',
    values: [{ ...formatLocalFaveData(img), imageKey: imageKey(img) }],
  });
  changed();
  void saveOffline(img, 'favorite').catch(() => offlineEvents.dispatchEvent(new Event('error')));
  return true;
};

/**
 * Searches the local database for favorited images, applying optimized pagination and tag filtering.
 * @param {Object} config - Filtering and pagination options.
 * @param {string} [config.query='*'] - Comma-separated tags or a wildcard.
 * @param {number} [config.limit=50] - Maximum results per page.
 * @param {number} [config.page=1] - One-based page number.
 * @param {string[]} [config.boorusToUse] - Selected origins. An empty list matches nothing and omission includes every board.
 * @param {string} [config.sd='desc'] - Sort direction.
 * @param {string} [config.sf='createdAt'] - Image field used for ordering.
 * @returns {Promise<{images: ImageResult[], total: number}>} - Requested images and total matching count.
 */
export const searchLocalFaves = async ({
  query = '*',
  limit = 50,
  page = 1,
  boorusToUse,
  sd = 'desc',
  sf = 'createdAt',
}) => {
  if (boorusToUse?.length === 0) return { images: [], total: 0 };
  const tags =
    query.trim() === '*'
      ? []
      : query
          .toLowerCase()
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean);
  const identity = JSON.stringify([tags, boorusToUse, sf, sd]);
  const version = revision;
  const start = (page - 1) * limit;
  let keys = lastSearch?.query === identity ? lastSearch.keys : null;
  if (!keys) {
    const boards = boorusToUse ? new Set(boorusToUse) : null;
    const ranked = [];
    let after = '';
    for (;;) {
      /** Retain only the current batch of full records while ranking favorites.
       * @type {ImageObj[]} - Consecutive primary keys.
       */
      const rows = await dbConnection.select({
        from: 'BoardFavorites',
        where: { imageKey: { '>': after } },
        order: { by: 'imageKey', type: 'asc' },
        limit: 256,
      });
      for (const row of rows) {
        if (boards && !boards.has(row.booruUrl)) continue;
        if (tags.length) {
          const names = new Set(row.tags.map((tag) => tag.toLowerCase()));
          if (!tags.every((tag) => names.has(tag))) continue;
        }
        ranked.push({ key: imageKey(row), value: sortValue(row, sf) });
      }
      if (rows.length < 256) break;
      after = imageKey(rows[rows.length - 1]);
    }
    ranked.sort(
      (a, b) => (a.value - b.value) * (sd === 'asc' ? 1 : -1) || a.key.localeCompare(b.key),
    );
    keys = ranked.map((row) => row.key);
    if (version === revision) lastSearch = { query: identity, keys };
  }
  const selected = keys.slice(start, start + limit);
  if (!selected.length) return { images: [], total: keys.length };
  /** Restore cached order after indexed lookup.
   * @type {ImageObj[]} - Only records on the requested page.
   */
  const rows = await dbConnection.select({
    from: 'BoardFavorites',
    where: { imageKey: { in: selected } },
  });
  const positions = new Map(selected.map((key, index) => [key, index]));
  if (rows.length !== selected.length) lastSearch = null;
  rows.sort((a, b) => (positions.get(imageKey(a)) ?? 0) - (positions.get(imageKey(b)) ?? 0));
  return {
    images: rows.map((row) => fixImageObj({ ...row, interaction: null })),
    total: keys.length,
  };
};

/**
 * Removes all browser favorites.
 * @returns {Promise<void>} - Resolves after clearing the favorites table.
 */
export const clearLocalFaves = async () => {
  await dbConnection.clear('BoardFavorites');
  changed();
};

/**
 * Reads the favorites backup.
 * @returns {Promise<ImageObj[]>} - All locally saved image records.
 */
export const exportLocalFaves = async () => {
  const rows = await dbConnection.select({ from: 'BoardFavorites' });
  return rows.map(({ imageKey, score, ...image }) => image);
};

/**
 * Restores saved favorites.
 * @param {ImageObj[]} favesList - Image records from a backup.
 * @returns {Promise<number>} - Inserted count, zero for empty input or NaN for an unexpected database result.
 */
export const importLocalFaves = async (favesList) => {
  if (!Array.isArray(favesList) || favesList.length === 0) return 0;

  const result = await dbConnection.insert({
    into: 'BoardFavorites',
    values: favesList.map((img) => ({ ...formatLocalFaveData(img), imageKey: imageKey(img) })),
    upsert: true,
  });

  changed();
  return typeof result === 'number' ? result : NaN;
};
