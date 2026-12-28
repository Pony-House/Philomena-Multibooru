import { sw, tinySw } from './config.mjs';

const name = 'philomena-media';
let writes = Promise.resolve();
/** Rebuild the FIFO index once per worker lifetime.
 * @type {Map<string,number>|undefined} - File bytes by public media URL, oldest first.
 */
let sizes;

/** Serialize insertions and evict oldest files using stored byte counts.
 * @param {{src?:string,blob?:Blob,count:number,size:number}} data - Optional media, file count and MiB limits.
 */
async function store({ src, blob, count, size }) {
  if (!count) {
    sizes = undefined;
    await caches.delete(name);
    return;
  }
  // The database worker can evict the cache between writes to recover quota.
  if (sizes && !(await caches.has(name))) sizes = undefined;
  const cache = await caches.open(name);
  if (!sizes) {
    const keys = await cache.keys();
    sizes = new Map();
    for (const key of keys) {
      const response = await cache.match(key);
      sizes.set(key.url, Number(response?.headers.get('x-bytes')));
    }
  }
  const limit = size * 1024 ** 2;
  if (src && blob && blob.size <= limit && blob.type.startsWith('image/')) {
    const url = new URL(src);
    if (url.search || url.username || url.password || !/^https?:$/.test(url.protocol)) return;
    await cache.put(src, new Response(blob, { headers: { 'x-bytes': String(blob.size) } }));
    sizes.delete(src);
    sizes.set(src, blob.size);
  }
  let bytes = Array.from(sizes.values()).reduce((sum, n) => sum + n, 0);
  for (const [key, length] of sizes) {
    if (sizes.size <= count && bytes <= limit) break;
    await cache.delete(key);
    sizes.delete(key);
    bytes -= length;
  }
}

tinySw.onApi('read-media', async ({ data }) => {
  if (typeof data?.src !== 'string') return { blob: null };
  try {
    const response = await caches.match(data.src, { cacheName: name });
    return { blob: response ? await response.blob() : null };
  } catch {
    return { blob: null };
  }
});

tinySw.addMessageListener('media', ({ data }) => {
  if (!data || !Number.isInteger(data.count) || !Number.isInteger(data.size)) return;
  const { src, blob, count, size } = data;
  writes = writes
    .then(() => store({ src, blob, count, size }))
    .catch(() => {
      sizes = undefined;
    });
  return writes;
});

tinySw.addMessageListener('image-update', async ({ clientId, data, replyTo }) => {
  if (!Array.isArray(data?.updates)) return;
  const clients = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) if (client.id !== clientId) replyTo(client, 'image-update', data);
});

tinySw.addMessageListener('home-highlights', async ({ clientId, data, replyTo }) => {
  const key = data?.key;
  if (typeof key !== 'string' || !key.startsWith('app_homeHighlights:')) return;
  const clients = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients)
    if (client.id !== clientId) replyTo(client, 'home-highlights', { key });
});
