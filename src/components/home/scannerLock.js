import { t } from '../../i18n.js';
import { swManager } from '../../sw/browser/sw.mjs';

/** Identify scan failures with messages already translated for display. */
export class ScannerError extends Error {}

/**
 * Hold both locks for the lifetime of the page's scan, even if the worker goes idle.
 * @param {string} query - Expression identifying competing scans.
 * @param {AbortSignal} signal - Cancellation signal for this session.
 * @param {() => void} start - Starts polling once the lock is acquired.
 */
export async function runScanner(query, signal, start) {
  if (signal.aborted) return;
  const stopped = new Promise((resolve) =>
    signal.addEventListener('abort', resolve, { once: true }),
  );
  if (navigator.locks) {
    return navigator.locks.request(
      'philomena:query:' + query,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) throw new ScannerError(t('duplicateScan'));
        for (let slot = 0; slot < 3 && !signal.aborted; slot++) {
          const acquired = await navigator.locks.request(
            'philomena:scanner:' + slot,
            { ifAvailable: true },
            async (slotLock) => {
              if (!slotLock || signal.aborted) return false;
              start();
              await stopped;
              return true;
            },
          );
          if (acquired) return;
        }
        if (!signal.aborted) throw new ScannerError(t('scanLimit'));
      },
    );
  }

  // Older browsers use the worker to coordinate tabs when it controls the page.
  if (!swManager.isSwAvailable) {
    start();
    await stopped;
    return;
  }
  await new Promise((resolve, reject) => {
    const started = () => {
      clearTimeout(timer);
      start();
    };
    const finish = (message = '') => {
      clearTimeout(timer);
      swManager.off('SCANNER_STARTED', started);
      swManager.off('SCANNER_LIMIT_REACHED', full);
      swManager.off('SCANNER_DUPLICATE_QUERY', repeated);
      signal.removeEventListener('abort', stop);
      swManager.emitMessage('STOP_SCANNER');
      if (message) reject(new ScannerError(message));
      else resolve(undefined);
    };
    const full = () => finish(t('scanLimit'));
    const repeated = () => finish(t('duplicateScan'));
    const stop = () => finish();
    const timer = setTimeout(() => finish(t('scanTimeout')), 10000);
    swManager.on('SCANNER_STARTED', started);
    swManager.on('SCANNER_LIMIT_REACHED', full);
    swManager.on('SCANNER_DUPLICATE_QUERY', repeated);
    signal.addEventListener('abort', stop, { once: true });
    swManager.emitMessage('REQUEST_START_SCANNER', { queryKey: query });
  });
}
