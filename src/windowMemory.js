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

if (channel) {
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
