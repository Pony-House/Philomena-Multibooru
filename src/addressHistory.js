import { checkPersistentStorage } from './components/settings/persistentStorage.js';

/** One public destination in standalone browsing history.
 * @typedef {{url:string,title:string,last:number,weight:number}} Visit - Display URL, page title, last visit in epoch milliseconds and decayed visit count at that time.
 */
const day = 86400000;

/** Give each visit half its influence after three weeks.
 * @param {Visit} row - Saved destination.
 * @param {number} now - Current epoch milliseconds.
 * @returns {number} Effective visit count.
 */
export function score(row, now) {
  return row.weight * 2 ** (Math.min(0, row.last - now) / (21 * day));
}

/** Serialize read-modify-write across PWA windows and close after each operation.
 * @param {(store:IDBObjectStore,rows:Visit[])=>void} change - Synchronous edits within the transaction.
 * @returns {Promise<void>} Resolves on commit.
 */
function edit(change) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('philomena-address-history', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('visits', { keyPath: 'url' });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('visits', 'readwrite');
      db.close();
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      const store = tx.objectStore('visits');
      const read = store.getAll();
      read.onsuccess = () => change(store, read.result);
    };
  });
}

/** Remove one suggestion or clear this history without touching tab navigation.
 * @param {string} [url] - Exact URL, omitted for all records.
 * @returns {Promise<void>} Completes when deletions commit.
 */
export function forgetAddress(url) {
  return edit((store) => (url ? store.delete(url) : store.clear()));
}

/** Age visits normally and reserve emergency eviction for nonpersistent storage.
 * @param {{url:string,title:string}} [visit] - Newly resolved page, omitted when reading.
 * @returns {Promise<Visit[]>} Current ranked snapshot or no suggestions if storage fails.
 */
export async function addressHistory(visit) {
  /** Snapshot from the transaction. @type {Visit[]} - Most useful first after sorting. */
  let rows = [];
  const persistent = await checkPersistentStorage();
  try {
    const estimate = persistent
      ? undefined
      : await navigator.storage?.estimate?.().catch(() => undefined);
    const low = !!estimate?.quota && (estimate.usage ?? 0) >= estimate.quota * 0.95;
    await edit((store, all) => {
      const now = Date.now();
      rows = all.filter((row) => {
        if (now - row.last < 90 * day && score(row, now) >= 0.125) return true;
        store.delete(row.url);
        return false;
      });
      if (visit && !low && visit.url.length <= 4096) {
        const old = rows.find((row) => row.url === visit.url);
        const next = {
          ...visit,
          title: visit.title.slice(0, 256),
          last: now,
          weight: 1 + (old ? score(old, now) : 0),
        };
        rows = rows.filter((row) => row !== old);
        rows.push(next);
        store.put(next);
      }
      rows.sort((a, b) =>
        low ? b.last - a.last : score(b, now) - score(a, now) || b.last - a.last,
      );
      for (const row of rows.splice(low ? Math.floor(rows.length * 0.75) : 1000))
        store.delete(row.url);
      if (low) rows.sort((a, b) => score(b, now) - score(a, now));
    });
    return rows;
  } catch (error) {
    if (!persistent && error instanceof DOMException && error.name === 'QuotaExceededError') {
      await edit((store, all) => {
        all.sort((a, b) => a.last - b.last);
        for (const row of all.slice(0, Math.ceil(all.length / 2))) store.delete(row.url);
      }).catch(() => {});
    }
    return [];
  }
}
