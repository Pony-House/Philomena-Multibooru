import { BootstrapDialogs } from 'tiny-essentials/webTemplates/bootstrap/5.3/html/BootstrapDialogs';
import { t } from './i18n.js';

// BootstrapDialogs creates the close button internally without a label option.
document.addEventListener('show.bs.modal', (event) => {
  if (event.target instanceof HTMLElement) {
    event.target.querySelector('.modal-header .btn-close')?.setAttribute('aria-label', t('close'));
  }
});

/**
 * Show a translated alert with the current language's title and button.
 * @param {string} message - Localized message to display.
 * @returns {Promise<void>} Resolves after dismissal.
 */
export function alert(message) {
  return BootstrapDialogs.alert(message, { title: t('dialogAlert'), confirmText: t('dialogOk') });
}

/**
 * Request confirmation without replacing the native window.confirm function.
 * @param {string} message - Localized question.
 * @returns {Promise<boolean>} True only when the user confirms.
 */
export function confirm(message) {
  return BootstrapDialogs.confirm(message, {
    title: t('dialogConfirm'),
    confirmText: t('dialogYes'),
    cancelText: t('dialogNo'),
  });
}
