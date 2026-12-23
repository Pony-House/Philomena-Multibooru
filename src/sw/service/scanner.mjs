import { logger, sw, tinySw } from './config.mjs';

/**
 * Scanner registry.
 * @type {Map<string, string>} - Active query keyed by client ID.
 */
const activeScanners = new Map();

/**
 * Removes abandoned scanner registrations.
 * @returns {Promise<void>} - Resolves after dropping clients that no longer exist.
 */
const cleanGhostScanners = async () => {
  /**
   * Worker clients.
   * @type {readonly WindowClient[]} - Open clients checked for active registrations.
   */
  const clientList = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });

  /**
   * Live registrations.
   * @type {string[]} - Client IDs retained during cleanup.
   */
  const activeClientIds = clientList.map((c) => c.id);

  for (const id of activeScanners.keys()) {
    if (!activeClientIds.includes(id)) {
      activeScanners.delete(id);
      logger.log(`Removed ghost scanner: ${id}`);
    }
  }
};

// Scanner Logic
tinySw.addMessageListener('REQUEST_START_SCANNER', async ({ clientId, data, reply }) => {
  await cleanGhostScanners();

  /**
   * Scan identity.
   * @type {string} - Requested query key or the default scan.
   */
  const queryKey = data?.queryKey || 'default';

  /**
   * Duplicate check.
   * @type {boolean} - Whether another client holds this query.
   */
  let isDuplicate = false;

  for (const [id, q] of activeScanners.entries()) {
    if (id !== clientId && q === queryKey) {
      isDuplicate = true;
      break;
    }
  }

  if (isDuplicate || activeScanners.has(clientId)) {
    reply('SCANNER_DUPLICATE_QUERY');
  } else if (activeScanners.size >= 3) {
    reply('SCANNER_LIMIT_REACHED');
  } else {
    activeScanners.set(clientId, queryKey);
    reply('SCANNER_STARTED');
  }
});

tinySw.addMessageListener('STOP_SCANNER', ({ clientId, reply }) => {
  activeScanners.delete(clientId);
  reply('SCANNER_STOPPED');
});
