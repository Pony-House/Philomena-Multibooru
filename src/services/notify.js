import TinyToastNotify from 'tiny-essentials/libs/html/notification/TinyToastNotify';
import 'tiny-essentials/css/TinyNotify.min.css';
import { t } from '../i18n.js';

/** Shared toast notifier, created on first use. @type {TinyToastNotify | null} - Instance appended to the document body. */
let toast = null;

/**
 * Returns the shared toast notifier, creating it on first use.
 * @returns {TinyToastNotify} - Notifier attached to the document body.
 */
function notifier() {
  toast ??= new TinyToastNotify('bottom', 'right');
  return toast;
}

/**
 * Extracts the remote host of a cross-origin media URL.
 * @param {string} src - Media URL.
 * @returns {string} Remote host, or an empty string for same-origin or invalid URLs.
 */
export function crossOriginHost(src) {
  try {
    const url = new URL(src, location.href);
    return url.origin === location.origin ? '' : url.host;
  } catch {
    return '';
  }
}

/**
 * Tells the user that the browser blocked a cross-origin media request.
 * @param {string} host - Domain that did not allow cross-origin access.
 * @param {boolean} disabledMemory - Whether image memory was turned off by the failure.
 */
export function notifyCorsError(host, disabledMemory) {
  const message = [t('corsBlocked', { host }), disabledMemory ? t('imageMemoryDisabled') : '']
    .filter(Boolean)
    .join(' ');
  notifier().show({ title: t('corsErrorTitle'), message });
}

/** Explain why the toolbar could not start or complete notification checks.
 * @param {string} message - Localized scanner feedback.
 */
export function notifyScanError(message) {
  notifier().show({ title: t('notifications'), message });
}
