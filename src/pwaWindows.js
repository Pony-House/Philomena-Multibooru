const name = 'philomena:standalone-window';

/** Register a top-level installed window before mounting any of its tabs.
 * @param {(first:boolean)=>void} start - Receives whether this launch may restore shared tabs.
 * @returns {()=>void} Release the window registration on unmount.
 */
export function registerPwaWindow(start) {
  const controller = new AbortController();
  const { signal } = controller;
  const stopped = new Promise((resolve) =>
    signal.addEventListener('abort', resolve, { once: true }),
  );

  // Only installed shells join this channel. Concurrent launches use the lower ID.
  function probe() {
    if (signal.aborted) return;
    if (typeof BroadcastChannel !== 'function') return start(true);
    const channel = new BroadcastChannel(name);
    const id = crypto.getRandomValues(new Uint32Array(4)).join('-');
    let ready = false;
    let first = true;
    channel.onmessage = ({ data }) => {
      if (data === 'present') first = false;
      else if (ready || id < data) channel.postMessage('present');
      else first = false;
    };
    channel.postMessage(id);
    const timer = setTimeout(() => {
      ready = true;
      start(first);
    }, 200);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        channel.close();
      },
      { once: true },
    );
  }
  // React Strict Mode can dispose and restart the effect in one turn. A lock
  // request with ifAvailable cannot be aborted once submitted, so wait until
  // that cleanup has run before registering this document.
  queueMicrotask(() => {
    if (signal.aborted) return;
    if (navigator.locks) {
      // A waiting window inherits the lock when the previous holder closes. Its
      // tabs are already mounted, so acquiring it must never trigger a restore.
      navigator.locks
        .request(name, { ifAvailable: true }, async (lock) => {
          if (signal.aborted) return;
          if (lock) {
            start(true);
            await stopped;
          } else {
            start(false);
            await navigator.locks.request(name, { signal }, () => stopped);
          }
        })
        .catch(probe);
    } else probe();
  });
  return () => controller.abort();
}
