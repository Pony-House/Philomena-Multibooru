import { swManager } from '../sw/browser/sw.mjs';
import TinyImageLoader from 'tiny-essentials/libs/html/loader/formats/TinyImageLoader';
import TinyMediaCache from 'tiny-essentials/libs/html/loader/utils/TinyMediaCache';
import { crossOriginHost, notifyCorsError } from './notify.js';

const MiB = 1024 ** 2;
const maxDownload = 16 * MiB;
export const imageLimits = {
  count: { min: 50, max: 500, default: 150 },
  size: { min: 4, max: 64, default: 32 },
};
const key = 'app_imageMemory';
const blockPrefix = 'app_corsBlocked:';

/**
 * Constrains a memory setting.
 * @param {keyof typeof imageLimits} field - Limit whose bounds apply.
 * @param {number} value - Proposed count or size in MiB.
 */
function bounded(field, value) {
  const limit = imageLimits[field];
  return Number.isInteger(value) ? Math.max(limit.min, Math.min(value, limit.max)) : limit.default;
}

/**
 * Normalizes image memory settings.
 * @param {{worker?:boolean, staticVideo?:boolean, reloadTabs?:boolean, enabled?: boolean, corsDisabled?: boolean, count?: number, size?: number}} options - Optional worker caching, static thumbnails, tab reloading, enablement, automatic CORS shutdown flag, entry count and size in MiB.
 */
function normalize(options) {
  return {
    worker: options?.worker !== false,
    staticVideo: options?.staticVideo === true,
    reloadTabs: options?.reloadTabs === true,
    enabled: options?.enabled !== false,
    corsDisabled: options?.enabled === false && options.corsDisabled === true,
    count: bounded('count', options?.count ?? imageLimits.count.default),
    size: bounded('size', options?.size ?? imageLimits.size.default),
  };
}

export function getImageMemory() {
  try {
    return normalize(JSON.parse(localStorage.getItem(key) || '{}'));
  } catch {
    return normalize({});
  }
}

let limits = getImageMemory();
const cache = new TinyMediaCache();
let lastBytes = 0;
/** Publish the current size and subsequent byte changes independently of image preference events.
 * @param {(bytes:number)=>void} notify - Receives the total cached file size in this document.
 * @returns {()=>void} Removes the listener.
 */
export function subscribeMemoryBytes(notify) {
  const report = () => notify(cache.bytes);
  changes.addEventListener('bytes', report);
  report();
  return () => changes.removeEventListener('bytes', report);
}
export const staticVideo = () => limits.staticVideo;
export const workerMode = () => limits.worker;
const changes = new EventTarget();

/** Boards currently enabled in Accounts. @type {Set<string>} - Unique board URLs. */
let activeBoards = new Set();
let blockedBoards = readBlockedBoards();
const offlinePrefix = 'app_opfsBlocked:';
let offlineBoards = readBlockedBoards(offlinePrefix);
export const offlineBlocks = () => offlineBoards;
/** Suspend OPFS transfers independently of display requests.
 * @param {string} src - Failed original URL.
 * @param {string} origin - Source board origin.
 */
export function blockOffline(src, origin) {
  const host = crossOriginHost(src);
  if (!host || !navigator.onLine || offlineBoards.has(origin)) return;
  offlineBoards = new Set(offlineBoards).add(origin);
  try {
    localStorage.setItem(offlinePrefix + origin, '1');
  } catch {}
  changes.dispatchEvent(new Event('change'));
  notifyCorsError(host, false);
}
/** Allow another OPFS attempt.
 * @param {string} [board] - Origin to unblock, defaulting to all.
 */
export function retryOffline(board) {
  for (const origin of offlineBoards)
    if (!board || board === origin) localStorage.removeItem(offlinePrefix + origin);
  offlineBoards = readBlockedBoards(offlinePrefix);
  changes.dispatchEvent(new Event('change'));
}

/**
 * Keeps only the board origin, excluding credentials, paths and query parameters.
 * @param {string} board - Board URL from metadata or storage.
 * @returns {string} HTTP(S) origin or an empty string for invalid inputs.
 */
function boardOrigin(board) {
  try {
    const url = new URL(board);
    return ['https:', 'http:'].includes(url.protocol) ? url.origin : '';
  } catch {
    return '';
  }
}

/**
 * Reads independent entries so concurrent failures on different boards cannot overwrite one another.
 * @param {string} [prefix] - Storage namespace, defaulting to display requests.
 * @returns {Set<string>} Blocked origins for this feature.
 */
function readBlockedBoards(prefix = blockPrefix) {
  /** Stored failures. @type {Set<string>} - Valid board origins. */
  const boards = new Set();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const name = localStorage.key(i);
      if (!name?.startsWith(prefix)) continue;
      const origin = name.slice(prefix.length);
      if (origin && boardOrigin(origin) === origin && localStorage.getItem(name) === '1')
        boards.add(origin);
    }
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
  return boards;
}

/**
 * Provides a stable snapshot for the settings manager.
 * @returns {ReadonlySet<string>} Blocked origins until the next list change.
 */
export function getBlockedBoards() {
  return blockedBoards;
}

/**
 * Allows the next media request and restores memory only after an automatic shutdown.
 * @param {string} [origin] - Blocked board origin, or omit to retry all boards.
 */
export function retryMedia(origin) {
  const next = new Set(blockedBoards);
  for (const board of blockedBoards) {
    if (origin !== undefined && origin !== board) continue;
    localStorage.removeItem(blockPrefix + board);
    next.delete(board);
  }
  if (next.size === blockedBoards.size) return;
  blockedBoards = next;
  const current = getImageMemory();
  if (current.corsDisabled) saveImageMemory({ ...current, enabled: true });
  changes.dispatchEvent(new Event('change'));
}

/**
 * Updates the boards used to decide whether every instance failed.
 * @param {string[]} urls - Active account URLs, including boards hidden from search.
 */
export function setMediaBoards(urls) {
  activeBoards = new Set(urls.map(boardOrigin).filter(Boolean));
  if (limits.corsDisabled && [...activeBoards].some((board) => !blockedBoards.has(board))) {
    saveImageMemory({ ...limits, enabled: true });
  }
}

/**
 * Checks whether media fetches are suspended for this board.
 * @param {string} board - Source board URL.
 * @returns {boolean} Whether the board encountered a cross-origin failure.
 */
export function isMediaBlocked(board) {
  return blockedBoards.has(boardOrigin(board));
}

/**
 * Selects the image loader for a board or local asset.
 * @param {string} [board] - Source board URL, omitted for local assets.
 * @returns {boolean} Whether to use the shared cache.
 */
export function isImageMemoryEnabled(board) {
  return limits.enabled && (!board || !isMediaBlocked(board));
}

/**
 * Tracks changes to the loading mode in this tab and other tabs.
 * @param {() => void} notify - Refreshes the subscribed image.
 * @returns {() => void} Removes the subscription.
 */
export function subscribeImageMemory(notify) {
  changes.addEventListener('change', notify);
  return () => changes.removeEventListener('change', notify);
}

/**
 * Applies new limits and switches mounted images between loaders when needed.
 * @param {typeof limits} next - Normalized preferences.
 */
function applyLimits(next) {
  const changed =
    limits.enabled !== next.enabled ||
    limits.worker !== next.worker ||
    limits.staticVideo !== next.staticVideo;
  limits = next;
  if (swManager.isSwAvailable)
    swManager.emitMessage('media', {
      count: next.enabled && next.worker ? next.count : 0,
      size: next.size,
    });
  trim();
  if (changed) changes.dispatchEvent(new Event('change'));
}

// TinyMediaCache's built-in limits run before a new blob is acquired.
// Trim after acquisition so a large image never evicts itself while in use.
function trim() {
  evictIdle();
  if (lastBytes !== cache.bytes) {
    lastBytes = cache.bytes;
    changes.dispatchEvent(new Event('bytes'));
  }
}
function evictIdle() {
  const count = limits.enabled && !limits.worker ? limits.count : 0;
  const bytes = limits.size * MiB;
  if (cache.size <= count && cache.bytes <= bytes) return;
  const idle = cache
    .entries()
    .filter((entry) => !entry.refs)
    .sort((a, b) => a.lastAccess - b.lastAccess);
  for (const entry of idle) {
    if (cache.size <= count && cache.bytes <= bytes) break;
    cache.delete(entry.key);
  }
}

/**
 * Saves image memory preferences.
 * @param {typeof limits} options - Limits to persist and apply to the cache.
 */
export function saveImageMemory(options) {
  const next = normalize(options);
  localStorage.setItem(key, JSON.stringify(next));
  applyLimits(next);
}

window.addEventListener('storage', (event) => {
  if (event.key === null || event.key?.startsWith(offlinePrefix)) {
    offlineBoards = readBlockedBoards(offlinePrefix);
    changes.dispatchEvent(new Event('change'));
  }
  if (event.key === null || event.key?.startsWith(blockPrefix)) {
    blockedBoards = readBlockedBoards();
    changes.dispatchEvent(new Event('change'));
  }
  if (event.key === key || event.key === null) {
    applyLimits(getImageMemory());
  }
});

/**
 * Suspends fetches for a board and reports the failing media host once.
 * @param {string} src - Media URL blocked by the browser.
 * @param {string} board - Source board URL.
 */
export function handleCorsError(src, board) {
  const host = crossOriginHost(src);
  const origin = boardOrigin(board);
  if (!host || !origin || blockedBoards.has(origin) || !navigator.onLine) return;
  blockedBoards = new Set(blockedBoards).add(origin);
  try {
    localStorage.setItem(blockPrefix + origin, '1');
  } catch {
    // Keep the in-memory block and direct image fallback when storage is full.
  }
  const current = getImageMemory();
  let disable = false;
  if (
    current.enabled &&
    activeBoards.has(origin) &&
    [...activeBoards].every((url) => blockedBoards.has(url))
  ) {
    try {
      saveImageMemory({ ...current, enabled: false, corsDisabled: true });
      disable = true;
    } catch {
      // The board-level fallback still works without a persisted preference.
    }
  }
  if (!disable) changes.dispatchEvent(new Event('change'));
  notifyCorsError(host, disable);
}

/**
 * Image delivery.
 * @typedef {(url: string) => void} ShowImage - Callback receiving a displayable URL.
 */
/**
 * Shared download.
 * @typedef {{src: string, viewers: Map<ShowImage,string|undefined>, loader?: TinyImageLoader, cancelled?: boolean}} RequestGroup - Source, subscribers mapped to optional board URLs, optional active loader and whether viewers cancelled it.
 */
/**
 * Download queue.
 * @type {Map<string,RequestGroup>} - Pending requests indexed by source URL.
 */
const pending = new Map();
let running = 0;

function pump() {
  for (const group of pending.values()) {
    if (running >= 4) break;
    if (group.loader) continue;
    for (const [show, board] of group.viewers) {
      if (!isImageMemoryEnabled(board)) {
        group.viewers.delete(show);
        show(group.src);
      }
    }
    if (!group.viewers.size) {
      pending.delete(group.src);
      continue;
    }
    running++;
    void download(group);
  }
}

/**
 * Fetches media for waiting viewers.
 * @param {RequestGroup} group - Subscribers sharing a single source.
 */
async function download(group) {
  const { src, viewers } = group;
  const loader = new TinyImageLoader({
    src,
    cache,
    stream: true,
    progressive: false,
    earlyDecode: false,
    mirror: false,
    timeout: 30000,
  });
  group.loader = loader;
  let receivedResponse = false;
  /**
   * Aborts a download that exceeds the in-memory limit.
   */
  const rejectLarge = () => {
    loader.abort();
  };
  // Check actual bytes too, since Content-Length can be missing or compressed.
  loader.on('response', (response) => {
    receivedResponse = true;
    if (Number(response.headers.get('content-length')) > maxDownload) rejectLarge();
  });
  loader.on('chunk', ({ loaded }) => {
    if (loaded > maxDownload) rejectLarge();
  });
  let ready = false;
  try {
    const worker = limits.worker && swManager.isSwAvailable;
    const url = new URL(src, location.href);
    const eligible =
      worker && /^https?:$/.test(url.protocol) && !url.search && !url.username && !url.password;
    url.hash = '';
    const message = { src: url.href };
    const stored =
      eligible && swManager.isReady
        ? await swManager
            .emitApi('read-media', message, 1500)
            .then((result) => result?.blob)
            .catch(() => null)
        : null;
    if (group.cancelled) return;
    if (stored instanceof Blob) cache.set(src, stored);
    else {
      await loader.load();
      const blob = cache.peek(src)?.blob;
      if (eligible && limits.enabled && limits.worker && blob && blob.size <= maxDownload)
        swManager.emitMessage('media', {
          ...message,
          blob,
          count: limits.count,
          size: limits.size,
        });
    }
    // The last chunk can finish before the abort reaches the stream.
    if (loader.resourceSize > maxDownload) {
      for (const show of viewers.keys()) show(src);
      return;
    }
    ready = true;
    for (const show of viewers.keys()) {
      const entry = cache.acquire(src);
      show(entry?.objectUrl ?? src);
    }
  } catch (error) {
    // A CDN may permit <img> while denying cross-origin fetch.
    if (error instanceof TypeError && !receivedResponse && !group.cancelled) {
      for (const board of viewers.values()) if (board) handleCorsError(src, board);
    }
    for (const show of viewers.keys()) show(src);
  } finally {
    if (pending.get(src) === group) pending.delete(src);
    loader.destroy();
    delete group.loader;
    if (!ready && !group.cancelled && !cache.peek(src)?.refs) cache.delete(src);
    trim();
    running--;
    pump();
  }
}

/**
 * Subscribes to a shared image request.
 * @param {string} src - Original image URL.
 * @param {string|undefined} board - Source board URL, absent for local assets.
 * @param {ShowImage} show - Receives a cached URL or the original source.
 */
export function requestImage(src, board, show) {
  const hit = !pending.has(src) && cache.acquire(src);
  if (hit) {
    show(hit.objectUrl);
    return () => {
      cache.release(src);
      trim();
    };
  }
  /**
   * Subscription target.
   * @type {RequestGroup} - Existing or newly created download group.
   */
  const group = pending.get(src) ?? { src, viewers: new Map() };
  pending.set(src, group);
  let acquired = false;
  /**
   * Delivery handler.
   * @type {ShowImage} - Tracks cache ownership before displaying the URL.
   */
  const receive = (url) => {
    acquired = url !== src;
    show(url);
  };
  group.viewers.set(receive, board);
  pump();
  return () => {
    group.viewers.delete(receive);
    if (acquired) cache.release(src);
    if (!group.viewers.size && pending.get(src) === group) {
      pending.delete(src);
      group.cancelled = true;
      group.loader?.abort();
    }
    trim();
  };
}
