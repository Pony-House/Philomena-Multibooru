import TinyServiceWorkerEngine from 'tiny-essentials/libs/sw/service/TinyServiceWorkerEngine';
import { sw, tinySw } from './config.mjs';
/** Identify installed top-level windows without retaining stale worker registrations.
 * @param {WindowClient} client - Top-level app window.
 * @returns {Promise<boolean>} Whether the installed shell answered in time.
 */
async function installed(client) {
  try {
    const response = await tinySw.emitApi(client, 'probe', {}, 400);
    return response?.installed === true;
  } catch {
    return false;
  }
}
async function activate() {
  const windows = (await sw.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(
    (client) => client.frameType === 'top-level',
  );
  const modes = await Promise.all(windows.map(installed));
  for (const [index, client] of windows.entries()) {
    if (!modes[index]) continue;
    try {
      await client.focus();
      TinyServiceWorkerEngine.replyTo(client, 'open-home');
      return;
    } catch {}
  }
  try {
    const opened = await sw.clients.openWindow('/');
    if (opened) {
      await opened.focus();
      return;
    }
  } catch {}
  const home = windows.find((client) => new URL(client.url).pathname === '/');
  for (const client of new Set([home, ...windows])) {
    if (!client) continue;
    try {
      await client.focus();
      return;
    } catch {}
  }
}
// The engine closes notifications without a data.url after emitting the event.
tinySw.on('notificationclick', ({ event, data }) => {
  if (data.philomenaScan) event.waitUntil(activate());
});
