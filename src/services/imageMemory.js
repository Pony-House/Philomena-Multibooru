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
 * @param {{enabled?: boolean, count?: number, size?: number}} options - Optional enablement, entry count and size in MiB.
 */
function normalize(options) {
  return {
    enabled: options?.enabled !== false,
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
const changes = new EventTarget();

export function isImageMemoryEnabled() {
  return limits.enabled;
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
  const changed = limits.enabled !== next.enabled;
  limits = next;
  trim();
  if (changed) changes.dispatchEvent(new Event('change'));
}

// TinyMediaCache's built-in limits run before a new blob is acquired.
// Trim after acquisition so a large image never evicts itself while in use.
function trim() {
  const count = limits.enabled ? limits.count : 0;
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
  if (event.key === key || event.key === null) {
    applyLimits(getImageMemory());
  }
});

/**
 * Disables image memory after a CORS failure and tells the user which host failed.
 * @param {string} src - Media URL blocked by the browser.
 */
export function handleCorsError(src) {
  const host = crossOriginHost(src);
  if (!host) return;
  const current = getImageMemory();
  if (current.enabled) saveImageMemory({ ...current, enabled: false });
  notifyCorsError(host, current.enabled);
}

/**
 * Image delivery.
 * @typedef {(url: string) => void} ShowImage - Callback receiving a displayable URL.
 */
/**
 * Shared download.
 * @typedef {{src: string, viewers: Set<ShowImage>, loader?: TinyImageLoader, cancelled?: boolean}} RequestGroup - Source, subscribers, optional active loader and whether viewers cancelled it.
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
  let tooLarge = false;
  /**
   * Aborts a download that exceeds the in-memory limit.
   */
  const rejectLarge = () => {
    tooLarge = true;
    loader.abort();
  };
  // Check actual bytes too, since Content-Length can be missing or compressed.
  loader.on('response', (response) => {
    if (Number(response.headers.get('content-length')) > maxDownload) rejectLarge();
  });
  loader.on('chunk', ({ loaded }) => {
    if (loaded > maxDownload) rejectLarge();
  });
  let ready = false;
  try {
    await loader.load();
    // The last chunk can finish before the abort reaches the stream.
    if (loader.resourceSize > maxDownload) {
      for (const show of viewers) show(src);
      return;
    }
    ready = true;
    for (const show of viewers) {
      const entry = cache.acquire(src);
      if (entry) show(entry.objectUrl);
    }
  } catch {
    // A CDN may permit <img> while denying cross-origin fetch.
    if (!tooLarge && !group.cancelled) handleCorsError(src);
    for (const show of viewers) show(src);
  } finally {
    if (pending.get(src) === group) pending.delete(src);
    loader.destroy();
    delete group.loader;
    if (!ready && !cache.peek(src)?.refs) cache.delete(src);
    trim();
    running--;
    pump();
  }
}

/**
 * Subscribes to a shared image request.
 * @param {string} src - Original image URL.
 * @param {ShowImage} show - Receives a cached URL or the original source.
 */
export function requestImage(src, show) {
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
  const group = pending.get(src) ?? { src, viewers: new Set() };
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
  group.viewers.add(receive);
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
