import { useEffect } from 'react';
import TinyDomReadyManager from 'tiny-essentials/libs/html/TinyDomReadyManager';
import { waitForTrue } from 'tiny-essentials/basics/promiseUtils';
import { logger } from '../../Console.mjs';
import { getDbConnStatus } from '../../db/connection.js';
import { importantTasks } from '../../tools/utils.js';
import { swManager } from '../../sw/browser/sw.mjs';

/**
 * The readyPage utility for React Router.
 */
const readyPage = new TinyDomReadyManager();
readyPage.onReady(
  async () => {
    try {
      await waitForTrue(() => getDbConnStatus() >= 2);
      await importantTasks.enqueue(() =>
        swManager.register({ type: import.meta.env.DEV ? 'module' : 'classic' }),
      );
    } catch (err) {
      logger.error('Initialization failed', err);
    }
  },
  { once: true },
);
readyPage.init();

/**
 * Hook to synchronize and validate routes with the Service Worker
 */
const ServiceWorkerSync = () => {
  // Global listener for Favicon Sync across tabs
  useEffect(() => {
    /**
     * Handle incoming broadcasts from the Service Worker.
     * @param {{data: {icon: string}}} event - Worker message with the requested icon state.
     */
    const onIconUpdate = ({ data }) => {
      // Change the URL depending on the requested state.
      // Note: You need a notification version of your icon here!
      /**
       * Icon asset.
       * @type {string} - Path for the normal or alert favicon.
       */
      const targetIcon = data.icon === 'alert' ? '/icon/512-alert.png' : '/icon/512.png';

      /**
       * Document icon.
       * @type {HTMLLinkElement | null} - Existing favicon link or null before creation.
       */
      let link = document.querySelector("link[rel~='icon']");

      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = targetIcon;
    };

    /**
     * Notify the Service Worker to reset the favicon when the user looks at the app.
     * @returns {void} - Updates the notification indicator in place.
     */
    const handleVisibilityAndFocus = () => {
      if (!document.hidden) swManager.emitMessage('FAVICON_UPDATE', { icon: 'default' });
    };

    swManager.on('FAVICON_UPDATE', onIconUpdate);
    // Listen to focus and visibility changes to clear the notification icon
    window.addEventListener('focus', handleVisibilityAndFocus);
    document.addEventListener('visibilitychange', handleVisibilityAndFocus);

    // Run once on mount in case the app is already visible
    handleVisibilityAndFocus();

    return () => {
      swManager.off('FAVICON_UPDATE', onIconUpdate);
      window.removeEventListener('focus', handleVisibilityAndFocus);
      document.removeEventListener('visibilitychange', handleVisibilityAndFocus);
    };
  }, []);
  return <></>;
};

export default ServiceWorkerSync;
