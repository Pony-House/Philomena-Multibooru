import { anonymousTags } from '../../services/api/anonymousTags.js';
import { storage } from '../../storage.js';
import { shuffleArray } from 'tiny-essentials/basics/array';
import { parseQueryResults } from '../../queries/globalTags.js';
import { readBooruFilters } from '../../services/api/Filters.js';
import { getFeaturedImage, syncUserGalleryPages } from '../../services/api/Images.js';
import { swManager } from '../../sw/browser/sw.mjs';

/** A panel image including the current board interaction.
 * @typedef {import('../../services/api/Images.js').ImageResult} ImageResult - One display record.
 */

/**
 * Load both panels and follow matching updates until the route changes.
 * @param {import('../../services/api/System.js').Account} account - Random featured board.
 * @param {import('../../services/api/System.js').Account[]} boards - Selected active accounts.
 * @param {AbortSignal} signal - Stops pending loads and cross-window subscriptions.
 * @param {(featured: ImageResult|null, trending: ImageResult[], onError?: () => void) => void} display - Replace both panels and their thumbnail failure handler.
 * @param {(error: unknown) => void} report - Report a failed background retry.
 */
export async function loadHighlights(account, boards, signal, display, report) {
  const key = 'app_homeHighlights:' + account.booruUrl;
  const origins = boards.map((board) => board.booruUrl);
  const identity = () => {
    const filters = readBooruFilters();
    return JSON.stringify(
      boards
        .map(({ booruUrl, id, apiKey }) => [
          booruUrl,
          id,
          filters[booruUrl] ?? null,
          anonymousTags(booruUrl, apiKey),
        ])
        .sort(),
    );
  };
  const scope = identity();
  const active = () => !signal.aborted && scope === identity();
  let current = '';
  const notify = () => {
    if (swManager.isSwAvailable) swManager.emitMessage('home-highlights', { key });
  };

  /** Apply a snapshot once and bind failures to this exact version.
   * @param {ImageResult|null} featured - Featured image when available.
   * @param {ImageResult[]} trending - Up to four popular cards.
   * @param {string} raw - Saved snapshot, or empty for uncached results.
   * @param {boolean} retry - Whether to allow one replacement request.
   */
  function show(featured, trending, raw, retry) {
    current = raw;
    let failed = false;
    display(featured, trending, () => {
      if (failed || !active() || current !== raw) return;
      failed = true;
      display(null, []);
      void load(raw, retry).catch((error) => {
        if (!signal.aborted) report(error);
      });
    });
  }

  /** Only the lock holder may remove a failed version or fetch a replacement.
   * @param {string} [broken] - Exact snapshot rejected by a thumbnail.
   * @param {boolean} [fetchMissing] - Stop after eviction if the retry already failed.
   */
  async function load(broken, fetchMissing = true) {
    const update = async () => {
      if (!active()) return;
      let raw = '';
      try {
        raw = storage.snapshot(key) ?? '';
        if (raw && raw !== broken && apply(raw)) return;
        if (raw && (broken === undefined || raw === broken)) {
          storage.removeItem(key);
          notify();
        }
      } catch {
        // A blocked store must not prevent a live load.
      }
      if (!fetchMissing) return;
      const [featured, batch] = await Promise.all([
        getFeaturedImage(account.booruUrl, account.apiKey),
        syncUserGalleryPages({
          query: parseQueryResults('first_seen_at.gt:3 days ago'),
          allowedBoorus: origins,
          perPage: 20,
          sf: 'wilson_score',
          signal,
        }),
      ]);
      if (!active()) return;
      const trending = shuffleArray(batch.images.slice(0, 20)).slice(0, 4);
      let saved = '';
      if (featured && !batch.failedBoards.length) {
        try {
          const expires = Date.now() + 60000 + Math.floor(Math.random() * 240001);
          const value = {
            scope,
            expires,
            featured,
            trending,
            replacement: broken !== undefined,
          };
          if (storage.save(key, value)) {
            saved = JSON.stringify(value);
            notify();
          }
        } catch {
          // Keep displaying fresh results when storage is full.
        }
      }
      show(featured, trending, saved, broken === undefined);
    };
    if (navigator.locks) await navigator.locks.request(key, { signal }, update);
    else await update();
  }

  /** Recheck the stored snapshot instead of trusting message order or payloads.
   * @param {string} raw - Serialized record from this board's shared slot.
   * @returns {boolean} Whether the snapshot is usable for this view.
   */
  function apply(raw) {
    try {
      const { expires, scope: saved, featured, trending, replacement } = JSON.parse(raw);
      const remaining = expires - Date.now();
      if (
        saved === scope &&
        remaining > 0 &&
        remaining <= 300000 &&
        featured?.booruUrl === account.booruUrl &&
        featured.representations?.full &&
        Array.isArray(trending) &&
        trending.length <= 4 &&
        trending.every((row) => origins.includes(row.booruUrl) && row.representations?.full)
      ) {
        if (current !== raw) show(featured, trending, raw, !replacement);
        return true;
      }
    } catch {
      // Ignore malformed snapshots.
    }
    return false;
  }

  await load();
  if (!active()) return;
  const sync = () => {
    if (!active()) return;
    try {
      const raw = storage.snapshot(key);
      if (raw) apply(raw);
      else if (current) {
        current = '';
        display(null, []);
      }
    } catch {
      // Preserve live panels when storage is unavailable.
    }
  };
  /** Handle worker hints for this board only.
   * @param {{data?: {key?: string}}} event - Shared storage key without image or account data.
   */
  const receive = ({ data }) => {
    if (data?.key === key) sync();
  };
  swManager.on('home-highlights', receive);
  signal.addEventListener('abort', () => swManager.off('home-highlights', receive), { once: true });
  window.addEventListener(
    'storage',
    (event) => {
      if (event.key === key || event.key === null) sync();
    },
    { signal },
  );
}
