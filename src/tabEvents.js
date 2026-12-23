import TinyIframeEvents from 'tiny-essentials/libs/html/events/TinyIframeEvents';

// Only a same-origin document can read its embedding element. Each mounted tab
// gets a distinct handshake name that survives a reload of the child document.
const frame = window.frameElement;
const handshake = frame?.getAttribute('data-handshake');
export const shell =
  handshake && frame?.getAttribute('name')?.startsWith('philomena-')
    ? new TinyIframeEvents({ targetOrigin: location.origin, handshakeEventName: handshake })
    : null;

/** Connect the shell to one tab before its application loads.
 * @param {HTMLIFrameElement} element - Mounted same-origin app frame.
 * @returns {TinyIframeEvents} Channel owned by this frame until unmount.
 */
export function connectTab(element) {
  const handshakeEventName = (element.dataset.handshake ??=
    'philomena-' + crypto.getRandomValues(new Uint32Array(4)).join('-'));
  return new TinyIframeEvents({
    targetIframe: element,
    targetOrigin: location.origin,
    handshakeEventName,
  });
}
