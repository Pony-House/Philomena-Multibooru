import TinyOPFSFileSystem from 'tiny-essentials/libs/fs/plugins/OPFS';
import { blockOffline, offlineBlocks } from './imageMemory.js';
import { dbConnection } from '../db/connection.js';
const fs = new TinyOPFSFileSystem();
/** Board metadata used for offline copies.
 * @typedef {import('./api/Images.js').ImageObj} ImageData - Normalized board record.
 */
/** Local file and searchable fields.
 * @typedef {ReturnType<typeof metadata> & {file:string, bytes:number, saved:number}} Entry - File name, media bytes and first save time in milliseconds.
 */
/** Library settings and files in insertion order.
 * @typedef {{automatic:boolean, favorites:boolean, mb:number, unlimited:boolean, items:Entry[]}} Library - Save on view with automatic and on local favorite with favorites. The decimal MB limit applies when automatic is enabled and unlimited is off.
 */
const directory = '/philomena-offline';
export const supported = typeof navigator.storage?.getDirectory === 'function' && !!navigator.locks;
export const changes =
  typeof BroadcastChannel === 'function' ? new BroadcastChannel(directory) : null;
export const events = new EventTarget();

/** Invalidate open history panels only after a committed insert or clear. */
export function downloadsChanged() {
  events.dispatchEvent(new Event('downloads'));
  changes?.postMessage('downloads');
}
changes?.addEventListener('message', (event) => {
  if (event.data === 'downloads') events.dispatchEvent(new Event('downloads'));
});

/** Selects searchable data without keeping download URLs.
 * @param {ImageData} image - Board result.
 */
function metadata(image) {
  const board = new URL(image.booruUrl).origin;
  return {
    key: board + '/images/' + image.id,
    board,
    id: image.id,
    tags: image.tags,
    uploader: image.uploader,
    updated: image.updatedAt,
    hash: image.sha512Hash,
    type: image.mimeType,
  };
}

/** Reads the last committed index.
 * @returns {Promise<Library>} - Favorites enabled for new libraries and indexes predating this setting.
 */
export async function library() {
  await fs.mkdir(directory, { recursive: true });
  const path = directory + '/index.json';
  const data = (await fs.exists(path)) ? await fs.readFile(path, { encoding: 'utf8' }) : '';
  return data
    ? { favorites: true, ...JSON.parse(String(data)) }
    : { automatic: false, favorites: true, mb: 100, unlimited: false, items: [] };
}

/** Replaces one file on successful close.
 * @param {string} name - Private file name.
 * @param {Blob|string} data - Media or serialized index.
 */
async function write(name, data) {
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(
    directory + '/' + name,
    typeof data === 'string' ? data : new Uint8Array(await data.arrayBuffer()),
  );
}

/** Counts media bytes.
 * @param {Entry[]} items - Saved records.
 */
export function usage(items) {
  return items.reduce((sum, item) => sum + item.bytes, 0);
}

/** Commits first, then releases replaced or evicted media.
 * @param {Library} state - New preferences and entries.
 * @param {Entry[]} removed - Entries removed by the caller.
 * @param {string} added - New media to roll back if the index write fails.
 */
async function commit(state, removed = [], added = '') {
  if (state.automatic && !state.unlimited) {
    let total = usage(state.items);
    while (total > state.mb * 1e6 && state.items.length) {
      const item = state.items[0];
      total -= item.bytes;
      removed.push(item);
      state.items.shift();
    }
  }
  try {
    await write('index.json', JSON.stringify(state));
  } catch (error) {
    if (added) await fs.rm(directory + '/' + added, { force: true }).catch(() => {});
    throw error;
  }
  events.dispatchEvent(new Event('change'));
  changes?.postMessage(null);
  for (const item of removed) await fs.rm(directory + '/' + item.file, { force: true });
}

/** Applies limits immediately under the cross-tab writer lock.
 * @param {Omit<Library,'items'>} prefs - Requested mode and capacity.
 */
export function configure(prefs) {
  return navigator.locks.request(directory, async () => {
    if (
      !Number.isFinite(prefs.mb) ||
      prefs.mb <= 0 ||
      (prefs.automatic && !(await navigator.storage.persisted()))
    )
      throw Error();
    const { items } = await library();
    await commit({ ...prefs, items });
  });
}

/** Deletes the selected versions only.
 * @param {string[]} files - Private file names confirmed by the user.
 */
export function discard(files) {
  return navigator.locks.request(directory, async () => {
    const state = await library();
    const selected = new Set(files);
    const removed = state.items.filter((item) => selected.has(item.file));
    state.items = state.items.filter((item) => !selected.has(item.file));
    await commit(state, removed);
  });
}

/** Clears offline files and preferences during factory reset. */
export async function resetOffline() {
  if (!supported) return;
  await navigator.locks.request(directory, async () => {
    await fs.rm(directory, { recursive: true, force: true });
    events.dispatchEvent(new Event('change'));
    changes?.postMessage(null);
  });
}

/** Reads a local preview without a network request.
 * @param {Entry} item - Selected file.
 */
export async function preview(item) {
  // Keep the preview file-backed. Reading a whole video into a typed array
  // would retain a second copy while the media element decodes it.
  const root = await navigator.storage.getDirectory();
  const folder = await root.getDirectoryHandle(directory.slice(1));
  const handle = await folder.getFileHandle(item.file);
  const file = await handle.getFile();
  return file.slice(0, file.size, item.type);
}

/** Export the current OPFS copy without contacting the source board.
 * @param {Entry} item - Indexed file selected from download history.
 */
export async function exportOffline(item) {
  const blob = await preview(item);
  const format = blob.type.split('/')[1]?.split(/[+;]/)[0];
  const extension = format && /^[a-z0-9]+$/i.test(format) ? format : 'bin';
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = new URL(item.board).hostname + '-' + item.id + '.' + extension;
  try {
    link.click();
  } finally {
    // Give the browser time to accept the navigation before releasing the file.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Saves an original or refreshes an existing record from fresh board data.
 * @param {ImageData} image - Current board image.
 * @param {'manual'|'favorite'|'view'|'refresh'} mode - Trigger for the save. Favorites follow the library’s active storage limits.
 */
export async function saveOffline(image, mode) {
  if (!supported) return false;
  return navigator.locks.request(directory, async () => {
    const state = await library();
    if (mode === 'favorite' && !state.favorites) return false;
    const next = metadata(image);
    const old = state.items.find((item) => item.key === next.key);
    if (!old && (mode === 'refresh' || (mode === 'view' && !state.automatic))) return false;
    if (old && old.updated > next.updated) return true;
    if (old && old.hash === next.hash && (next.hash || old.updated === next.updated)) {
      const updated = { ...old, ...next };
      if (JSON.stringify(updated) !== JSON.stringify(old)) {
        Object.assign(old, next);
        await commit(state);
      }
      return true;
    }
    if (state.automatic && mode !== 'manual' && !(await navigator.storage.persisted()))
      throw Error();
    const url = new URL(image.representations.full, image.booruUrl);
    if (!['https:', 'http:'].includes(url.protocol)) throw Error();
    if (offlineBlocks().has(next.board)) throw Error();
    let response;
    try {
      response = await fetch(url, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-cache',
        signal: AbortSignal.timeout(60000),
      });
    } catch (error) {
      if (error instanceof TypeError) blockOffline(url.href, next.board);
      throw error;
    }
    if (!response.ok) throw Error();
    const blob = await response.blob();
    if (state.automatic && mode !== 'manual' && !(await navigator.storage.persisted()))
      throw Error();
    if (
      !blob.size ||
      !/^(image|video)\//.test(blob.type) ||
      (state.automatic && !state.unlimited && blob.size > state.mb * 1e6)
    )
      throw Error();
    const file = crypto.randomUUID();
    const entry = { ...next, file, bytes: blob.size, saved: old?.saved ?? Date.now() };
    if (old) state.items[state.items.indexOf(old)] = entry;
    else state.items.push(entry);
    try {
      await write(file, blob);
    } catch (error) {
      await fs.rm(directory + '/' + file, { force: true }).catch(() => {});
      throw error;
    }
    await commit(state, old ? [old] : [], file);
    await dbConnection
      .insert({
        into: 'Downloads',
        values: [{ path: next.key, bytes: blob.size, saved: Date.now() }],
      })
      .then(downloadsChanged)
      .catch(() => console.warn('Download history unavailable'));
    return true;
  });
}

/** Refreshes saved matches only, leaving gallery requests independent of storage errors.
 * @param {ImageData[]} images - Fresh page of board results.
 */
export async function refreshOffline(images) {
  if (!supported) return;
  const { items } = await library();
  const keys = new Set(items.map((item) => item.key));
  for (const image of images)
    if (keys.has(metadata(image).key))
      await saveOffline(image, 'refresh').catch(() => events.dispatchEvent(new Event('error')));
}
