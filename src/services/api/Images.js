import { anonymousQuery, anonymousTags } from './anonymousTags.js';
import {
  boardProgress,
  boardRanges,
  visibleBoundary,
  confirmNeighbors,
  confirmedNeighbors,
  expectedCount,
  pageLifetime,
  imageKey,
  orderImages,
  pageBounds,
  confirmedSize,
  validImageIds,
  conflictingPages,
  invalidateCacheEntries,
  matchesPage,
  rememberPage,
  pageHistory,
  needsSizeCheck,
  pageSession,
} from './pagination.js';
import { publish } from '../imageUpdates.js';
import { refreshOffline } from '../offline.js';
import { t } from '../../i18n.js';
import TinySimpleDice from 'tiny-essentials/libs/math/TinySimpleDice';
import { logger } from '../../Console.mjs';
import { dbConnection } from '../../db/connection.js';
import { getBooruFilterId, validFilterId, readBooruFilters } from './Filters.js';
import {
  BoardHttpError,
  boardErrorMessage,
  fetchPhilomena,
  throwApiError,
  isTransientBoardError,
} from './Philomena.js';
import { enforceStorageLimit, getActiveAccounts } from './System.js';
import { checkArray, checkItem } from './utils.js';

/**
 * Board connection.
 * @typedef {import('./System.js').Account} Account - Account used to query a Philomena instance.
 */

/**
 * Represents a single user comment retrieved from the booru.
 * @typedef {Object} CommentData - Author, text and metadata for one post.
 * @property {string} author - The username of the commenter.
 * @property {string} avatar - The URL to the commenter's avatar.
 * @property {string} body - The markdown content of the comment.
 * @property {Date} createdAt - The timestamp of creation.
 * @property {string|null} editReason - The reason provided for the last edit.
 * @property {Date|null} editedAt - The timestamp of the last edit, if any.
 * @property {number} id - Unique identifier for the comment.
 * @property {number} imageId - The ID of the image this comment belongs to.
 * @property {Date} updatedAt - The timestamp of the last update.
 * @property {number|null} userId - The ID of the user who posted the comment.
 */

/**
 * A wrapper object containing a paginated list of comments and the total count.
 * @typedef {Object} CommentObj - Matching posts and total count.
 * @property {number} total - The total number of comments matching the query.
 * @property {CommentData[]} comments - The list of comment data objects.
 */

/**
 * Fetches and parses comments based on a specific query.
 * @param {string} booruUrl - Base URL of the booru.
 * @param {string} apiKey - User API key.
 * @param {string} [query='*'] - Search query for comments.
 * @param {number} [page=1] - Page number for pagination.
 * @param {AbortSignal} [signal] - Optional cancellation signal for comment loading.
 * @returns {Promise<CommentObj>} Parsed comments and metadata.
 */
export const fetchComments = async (
  booruUrl,
  apiKey,
  query = '*',
  page = 1,
  signal = undefined,
) => {
  const result = await fetchPhilomena(
    booruUrl,
    'search/comments',
    apiKey,
    { q: query, page },
    signal,
  );
  const ctx = t('apiComments');

  if (!Number.isSafeInteger(result.total) || result.total < 0) throwApiError(ctx, 'result.total');
  if (!Array.isArray(result.comments)) throwApiError(ctx, 'result.comments');

  return {
    total: result.total,
    comments: result.comments.map(
      (
        /** Raw comment. @type {Record<string, unknown>} - Response fields awaiting validation. */ comment,
      ) => {
        if (typeof comment.author !== 'string') throwApiError(ctx, 'comment.author');
        if (typeof comment.avatar !== 'string') throwApiError(ctx, 'comment.avatar');
        if (typeof comment.body !== 'string') throwApiError(ctx, 'comment.body');
        if (typeof comment.created_at !== 'string') throwApiError(ctx, 'comment.created_at');
        if (typeof comment.edit_reason !== 'string' && comment.edit_reason !== null)
          throwApiError(ctx, 'comment.edit_reason');
        if (typeof comment.edited_at !== 'string' && comment.edited_at !== null)
          throwApiError(ctx, 'comment.edited_at');
        if (typeof comment.id !== 'number') throwApiError(ctx, 'comment.id');
        if (typeof comment.image_id !== 'number') throwApiError(ctx, 'comment.image_id');
        if (typeof comment.updated_at !== 'string') throwApiError(ctx, 'comment.updated_at');
        if (typeof comment.user_id !== 'number' && comment.user_id !== null)
          throwApiError(ctx, 'comment.user_id');

        return {
          author: comment.author,
          avatar: comment.avatar,
          body: comment.body,
          createdAt: new Date(comment.created_at),
          editReason: comment.edit_reason,
          editedAt: comment.edited_at ? new Date(comment.edited_at) : null,
          id: comment.id,
          imageId: comment.image_id,
          updatedAt: new Date(comment.updated_at),
          userId: comment.user_id,
        };
      },
    ),
  };
};

/**
 * Represents the type of interaction a user had with an image.
 * @typedef {'faved'|'upVote'|'downVote'|null} InteractionValue - Favorite or vote, or null when absent.
 */

/**
 * Represents a user's interaction record for a specific image on a specific booru.
 * @typedef {Object} InteractionObj - Activity keyed by image and board.
 * @property {string} id - Unique composite key for the interaction.
 * @property {string} booruUrl - The source booru URL.
 * @property {number} imageId - The ID of the image.
 * @property {InteractionValue} value - The type of interaction performed.
 */

/**
 * Contains URLs for various sizes and formats of a processed image.
 * @typedef {Object} ImageRepresentations - Original and resized media URLs.
 * @property {string} full - Original full-size image URL.
 * @property {string} small - Small version URL.
 * @property {string} thumb_tiny - Tiny thumbnail URL.
 * @property {string} thumb_small - Small thumbnail URL.
 * @property {string} thumb - Standard thumbnail URL.
 * @property {string} medium - Medium size URL.
 * @property {string} large - Large size URL.
 * @property {string} tall - Tall version URL.
 */

/**
 * Represents the color or light intensity values for different quadrants of an image.
 * @typedef {Object} ImageIntensities - Intensity values by quadrant.
 * @property {number} ne - Northeast quadrant intensity.
 * @property {number} nw - Northwest quadrant intensity.
 * @property {number} se - Southeast quadrant intensity.
 * @property {number} sw - Southwest quadrant intensity.
 */

/**
 * Represents the comprehensive data of a single image parsed from the API.
 * @typedef {Object} ImageObj - Media and metadata shared by search and favorites.
 * @property {string} format - File format.
 * @property {number} commentCount - Number of comments.
 * @property {number} id - The image's unique ID.
 * @property {string} booruUrl - The source booru URL.
 * @property {string} name - The filename or title.
 * @property {string[]} tags - List of tags associated with the image.
 * @property {number[]} tagIds - List of tag ids associated with the image.
 * @property {string[]} sourceUrls - List of source links.
 * @property {string} viewUrl - File link.
 * @property {number} faves - Number of favorites.
 * @property {number} size - File size in bytes.
 * @property {number|null} uploaderId - ID of the uploader.
 * @property {string} description - Image description markdown.
 * @property {string} mimeType - The file MIME type.
 * @property {number} downvotes - Number of downvotes.
 * @property {number} upvotes - Number of upvotes.
 * @property {number} origSize - Original file size before processing.
 * @property {ImageRepresentations} representations - Object containing different image sizes.
 * @property {number} updatedAt - Unix timestamp of the last update.
 * @property {number} createdAt - Unix timestamp of creation.
 * @property {number} firstSeenAt - Unix timestamp of when the image was first indexed.
 * @property {string|null} sha512Hash - SHA512 hash of the file.
 * @property {string|null} uploader - Username of the uploader.
 * @property {string|null} origSha512Hash - Original SHA512 hash.
 * @property {number | boolean} hiddenFromUsers - Boolean flag (stored as 0/1) for hidden status.
 * @property {number | boolean} spoilered - Boolean flag (stored as 0/1) for spoiler status.
 * @property {number | boolean} processed - Boolean flag (stored as 0/1) for processing status.
 * @property {number | boolean} thumbnailsGenerated - Boolean flag (stored as 0/1) for thumbnail status.
 * @property {number | boolean} animated - Boolean flag (stored as 0/1) for animation status.
 * @property {number} aspectRatio - The width/height ratio.
 * @property {number|null} duplicateOf - ID of the original image if this is a duplicate.
 * @property {string|null} deletionReason - Reason for deletion if applicable.
 * @property {number} height - Pixel height.
 * @property {number} width - Pixel width.
 * @property {string} sourceUrl - Primary source URL.
 * @property {number} [score] - Raw vote score when available.
 * @property {number} wilsonScore - Calculated popularity score.
 * @property {ImageIntensities|null} intensities - Brightness data for the image.
 */

/**
 * Extends the ImageObj to include the current user's interaction state with the image.
 * @typedef {ImageObj & { interaction: InteractionValue }} ImageResult - Image with board interaction data.
 */

/**
 * Fetches images from the booru API using a search query and automatically applies the user's selected filter.
 * @param {string} booruUrl - The source booru.
 * @param {string} apiKey - Authentication key.
 * @param {string} query - Search query string.
 * @param {number} [page] - Page number.
 * @param {number} [perPage] - Items per page.
 * @param {string} [sd] - Sort direction ('asc' or 'desc').
 * @param {string} [sf] - Sort field (e.g., 'created_at').
 * @param {number|null} [limit=null] - Content limit.
 * @param {AbortSignal} [signal] - Optional cancellation signal for the search request.
 * @param {number|null} [selectedFilter] - Batch filter supplied with an already expanded query.
 * @returns {Promise<{ total: number; interactions: any[]; images: any[]; per_page?:number; filterId:number|null }>} Response with the filter used for this request.
 */
export const searchImagesApi = async (
  booruUrl,
  apiKey,
  query,
  page,
  perPage,
  sd,
  sf,
  limit,
  signal = undefined,
  selectedFilter = undefined,
) => {
  const q =
    selectedFilter !== undefined || apiKey?.trim()
      ? query
      : anonymousQuery(query, anonymousTags(booruUrl, apiKey));
  if (q === null) return { total: 0, images: [], interactions: [], filterId: null };
  /**
   * Request parameters.
   * @type {Record<string, any>} - Search expression and optional API controls.
   */
  const data = { q };

  if (typeof page === 'number') data.page = page;
  if (typeof perPage === 'number') data.per_page = perPage;
  if (typeof sd === 'string') data.sd = sd;
  if (typeof sf === 'string') data.sf = sf;
  if (typeof limit === 'number') data.limit = limit;

  const filterId = selectedFilter === undefined ? await getBooruFilterId(booruUrl) : selectedFilter;
  if (filterId !== null) {
    if (!validFilterId(filterId)) throwApiError(t('apiFilters'), 'filter.id');
    data.filter_id = filterId;
  }

  const result = await fetchPhilomena(booruUrl, 'search/images', apiKey, data, signal);
  const ctx = t('apiImages');

  if (!Number.isSafeInteger(result.total) || result.total < 0) throwApiError(ctx, 'result.total');
  if (!Array.isArray(result.interactions)) throwApiError(ctx, 'result.interactions');
  if (!Array.isArray(result.images) || !validImageIds(result.images))
    throwApiError(ctx, 'result.images');

  return { ...result, filterId };
};

/**
 * Normalizes a query string by sorting tags alphabetically to ensure consistent caching.
 * @param {string} rawQuery - The original query string.
 * @returns {string} The normalized query string.
 */
const normalizeQueryString = (rawQuery) => {
  if (rawQuery === '*' || rawQuery.trim() === '') return '*';
  return rawQuery
    .split(',')
    .map((term) => term.trim().toLowerCase())
    .filter((term) => term !== '')
    .sort()
    .join(', ');
};

/**
 * Internal tracking for total images per query to manage pagination.
 * @typedef {Object} TotalImagesCounter - Result total associated with a board query.
 * @property {string} id Unique identifier for the counter (booru + query).
 * @property {string} booruUrl The associated booru URL.
 * @property {string} query The normalized search query.
 * @property {number} total The total count reported by the API.
 * @property {number} updatedAt Timestamp of the last update.
 */

/**
 * Parses raw image data from the Philomena API into the format required by the local database.
 * @param {string} booruUrl - The source booru URL.
 * @param {Record<string, any>} img - Raw image object from API.
 * @returns {ImageObj} Formatted and validated image object.
 */
export const parseImageData = (booruUrl, img) => ({
  id: img.id,
  booruUrl,
  name: img.name,
  format: img.format,
  tags: checkArray(img.tags, 'string'),
  tagIds: checkArray(img.tag_ids, 'number'),
  viewUrl: img.view_url,
  sourceUrls: checkArray(img.source_urls, 'string'),
  faves: img.faves,
  size: img.size,
  uploaderId: img.uploader_id,
  uploader: img.uploader,
  description: img.description,
  mimeType: img.mime_type,
  downvotes: img.downvotes,
  upvotes: img.upvotes,
  origSize: img.orig_size,
  commentCount: img.comment_count,
  representations: {
    full: checkItem(img.representations.full, 'string'),
    small: checkItem(img.representations.small ?? '', 'string'),
    thumb_tiny: checkItem(img.representations.thumb_tiny ?? '', 'string'),
    thumb_small: checkItem(img.representations.thumb_small ?? '', 'string'),
    thumb: checkItem(img.representations.thumb ?? '', 'string'),
    medium: checkItem(img.representations.medium ?? '', 'string'),
    large: checkItem(img.representations.large ?? '', 'string'),
    tall: checkItem(img.representations.tall ?? '', 'string'),
  },
  intensities: img.intensities
    ? {
        ne: checkItem(img.intensities.ne, 'number'),
        nw: checkItem(img.intensities.nw, 'number'),
        se: checkItem(img.intensities.se, 'number'),
        sw: checkItem(img.intensities.sw, 'number'),
      }
    : null,
  updatedAt: new Date(img.updated_at).valueOf(),
  createdAt: new Date(img.created_at).valueOf(),
  firstSeenAt: new Date(img.first_seen_at).valueOf(),
  sha512Hash: img.sha512_hash,
  hiddenFromUsers: img.hidden_from_users ? 1 : 0,
  origSha512Hash: img.orig_sha512_hash,
  score: img.score ?? img.upvotes - img.downvotes,
  wilsonScore: img.wilson_score,
  thumbnailsGenerated: img.thumbnails_generated ? 1 : 0,
  aspectRatio: img.aspect_ratio,
  deletionReason: img.deletion_reason,
  duplicateOf: img.duplicate_of,
  animated: img.animated ? 1 : 0,
  spoilered: img.spoilered ? 1 : 0,
  processed: img.processed ? 1 : 0,
  height: img.height,
  width: img.width,
  sourceUrl: img.source_url,
});

/**
 * Normalizes an Image object restoring boolean fields.
 *
 * The argument is database image record (using 0/1).
 * @template {ImageObj} T - Image subtype preserved during conversion.
 * @param {T} img - Record whose numeric flags are converted in place.
 * @returns {T} - Same record with boolean flags.
 */
export const fixImageObj = (img) => {
  img.animated = img.animated ? true : false;
  img.hiddenFromUsers = img.hiddenFromUsers ? true : false;
  img.processed = img.processed ? true : false;
  img.spoilered = img.spoilered ? true : false;
  img.thumbnailsGenerated = img.thumbnailsGenerated ? true : false;
  return img;
};

/**
 * Tracks sync attempts by board.
 * @type {Record<string, number>} Internal counter for sync operations per booru.
 */
const syncTimes = {};

/**
 * Formats interaction data from an API response into local InteractionObj records.
 * @param {string} booruUrl - The source booru URL.
 * @param {{ total: number; interactions: any[]; images: any[] }} data - The API response data.
 * @returns {InteractionObj[]} List of formatted interactions.
 */
const getInteractions = (booruUrl, data) => {
  /**
   * Activity mapping.
   * @type {InteractionObj[]} - Interaction records prepared for storage.
   */
  const formattedInteractions = [];

  /**
   * Incoming activity.
   * @type {InteractionObj[]} - Board interactions to normalize.
   */
  data.interactions.forEach((int) => {
    const value =
      int.interaction_type === 'faved'
        ? 'faved'
        : int.interaction_type === 'voted'
          ? int.value === 'up'
            ? 'upVote'
            : int.value === 'down'
              ? 'downVote'
              : null
          : null;

    const id = `${booruUrl}_${int.image_id}`;
    const oldInteraction = formattedInteractions.find((int2) => int2.id === id);
    if (oldInteraction) {
      if (value === 'faved') oldInteraction.value = value;
      return;
    }

    formattedInteractions.push({
      id,
      booruUrl,
      imageId: int.image_id,
      value,
    });
  });

  const byImage = new Map(formattedInteractions.map((item) => [item.imageId, item.value]));
  const results = data.images ?? [];
  publish(results.map(({ id }) => ({ booruUrl, imageId: id, value: byImage.get(id) ?? null })));
  return formattedInteractions;
};

/**
 * Board error.
 * @typedef {{ origin:string, hostname: string, message: string, overlap?:boolean, sourcePage?:number }} GalleryFailure - Exact board origin, hostname and display message, with the visible source page when its check fails and overlap when the range needs refreshing.
 */

/** Rehydrate only complete, recent pages that belong to this pane's search.
 * @param {string} id - Account, filter, query, sort, batch size and page identity.
 * @param {number} count - Expected records on this page.
 * @returns {Promise<ImageResult[]|null>} - Ordered images with current stored interactions, or a cache miss.
 */
async function cachedPage(id, count) {
  const [page] = await dbConnection.select({ from: 'GalleryPages', where: { id } });
  if (!page || Date.now() - page.updatedAt >= pageLifetime || page.keys.length !== count || !count)
    return null;
  /** Use board-specific primary keys for both lookups.
   * @type {string[]} - Membership in remote order.
   */
  const keys = page.keys;
  /** Load matching media and account activity.
   * @type {[ImageObj[],InteractionObj[]]} - Cached images and interactions.
   */
  const [rows, activity] = await Promise.all([
    dbConnection.select({ from: 'BoardImages', where: { imageKey: { in: keys } } }),
    dbConnection.select({ from: 'Interactions', where: { id: { in: keys } } }),
  ]);
  const byKey = new Map(rows.map((row) => [imageKey(row), row]));
  const values = new Map(activity.map((item) => [item.id, item.value]));
  const images = [];
  for (const key of keys) {
    const row = byKey.get(key);
    if (!row) return null;
    images.push(fixImageObj({ ...row, interaction: values.get(key) ?? null }));
  }
  return images;
}

/** Keep validated auxiliary IDs only while redirecting an empty destination.
 * @typedef {Map<string,{total:number,size:number,expires:number,signal:AbortSignal,rows:Map<number,{id:number}[]>}>} RedirectChecks - Search identity to total, effective limit, expiry in epoch milliseconds, cancellation scope and numbered probes.
 */

/**
 * Downloads a page of images from the specified booru and inserts it into the local IndexedDB.
 * @param {string} booruUrl - The booru instance URL.
 * @param {string} apiKey - The user's API key.
 * @param {string} [query='*'] - The search query.
 * @param {number} [page=1] - The page number to fetch.
 * @param {number} [perPage] - Results per page.
 * @param {string} [sd] - Sort direction.
 * @param {string} [sf] - Sort field.
 * @param {number} [accountId] - Local account identity.
 * @param {AbortSignal} [signal] - Cancels superseded page requests.
 * @param {ReturnType<typeof pageSession>} [session] - Per-pane board state.
 * @param {ReturnType<typeof visibleBoundary>|ReturnType<typeof visibleBoundary>[]} [boundary] - Visible edge or both neighbors of a missing batch.
 * @param {boolean} [restore] - Restore an existing history entry independently of the previous view.
 * @param {RedirectChecks} [checks] - Size probes from this operation only.
 * @param {Map<string,string>} [usedFilters] - Actual filter resolved for each origin, including defaults.
 * @returns {Promise<{total: number, size:number, images:ImageResult[], failure?: GalleryFailure}>} Gallery sync result.
 */
const syncGalleryPage = async (
  booruUrl,
  apiKey,
  query = '*',
  page = 1,
  perPage = 50,
  sd = undefined,
  sf = undefined,
  accountId = 0,
  signal = undefined,
  session = pageSession(),
  boundary,
  restore = false,
  checks,
  usedFilters,
) => {
  if (typeof syncTimes[booruUrl] !== 'number') syncTimes[booruUrl] = 0;
  syncTimes[booruUrl]++;
  const time = syncTimes[booruUrl];
  let conflictingPage = false;
  let sourcePage;

  try {
    const filter = await getBooruFilterId(booruUrl);
    signal?.throwIfAborted();
    const lists = anonymousTags(booruUrl, apiKey);
    usedFilters?.set(booruUrl, JSON.stringify([filter, lists]));
    const effective = apiKey?.trim() ? query : anonymousQuery(query, lists);
    if (effective === null) {
      session.delete(booruUrl);
      return { total: 0, images: [], size: perPage };
    }
    query = effective;
    const identity = JSON.stringify([booruUrl, accountId, filter, query, sf, sd, perPage]);
    const id = JSON.stringify([identity, page]);
    if (session.get(booruUrl)?.identity !== identity) session.delete(booruUrl);
    const prior = session.get(booruUrl);
    const edges = (Array.isArray(boundary) ? boundary : [boundary]).flatMap((map) => {
      const edge = map?.get(booruUrl);
      return prior && edge?.identity === identity && Math.abs(edge.page - page) === 1 ? [edge] : [];
    });
    const pending = prior?.pending ?? new Map();
    const sources = new Set(pending.get(page) ?? []);
    const { known, fallback } = boardProgress(session, booruUrl, identity, page);
    let size = known?.size ?? perPage;
    if (known && !known.recheck && !sources.size) {
      const count = expectedCount(known.total, page, size);
      if (count <= 0) return { total: known.total, images: [], size };
      const entry = known.visited.get(page);
      if (
        entry?.stored &&
        edges.every(
          (edge) =>
            edge.size === size && confirmedNeighbors(known.visited, edge.page, edge.ids, page),
        )
      ) {
        const cached = await cachedPage(id, count).catch(() => null);
        signal?.throwIfAborted();
        if (
          cached &&
          validImageIds(cached) &&
          matchesPage(entry.ids, cached) &&
          cached.every((row) => row.booruUrl === booruUrl)
        )
          return { total: known.total, images: cached, size };
      }
    }
    /** Keep probes on the same query, filter and requested page size.
     * @param {number} n - Remote page to read.
     */
    const read = (n) =>
      searchImagesApi(booruUrl, apiKey, query, n, perPage, sd, sf, undefined, signal, filter);
    let data;
    let compatible = !!fallback && !sources.size;
    /** Stage distinct probes until the entire response has passed validation.
     * @type {Map<number,{id:number}[]>} - Probe rows used only inside this request.
     */
    const probes = new Map();
    try {
      data = await read(page);
      signal?.throwIfAborted();
      // Skip probes and cache writes for a destination superseded during its network read.
      if ((readBooruFilters()[booruUrl] ?? null) !== filter)
        throwApiError(t('apiImages'), 'filter_id');
      const conflicts = known ? conflictingPages(known.visited, page, data.images) : [];
      for (const number of conflicts) sources.add(number);
      const overlap = sources.size > 0;
      conflictingPage = overlap;
      const ambiguous = needsSizeCheck(data.total, page, data.images.length, size, perPage);
      const reported = data.per_page;
      if (
        reported !== undefined &&
        Number.isSafeInteger(reported) &&
        reported > 0 &&
        reported <= perPage
      ) {
        size = reported;
      } else if (data.total > 0 && (ambiguous || overlap)) {
        // A failed probe cannot establish an offset, even if the batch fits the old remainder.
        conflictingPage = overlap;
        compatible = compatible && data.total === fallback?.total && data.images.length === 0;
        const saved = checks?.get(identity);
        const reusable =
          saved &&
          saved.signal === signal &&
          saved.expires > Date.now() &&
          saved.total === data.total &&
          saved.size === size &&
          data.images.length === expectedCount(data.total, page, size) &&
          !overlap;
        /** Reuse validated size probes only after checking a fresh destination response.
         * @param {number} number - First or second page of this same board.
         */
        const sizeProbe = async (number) => {
          const rows = reusable && saved.rows.get(number);
          if (rows) return { total: saved.total, images: rows, per_page: saved.size };
          return read(number);
        };
        const first = page === 1 ? data : await sizeProbe(1);
        signal?.throwIfAborted();
        if (first.total !== data.total || !first.images.length)
          throwApiError(t('apiImages'), 'result.images.length');
        if (page !== 1) probes.set(1, first.images);
        const requestedIds = new Set(data.images.map((row) => row.id));
        if (page !== 1 && first.images.some((row) => requestedIds.has(row.id))) {
          conflictingPage = true;
          throwApiError(t('apiImages'), 'result.images.id');
        }
        if (first.images.length < Math.min(perPage, first.total)) {
          compatible =
            compatible &&
            first.images.length === fallback?.size &&
            (first.per_page === undefined || first.per_page === fallback?.size);
          const second = page === 2 ? data : await sizeProbe(2);
          if (page !== 2) probes.set(2, second.images);
          if (page > 2 && second.images.some((row) => requestedIds.has(row.id))) {
            conflictingPage = true;
            throwApiError(t('apiImages'), 'result.images.id');
          }
          size = confirmedSize(perPage, first, second);
          if (size !== first.images.length) throwApiError(t('apiImages'), 'result.images.length');
        } else {
          if (first.images.length !== Math.min(perPage, first.total))
            throwApiError(t('apiImages'), 'result.images.length');
          size = perPage;
        }
        conflictingPage = false;
      }
      signal?.throwIfAborted();
      // Recheck conflicting pages outside the size probes, including on repeated retries.
      // A live board can move IDs. Compare fresh responses before replacing old evidence.
      if (overlap || (known?.size === size && probes.size)) {
        conflictingPage = true;
        const fresh = pageHistory();
        rememberPage(fresh, page, data.images);
        for (const number of probes.keys()) sources.add(number);
        for (const source of sources) {
          let rows = probes.get(source);
          if (!rows) {
            const checked = await read(source);
            signal?.throwIfAborted();
            if (
              checked.total !== data.total ||
              (checked.per_page !== undefined && checked.per_page !== size) ||
              checked.images.length !== expectedCount(data.total, source, size)
            )
              throwApiError(t('apiImages'), 'result.images.length');
            rows = checked.images;
            probes.set(source, rows);
          }
          if (
            conflictingPages(fresh, source, rows).length ||
            (known?.size === size &&
              conflictingPages(known.visited, source, rows).some(
                (n) => n !== page && !sources.has(n),
              ))
          )
            throwApiError(t('apiImages'), 'result.images.id');
          rememberPage(fresh, source, rows);
        }
        conflictingPage = false;
      }
      if (data.images.length !== expectedCount(data.total, page, size)) {
        throwApiError(t('apiImages'), 'result.images.length');
      }
    } catch (error) {
      signal?.throwIfAborted();
      if (conflictingPage) {
        if (known) invalidateCacheEntries(known.visited);
        for (const number of probes.keys()) sources.add(number);
        // Retain page numbers only. Even the first request can conflict with a size probe.
        if (sources.size) {
          pending.delete(page);
          pending.set(page, [...sources].slice(-130));
          if (pending.size > 128) pending.delete(pending.keys().next().value);
          const progress = prior ?? {
            identity,
            total: 0,
            size: 0,
            expires: 0,
            visited: pageHistory(),
          };
          session.set(booruUrl, { ...progress, pending });
        }
      }
      // Never renew the expired entry. The next request must try the board again.
      if (fallback && compatible && isTransientBoardError(error))
        return { total: fallback.total, images: [], size: fallback.size };
      throw error;
    }
    if (checks && signal && !data.images.length && probes.has(1)) {
      const rows = new Map();
      for (const number of [1, 2]) {
        const probe = probes.get(number);
        if (probe)
          rows.set(
            number,
            probe.map(({ id }) => ({ id })),
          );
      }
      checks.set(identity, {
        signal,
        total: data.total,
        size,
        expires: Date.now() + pageLifetime,
        rows,
      });
    }
    for (const edge of edges) {
      if (restore || !prior || !data.images.length) continue;
      if (edge.size !== size) {
        if (!Array.isArray(boundary)) continue;
        sourcePage = edge.page;
        conflictingPage = true;
        prior.recheck = true;
        throwApiError(t('apiImages'), 'result.images.length');
      }
      // Reuse an unchanged pair when only the opposite neighbor needs validation.
      if (
        Array.isArray(boundary) &&
        known &&
        !known.recheck &&
        known.total === data.total &&
        known.size === size &&
        !probes.has(edge.page) &&
        confirmedNeighbors(known.visited, edge.page, edge.ids, page) &&
        matchesPage(known.visited.get(page)?.ids, data.images)
      )
        continue;
      // Totals alone cannot distinguish an append from a shift across the visible edge.
      sourcePage = edge.page;
      let rows = probes.get(sourcePage);
      if (!rows) {
        const source = await read(sourcePage);
        signal?.throwIfAborted();
        if (
          source.total !== data.total ||
          (source.per_page !== undefined && source.per_page !== size) ||
          source.images.length !== expectedCount(data.total, sourcePage, size)
        )
          throwApiError(t('apiImages'), 'result.images.length');
        rows = source.images;
        probes.set(sourcePage, rows);
      }
      // While moving backwards, an append to the far end of the last page is harmless.
      const visibleRows =
        page < sourcePage && data.total > edge.total ? rows.slice(0, edge.ids.size) : rows;
      if (!matchesPage(edge.ids, visibleRows) || !validImageIds([...rows, ...data.images])) {
        invalidateCacheEntries(prior.visited);
        prior.recheck = true;
        conflictingPage = true;
        throwApiError(t('apiImages'), 'result.images.id');
      }
      sourcePage = undefined;
    }
    const normalizedQuery = normalizeQueryString(query);
    const fetchedImageIds = data.images.map((img) => img.id);
    /**
     * Cache writes.
     * @type {ImageObj[]} - Image rows prepared from the API response.
     */
    const formattedImages = data.images.map((img) => parseImageData(booruUrl, img));
    void refreshOffline(formattedImages).catch(() => {});
    const formattedInteractions = getInteractions(booruUrl, data);

    const images = formattedImages.map((img) =>
      fixImageObj({
        ...img,
        interaction: formattedInteractions.find((item) => item.imageId === img.id)?.value ?? null,
      }),
    );
    let stored = false;
    try {
      if (formattedImages.length)
        await dbConnection.insert({
          into: 'BoardImages',
          values: formattedImages.map((img) => ({ ...img, imageKey: imageKey(img) })),
          upsert: true,
        });

      if (formattedInteractions.length > 0) {
        await dbConnection.insert({
          into: 'Interactions',
          values: formattedInteractions,
          upsert: true,
        });
      }

      /**
       * Active interactions.
       * @type {number[]} - IDs of images with account activity.
       */
      const interactedImageIds = data.interactions.map((int) => int.image_id);
      /**
       * Missing interactions.
       * @type {number[]} - Fetched image IDs without current activity.
       */
      const nonInteractedImageIds = fetchedImageIds.filter(
        (id) => !interactedImageIds.includes(id),
      );

      if (nonInteractedImageIds.length > 0) {
        /**
         * Stale activity.
         * @type {string[]} - Interaction keys to delete from storage.
         */
        const interactionIdsToRemove = nonInteractedImageIds.map((id) => `${booruUrl}_${id}`);
        await dbConnection.remove({
          from: 'Interactions',
          where: { id: { in: interactionIdsToRemove } },
        });
      }

      signal?.throwIfAborted();

      await dbConnection.insert({
        into: 'GalleryPages',
        values: [{ id, booruUrl, keys: formattedImages.map(imageKey), updatedAt: Date.now() }],
        upsert: true,
      });

      stored = true;
      await dbConnection.insert({
        into: 'TotalImagesCounter',
        values: [
          {
            id: `${booruUrl}_${normalizedQuery}`,
            booruUrl: booruUrl,
            query: normalizedQuery,
            total: data.total,
            updatedAt: Date.now(),
          },
        ],
        upsert: true,
      });
    } catch {
      signal?.throwIfAborted();
      logger.warn('Gallery cache write failed');
    }

    logger.log(`Synced page ${page} from ${booruUrl} (${time})`);
    signal?.throwIfAborted();
    const state =
      known && known.size === size
        ? known
        : {
            identity,
            size,
            total: data.total,
            expires: Date.now() + pageLifetime,
            visited: pageHistory(),
          };
    // A new total invalidates cached offsets, but earlier IDs still reveal repeated pages.
    if (state.total !== data.total) {
      invalidateCacheEntries(state.visited);
      state.total = data.total;
    }
    for (const [number, rows] of probes) rememberPage(state.visited, number, rows);
    rememberPage(state.visited, page, data.images, stored);
    confirmNeighbors(state.visited, page, probes);
    state.recheck = false;
    pending.delete(page);
    session.set(booruUrl, { ...state, pending });
    return { total: data.total, images, size };
  } catch (error) {
    signal?.throwIfAborted();
    const failure = {
      sourcePage,
      overlap: conflictingPage,
      origin: booruUrl,
      hostname: new URL(booruUrl).hostname,
      message: boardErrorMessage(error, apiKey),
    };
    logger.error('Failed to sync gallery page:', failure.hostname);
    return { total: 0, images: [], failure, size: perPage };
  }
};

/**
 * Background task that syncs gallery pages for multiple connected accounts.
 * @param {Object} [config] - Configuration object.
 * @param {string} [config.query='*'] - Search query.
 * @param {number} [config.page=1] - Page number.
 * @param {ReturnType<typeof pageSession>} [config.session] - Board progress shared by adjacent requests.
 * @param {RedirectChecks} [config.checks] - Size probes shared with the last-page redirect.
 * @param {boolean} [config.restore] - Load a stand-alone route without merging or rejecting it on source drift.
 * @param {ReturnType<typeof visibleBoundary>|ReturnType<typeof visibleBoundary>[]} [config.boundary] - Visible source or adjacent recovery snapshots.
 * @param {AbortSignal} [config.signal] - Cancels obsolete requests.
 * @param {string[]|null} [config.allowedBoorus=null] - Boorus to sync.
 * @param {number} [config.perPage=50] - Limit per booru.
 * @param {Account} [config.account] - Specific account to sync.
 * @param {string} [config.sd='desc'] - Sort direction.
 * @param {string} [config.sf='created_at'] - Sort field.
 * @returns {Promise<{ usedFilters:Map<string,string>; images:ImageResult[]; ranges:ReturnType<typeof boardRanges>; offset:number; totalPages:number; totalCount: number; failedBoards: GalleryFailure[]; }>} Batch and resolved filters for a final check after waiting for other panels.
 */
export const syncUserGalleryPages = async ({
  query = '*',
  page = 1,
  signal,
  session,
  boundary,
  restore,
  checks,
  allowedBoorus = null,
  perPage = 50,
  account,
  sd = 'desc',
  sf = 'created_at',
} = {}) => {
  const allAccounts = !account ? await getActiveAccounts() : [account];

  // Hard filters the accounts to prevent unnecessary API requests
  const accounts = allowedBoorus
    ? allAccounts.filter((acc) => allowedBoorus.includes(acc.booruUrl))
    : allAccounts;

  const usedFilters = new Map();
  /** Load one board and capture the resolved filter before issuing its requests.
   * @param {Account} account - Selected board account.
   */
  const load = (account) =>
    syncGalleryPage(
      account.booruUrl,
      account.apiKey,
      query,
      page,
      perPage,
      sd,
      sf,
      account.id,
      signal,
      session,
      boundary,
      restore,
      checks,
      usedFilters,
    );
  const results = await Promise.all(accounts.map(load));
  signal?.throwIfAborted();
  if (results.length)
    await enforceStorageLimit().catch(() => logger.warn('Gallery cache cleanup failed'));
  signal?.throwIfAborted();
  // One selective retry prevents a changing preference from causing an unbounded loop.
  for (let attempt = 0; attempt < 2; attempt++) {
    const filters = readBooruFilters();
    const changed = accounts.flatMap(({ booruUrl, apiKey }, i) =>
      usedFilters.has(booruUrl) &&
      usedFilters.get(booruUrl) !==
        JSON.stringify([filters[booruUrl] ?? null, anonymousTags(booruUrl, apiKey)])
        ? [i]
        : [],
    );
    if (!changed.length) break;
    if (attempt === 0) {
      await Promise.all(
        changed.map(async (i) => {
          results[i] = await load(accounts[i]);
        }),
      );
      signal?.throwIfAborted();
    } else
      for (const i of changed) {
        const origin = accounts[i].booruUrl;
        session?.delete(origin);
        results[i] = {
          images: [],
          total: 0,
          size: perPage,
          failure: { origin, hostname: new URL(origin).hostname, message: t('apiFetch') },
        };
      }
  }
  const failedBoards = results.flatMap(({ failure }) => (failure ? [failure] : []));
  const images = results.flatMap((result) => result.images);
  orderImages(images, sf, sd);
  return {
    usedFilters,
    images,
    failedBoards,
    ranges: boardRanges(accounts, results, page),
    ...pageBounds(
      results.map((result) => result.total),
      page,
      results.map((result) => result.size),
    ),
  };
};

/**
 * Fetches a single image by its ID, parses it, caches it in the local database, and returns the formatted data.
 * @param {string} booruUrl - Source booru URL.
 * @param {string} apiKey - User API key.
 * @param {number|string} imageId - The target image ID.
 * @param {(message:string)=>void} [onFailure] - Report errors other than a missing resource to the route.
 * @returns {Promise<ImageResult|null>} Formatted image data with interaction status.
 */
export const fetchSingleImage = async (booruUrl, apiKey, imageId, onFailure) => {
  try {
    const result = await fetchPhilomena(booruUrl, `images/${imageId}`, apiKey);
    const ctx = t('apiImage');

    if (!result.image) throwApiError(ctx, 'image');

    /**
     * Mapped image.
     * @type {ImageObj} - Board media converted to the app schema.
     */
    const formattedImage = parseImageData(booruUrl, result.image);
    void refreshOffline([formattedImage]).catch(() => {});
    const formattedInteractions = getInteractions(booruUrl, { ...result, images: [result.image] });

    /**
     * Viewer record.
     * @type {ImageResult} - Mapped image with interaction state.
     */
    const imageResult = { ...formattedImage, interaction: null };
    imageResult.interaction =
      formattedInteractions.find((int) => int.imageId === formattedImage.id)?.value ?? null;

    // Restores boolean fields for the React components
    return fixImageObj(imageResult);
  } catch (error) {
    if (!(error instanceof BoardHttpError && error.status === 404))
      onFailure?.(boardErrorMessage(error, apiKey));

    return null;
  }
};

/**
 * Fetches the featured image payload for the given booru URL.
 * @param {string} booruUrl - The booru instance URL.
 * @param {string} apiKey - User authentication key.
 * @returns {Promise<ImageResult | null>} Formatted featured image data.
 */
export const getFeaturedImage = async (booruUrl, apiKey) => {
  try {
    const data = await fetchPhilomena(booruUrl, `images/featured`, apiKey);
    const formattedImage = data.image ? parseImageData(booruUrl, fixImageObj(data.image)) : null;
    if (!formattedImage) return null;

    const formattedInteractions = getInteractions(booruUrl, {
      total: 1,
      interactions: data.interactions,
      images: [data.image],
    });
    if (formattedInteractions.length > 0) {
      await dbConnection.insert({
        into: 'Interactions',
        values: formattedInteractions,
        upsert: true,
      });
    }

    /**
     * Viewer record.
     * @type {ImageResult} - Mapped image with interaction state.
     */
    const imageResult = { ...formattedImage, interaction: null };
    imageResult.interaction =
      formattedInteractions.find((int) => int.imageId === formattedImage.id)?.value ?? null;

    return imageResult;
  } catch (error) {
    logger.error('Failed to fetch featured image:', error);
    return null;
  }
};

/**
 * Picks a random image from active boorus matching the query, utilizing remote totals for true randomness.
 * @param {Account[]} accounts - List of accounts to choose from.
 * @param {string} [query='*'] - Filter query for randomness.
 * @returns {Promise<ImageResult|null>} A randomly selected image object.
 */
export const randomImage = async (accounts, query = '*') => {
  const allAccounts = !accounts ? await getActiveAccounts() : accounts;
  if (!Array.isArray(allAccounts) || allAccounts.length === 0) return null;

  /**
   * Query identity.
   * @type {string} - Normalized search expression used for cache lookups.
   */
  const normalizedQuery = normalizeQueryString(query);

  /**
   * Random selection pool.
   * @type {{ account: Account, total: number }[]} - Accounts paired with their result counts.
   */
  const validBoorus = [];

  for (const account of allAccounts) {
    try {
      const data = await searchImagesApi(account.booruUrl, account.apiKey, query, 1, 1);
      /**
       * Remote count.
       * @type {number} - Total reported by the board.
       */
      const apiTotal = data.total;

      /**
       * Stored counts.
       * @type {TotalImagesCounter[]} - Cached counters for the board query.
       */
      const cachedData = await dbConnection.select({
        from: 'TotalImagesCounter',
        where: { id: `${account.booruUrl}_${normalizedQuery}` },
      });

      if (cachedData.length > 0) {
        /**
         * Local count.
         * @type {number} - Previously recorded total for comparison.
         */
        const cachedTotal = cachedData[0].total;

        if (apiTotal !== cachedTotal) {
          await dbConnection.update({
            in: 'TotalImagesCounter',
            set: { total: apiTotal, updatedAt: Date.now() },
            where: { id: `${account.booruUrl}_${normalizedQuery}` },
          });
        }
      } else {
        await dbConnection.insert({
          into: 'TotalImagesCounter',
          values: [
            {
              id: `${account.booruUrl}_${normalizedQuery}`,
              booruUrl: account.booruUrl,
              query: normalizedQuery,
              total: apiTotal,
              updatedAt: Date.now(),
            },
          ],
        });
      }

      if (apiTotal > 0) {
        validBoorus.push({ account, total: apiTotal });
      }
    } catch (error) {
      logger.error(
        `Failed to fetch and cache total for randomImage on ${account.booruUrl}:`,
        error,
      );
    }
  }

  if (validBoorus.length === 0) return null;

  /**
   * Board draw.
   * @type {number} - Index of the selected account.
   */
  const selectedBooruIndex = TinySimpleDice.rollArrayIndex(validBoorus);
  const selectedData = validBoorus[selectedBooruIndex];

  const dice = new TinySimpleDice({ maxValue: selectedData.total, allowZero: false });
  /**
   * Image draw.
   * @type {number} - One-based position in the selected result set.
   */
  const selectedImageNumber = dice.roll();

  // Extreme optimization: We take only 1 item (per_page=1) and the page is the number selected
  /**
   * Random lookup.
   * @type {number} - Page corresponding to the chosen position.
   */
  const targetPage = selectedImageNumber;
  /**
   * Single result request.
   * @type {number} - One image per page for direct selection.
   */
  const perPage = 1;

  try {
    const result = await searchImagesApi(
      selectedData.account.booruUrl,
      selectedData.account.apiKey,
      query,
      targetPage,
      perPage,
    );

    if (result && Array.isArray(result.images) && result.images.length > 0) {
      const rawImage = result.images[0];

      /**
       * Mapped image.
       * @type {ImageObj} - Board media converted to the app schema.
       */
      const formattedImage = parseImageData(selectedData.account.booruUrl, rawImage);
      const formattedInteractions = getInteractions(selectedData.account.booruUrl, result);

      /**
       * Viewer record.
       * @type {ImageResult} - Mapped image with interaction state.
       */
      const imageResult = { ...formattedImage, interaction: null };

      const specificInteraction = formattedInteractions.find(
        (int) => int.imageId === formattedImage.id,
      );

      if (specificInteraction) {
        imageResult.interaction = specificInteraction.value;
      }

      return fixImageObj(imageResult);
    }
  } catch (error) {
    logger.error('Failed to fetch the mathematically calculated random image:', error);
  }

  return null;
};

/**
 * Wipes out all cached images, queries, and interaction data.
 * @returns {Promise<void>} - Resolves when image cache cleanup finishes.
 */
export const clearImageCache = async () => {
  try {
    await dbConnection.clear('GalleryPages');
    await dbConnection.clear('Interactions');
    await dbConnection.clear('BoardImages');
    await dbConnection.clear('TotalImagesCounter');

    logger.log('Image and Query cache cleared successfully.');
  } catch (error) {
    logger.error('Failed to clear image cache:', error);
  }
};
