import TinyImageLoader from 'tiny-essentials/libs/html/loader/formats/TinyImageLoader';
import TinyMediaCache from 'tiny-essentials/libs/html/loader/utils/TinyMediaCache';

const MiB = 1024 ** 2;
const maxDownload = 16 * MiB;
export const imageLimits = {
  count: { min: 1, max: 128, default: 48, label: 'Maximum images' },
  size: { min: 4, max: 64, default: 32, label: 'Maximum size (MiB)' },
};
const key = 'app_imageMemory';

/** @param {keyof typeof imageLimits} field @param {number} value */
function bounded(field, value) {
  const limit = imageLimits[field];
  return Number.isInteger(value) ? Math.max(limit.min, Math.min(value, limit.max)) : limit.default;
}

/** @param {{enabled?: boolean, count?: number, size?: number}} options */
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

/** @param {typeof limits} options */
export function saveImageMemory(options) {
  limits = normalize(options);
  localStorage.setItem(key, JSON.stringify(limits));
  trim();
}

window.addEventListener('storage', (event) => {
  if (event.key === key || event.key === null) {
    limits = getImageMemory();
    trim();
  }
});

/** @typedef {(url: string) => void} ShowImage */
/** @typedef {{src: string, viewers: Set<ShowImage>, loader?: TinyImageLoader}} RequestGroup */
/** @type {Map<string,RequestGroup>} */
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

/** @param {RequestGroup} group */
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
  // Check actual bytes too, since Content-Length can be missing or compressed.
  loader.on('response', (response) => {
    if (Number(response.headers.get('content-length')) > maxDownload) loader.abort();
  });
  loader.on('chunk', ({ loaded }) => {
    if (loaded > maxDownload) loader.abort();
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

/** @param {string} src @param {ShowImage} show */
export function requestImage(src, show) {
  const hit = !pending.has(src) && cache.acquire(src);
  if (hit) {
    show(hit.objectUrl);
    return () => {
      cache.release(src);
      trim();
    };
  }
  /** @type {RequestGroup} */
  const group = pending.get(src) ?? { src, viewers: new Set() };
  pending.set(src, group);
  let acquired = false;
  /** @type {ShowImage} */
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
      group.loader?.abort();
    }
    trim();
  };
}
