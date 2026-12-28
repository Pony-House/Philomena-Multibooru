import { QueryManager } from 'jsstore-worker';

class DatabaseManager extends QueryManager {
  /** JsStore can resolve inserts before commit and treats aborts as completion.
   * @type {Promise<DOMException|null>|undefined} - Current write error, null on commit.
   */
  outcome;

  /** Observe transactions on the new connection each time JsStore opens the database.
   * @param {import('jsstore').IDataBase} [schema] - Omit to reopen the current database.
   * @returns {Promise<import('jsstore').InitDbResult>} JsStore initialization result.
   */
  initDb(schema) {
    const opening = super.initDb(schema);
    const { util } = this;
    const createTransaction = util.createTransaction.bind(util);
    util.createTransaction = (tables, mode) => {
      const pending = createTransaction(tables, mode);
      const tx = util.tx;
      if (tx.mode === 'readwrite') {
        this.outcome = new Promise((resolve) => {
          tx.addEventListener('complete', () => resolve(null));
          tx.addEventListener('abort', () =>
            resolve(tx.error ?? new DOMException('Write aborted', 'AbortError')),
          );
        });
      }
      return pending;
    };
    return opening;
  }

  /** Retry quota failures before the worker accepts the next queued request.
   * @param {import('jsstore').WebWorkerRequest} request - Current JsStore operation.
   * @param {() => Promise<unknown>} beforeExecute - Registered middleware callback.
   * @returns {Promise<unknown>} Result after successful execution and write confirmation.
   */
  async executeQuery(request, beforeExecute) {
    if (!['insert', 'update', 'remove', 'clear', 'init_db'].includes(request.name))
      return super.executeQuery(request, beforeExecute);

    const query = request.query;
    for (let attempt = 1; ; attempt++) {
      this.outcome = undefined;
      try {
        // JsStore mutates query values, including generated keys.
        const result = await super.executeQuery(
          { ...request, query: structuredClone(query) },
          beforeExecute,
        );
        const failure = await this.outcome;
        if (failure) throw failure;
        return result;
      } catch (error) {
        const cause =
          error instanceof Event && error.target instanceof IDBRequest ? error.target.error : error;
        const aborted = await this.outcome;
        const quota = [cause, aborted].find(
          (reason) =>
            reason &&
            typeof reason === 'object' &&
            (('name' in reason && reason.name === 'QuotaExceededError') ||
              ('type' in reason && reason.type === 'QuotaExceededError')),
        );
        if (!quota) throw error;
        if (attempt >= 5) throw quota;
        this.util.emptyTx();
        try {
          await caches.delete('philomena-media');
        } catch {
          // Cache Storage may be unavailable. Keep the database error if retries fail.
        }
      }
    }
  }
}

const manager = new DatabaseManager();
self.onmessage = ({ data }) => manager.run(data);
