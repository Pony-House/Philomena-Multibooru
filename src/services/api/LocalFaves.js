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
    in: 'LocalFaves',
    set: formatLocalFaveData(img),
    where: { id: img.id, booruUrl: img.booruUrl },
  });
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
    from: 'LocalFaves',
    where: { id: imageId, booruUrl: booruUrl },
  });
  return results.length > 0;
};

/**
 * Adds or removes a local favorite.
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
      from: 'LocalFaves',
      where: { id: img.id, booruUrl: img.booruUrl },
    });
    return false;
  }

  await dbConnection.insert({
    into: 'LocalFaves',
    values: [formatLocalFaveData(img)],
  });
  return true;
};

/**
 * Returns the total count of favorited images in the database for a specific query.
 * @param {string} [query='*'] Search query to count.
 * @param {string[]|null} [allowedBoorus=null] Optional booru whitelist.
 * @returns {Promise<number>} Total items count.
 */
export const countLocalFaves = async (query = '*', allowedBoorus = null) => {
  const whereClause =
    Array.isArray(allowedBoorus) && allowedBoorus.length > 0
      ? { booruUrl: { in: allowedBoorus } }
      : undefined;

  if (query === '*' || query.trim() === '') {
    return await dbConnection.count({
      where: whereClause,
      from: 'LocalFaves',
    });
  }

  // If there are specific tags, we have to fetch to filter accurately,
  // but we only process exactly what matches.
  const queryTags = query
    .toLowerCase()
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t !== '');

  /**
   * Tag matching inputs.
   * @type {ImageObj[]} - Favorite records to inspect for matching tags.
   */
  const allFaves = await dbConnection.select({
    from: 'LocalFaves',
    where: whereClause,
  });

  const matched = allFaves.filter((img) => {
    const imgTags = img.tags.map((t) => t.toLowerCase());
    return queryTags.every((qt) => imgTags.includes(qt));
  });

  return matched.length;
};

/**
 * Searches the local database for favorited images, applying optimized pagination and tag filtering.
 * @param {Object} config - Filtering and pagination options.
 * @param {string} [config.query='*'] - Comma-separated tags or a wildcard.
 * @param {number} [config.limit=50] - Maximum results per page.
 * @param {number} [config.page=1] - One-based page number.
 * @param {string[]} [config.boorusToUse] - Optional list of board URLs.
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
  /**
   * Pagination offset.
   * @type {number} - Matching records to skip before this page.
   */
  const skipCount = (page - 1) * limit;

  /**
   * Database ordering.
   * @type {string} - Column corresponding to the requested sort field.
   */
  let sortField = 'createdAt';
  switch (sf) {
    case 'updated_at':
      sortField = 'updatedAt';
      break;
    case 'first_seen_at':
      sortField = 'firstSeenAt';
      break;
    case 'score':
    case 'wilson_score':
      sortField = 'wilsonScore';
      break;
    case 'upvotes':
      sortField = 'upvotes';
      break;
    case 'downvotes':
      sortField = 'downvotes';
      break;
    case 'faves':
      sortField = 'faves';
      break;
    case 'comments':
    case 'comment_count':
      sortField = 'commentCount';
      break;
    case 'size':
      sortField = 'size';
      break;
    case 'width':
      sortField = 'width';
      break;
    case 'height':
      sortField = 'height';
      break;
    default:
      sortField = 'createdAt';
      break;
  }

  /**
   * Sort direction.
   * @type {string} - Ascending when requested and descending otherwise.
   */
  const sortType = sd && sd.toLowerCase() === 'asc' ? 'asc' : 'desc';

  const whereClause =
    Array.isArray(boorusToUse) && boorusToUse.length > 0
      ? { booruUrl: { in: boorusToUse } }
      : undefined;

  /**
   * Favorite count.
   * @type {number} - Matches before pagination.
   */
  const total = await countLocalFaves(query, boorusToUse);

  /**
   * Search output.
   * @type {ImageResult[]} - Images collected for the requested page.
   */
  let results = [];

  if (query === '*' || query.trim() === '') {
    /**
     * Unfiltered page.
     * @type {ImageObj[]} - Favorite rows read directly from storage.
     */
    const dbResults = await dbConnection.select({
      from: 'LocalFaves',
      where: whereClause,
      limit: limit,
      skip: skipCount,
      order: { by: sortField, type: sortType },
    });

    results = dbResults.map((item) => fixImageObj({ ...item, interaction: null }));
  } else {
    // Memory-safe batching loop when dealing with JS array intersection
    const queryTags = query
      .toLowerCase()
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t !== '');

    const gatheredResults = [];
    let currentDbSkip = 0;
    const batchSize = Math.max(limit * 2, 100); // Fetch a safe buffer
    let itemsToSkip = skipCount;

    while (gatheredResults.length < limit) {
      /**
       * Tag search batch.
       * @type {ImageObj[]} - Favorite records awaiting tag checks.
       */
      const batch = await dbConnection.select({
        from: 'LocalFaves',
        where: whereClause,
        order: { by: sortField, type: sortType },
        limit: batchSize,
        skip: currentDbSkip,
      });

      if (batch.length === 0) break; // Reached the end of the DB

      currentDbSkip += batch.length;

      const filteredBatch = batch.filter((img) => {
        const imgTags = img.tags.map((t) => t.toLowerCase());
        return queryTags.every((qt) => imgTags.includes(qt));
      });

      for (const item of filteredBatch) {
        if (itemsToSkip > 0) {
          itemsToSkip--;
        } else if (gatheredResults.length < limit) {
          gatheredResults.push(fixImageObj({ ...item, interaction: null }));
        }
      }
    }

    results = gatheredResults;
  }

  return { images: results, total };
};

/**
 * Removes all browser favorites.
 * @returns {Promise<void>} - Resolves after clearing the favorites table.
 */
export const clearLocalFaves = async () => {
  await dbConnection.clear('LocalFaves');
};

/**
 * Reads the favorites backup.
 * @returns {Promise<ImageObj[]>} - All locally saved image records.
 */
export const exportLocalFaves = async () => {
  return await dbConnection.select({
    from: 'LocalFaves',
  });
};

/**
 * Restores saved favorites.
 * @param {ImageObj[]} favesList - Image records from a backup.
 * @returns {Promise<number>} - Inserted count, zero for empty input or NaN for an unexpected database result.
 */
export const importLocalFaves = async (favesList) => {
  if (!Array.isArray(favesList) || favesList.length === 0) return 0;

  const result = await dbConnection.insert({
    into: 'LocalFaves',
    values: favesList,
    upsert: true,
  });

  return typeof result === 'number' ? result : NaN;
};
