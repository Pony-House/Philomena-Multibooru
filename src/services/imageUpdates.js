import { swManager } from '../sw/browser/sw.mjs';
import { useSyncExternalStore } from 'react';
/** Latest interaction per board image, retained for cached gallery results.
 * @type {Map<string,import('./api/Images.js').InteractionValue>} - Votes and favorites by board and ID.
 */
const votes = new Map();
const events = new EventTarget();
/** Changes contain no account data.
 * @typedef {{booruUrl:string,imageId:number,value?:import('./api/Images.js').InteractionValue,local?:boolean}} Update - Board image and optional server interaction or local favorite.
 */
/** Deliver changes to mounted cards and viewers.
 * @param {Update[]} updates - Changes from one request.
 */
function receive(updates) {
  for (const update of updates) {
    const key = update.booruUrl + '_' + update.imageId;
    if (update.value !== undefined) {
      votes.delete(key);
      votes.set(key, update.value);
      if (votes.size > 10000) votes.delete(votes.keys().next().value ?? '');
    }
    events.dispatchEvent(new CustomEvent(key, { detail: update.local }));
  }
}
swManager.on('image-update', ({ data }) => {
  if (Array.isArray(data?.updates)) receive(data.updates);
});
/** Send one batch per API response or local action.
 * @param {Update[]} updates - Changes keyed by source and image ID.
 */
export function publish(updates) {
  if (!updates.length) return;
  receive(updates);
  if (swManager.isSwAvailable) swManager.emitMessage('image-update', { updates });
}
/** Keep open views synchronized across worker clients.
 * @param {import('./api/Images.js').ImageResult|null} image - Displayed result, absent while closed.
 * @param {(value:boolean)=>void} setLocal - Update the local star.
 */
export function useVote(image, setLocal) {
  const key = image?.booruUrl + '_' + image?.id;
  return useSyncExternalStore(
    (notify) => {
      /** Apply the local star independently of server votes.
       * @param {Event} event - Optional boolean favorite status.
       */
      const sync = (event) => {
        if (event instanceof CustomEvent && typeof event.detail === 'boolean')
          setLocal(event.detail);
        notify();
      };
      events.addEventListener(key, sync);
      return () => events.removeEventListener(key, sync);
    },
    () => (votes.has(key) ? votes.get(key) : image?.interaction),
  );
}
