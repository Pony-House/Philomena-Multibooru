import { useEffect, useState } from 'react';
import { subscribeMemoryBytes } from './services/imageMemory.js';

// Only top-level app documents participate. PWA frames report to their own shell.
const channel =
  window === window.top && typeof BroadcastChannel === 'function'
    ? new BroadcastChannel('philomena:window-memory')
    : null;
const id = channel ? crypto.getRandomValues(new Uint32Array(4)).join('-') : '';
let frameBytes = 0;
let documentBytes = 0;
let visible = true;

function publish() {
  if (visible) channel?.postMessage({ id, bytes: documentBytes + frameBytes });
}

if (channel && location.pathname !== '/popup.html') {
  subscribeMemoryBytes((bytes) => {
    documentBytes = bytes;
    publish();
  });
  channel.addEventListener('message', (event) => {
    if (event.data === 'snapshot') publish();
  });
  window.addEventListener('pagehide', () => {
    visible = false;
    channel.postMessage({ id, bytes: null });
  });
  window.addEventListener('pageshow', () => {
    visible = true;
    publish();
  });
}

/** Report this shell's combined image cache and collect other app windows while the manager is open.
 * @param {number} bytes - Sum of mounted frame caches in this window, in bytes.
 * @param {boolean} open - Whether to request and track other top-level documents.
 * @returns {{local:number,other:number,count:number}} Local and remote bytes and number of remote windows.
 */
export function useWindowMemory(bytes, open) {
  useEffect(
    () => () => {
      frameBytes = 0;
      publish();
    },
    [],
  );
  const [own, setOwn] = useState(0);
  const [peers, setPeers] = useState({ other: 0, count: 0 });
  useEffect(() => subscribeMemoryBytes(setOwn), []);
  useEffect(() => {
    frameBytes = bytes;
    publish();
  }, [bytes]);
  useEffect(() => {
    if (!channel || !open) return;
    const reports = new Map();
    /** Replace a window's last measurement or remove a closed document.
     * @param {MessageEvent} event - Same-origin window ID and cache bytes, or a snapshot request.
     */
    const receive = (event) => {
      const data = event.data;
      if (typeof data?.id !== 'string' || data.id === id) return;
      if (data.bytes === null) reports.delete(data.id);
      else if (Number.isSafeInteger(data.bytes) && data.bytes >= 0)
        reports.set(data.id, data.bytes);
      else return;
      setPeers({
        other: Array.from(reports.values()).reduce((sum, value) => sum + value, 0),
        count: reports.size,
      });
    };
    const refresh = () => {
      reports.clear();
      setPeers({ other: 0, count: 0 });
      channel.postMessage('snapshot');
    };
    channel.addEventListener('message', receive);
    window.addEventListener('pageshow', refresh);
    refresh();
    return () => {
      channel.removeEventListener('message', receive);
      window.removeEventListener('pageshow', refresh);
    };
  }, [open]);
  return { local: own + bytes, ...peers };
}

/** Expose loaded tab titles and image cache sizes only on a task popup's request.
 * @param {{title:string,bytes:number}[]} panes - Live frames of this standalone window.
 */
export function useTaskReports(panes) {
  useEffect(() => {
    if (!channel) return;
    /** Answer a survey without sharing routes or session identifiers.
     * @param {MessageEvent} event - Same-origin survey request.
     */
    const report = (event) => {
      if (event.data === 'task-details' && visible)
        channel.postMessage({
          id,
          bytes: documentBytes + frameBytes,
          tabs: panes.map(({ title, bytes }) => ({ title, bytes })),
        });
    };
    channel.addEventListener('message', report);
    return () => channel.removeEventListener('message', report);
  }, [panes]);
}

/** Survey open app documents without counting the popup itself.
 * @param {boolean} enabled - Survey only from the task view.
 * @returns {{id:string,bytes:number,tabs:{title:string,bytes:number}[]}[]} Latest window measurements with loaded PWA tabs.
 */
export function useTaskWindows(enabled) {
  const [windows, setWindows] = useState(
    /** Current reports. @type {{id:string,bytes:number,tabs:{title:string,bytes:number}[]}[]} - Empty until the first response. */ ([]),
  );
  useEffect(() => {
    if (!enabled || !channel) return;
    const reports = new Map();
    /** Merge totals with the most recent tab breakdown and discard closed windows.
     * @param {MessageEvent} event - Window cache report.
     */
    const receive = (event) => {
      const data = event.data;
      if (typeof data?.id !== 'string') return;
      if (data.bytes === null) reports.delete(data.id);
      else if (Number.isSafeInteger(data.bytes) && data.bytes >= 0)
        reports.set(data.id, {
          ...data,
          tabs: data.tabs ?? reports.get(data.id)?.tabs ?? [],
          seen: Date.now(),
        });
      else return;
      setWindows([...reports.values()]);
    };
    const refresh = () => {
      for (const [key, row] of reports) if (Date.now() - row.seen > 15000) reports.delete(key);
      setWindows([...reports.values()]);
      channel.postMessage('snapshot');
      channel.postMessage('task-details');
    };
    channel.addEventListener('message', receive);
    window.addEventListener('focus', refresh);
    const timer = setInterval(refresh, 3000);
    refresh();
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      channel.removeEventListener('message', receive);
    };
  }, [enabled]);
  return windows;
}
