import TinyServiceWorker from 'tiny-essentials/libs/sw/browser/TinyServiceWorker';

// Single instance to manage Service Worker
/**
 * The service worker manager instance.
 */
export const swManager = new TinyServiceWorker({
  id: 'web-manager',
  swUrl: '/sw.js',
  version: '1.1.3',
  debugMode: import.meta.env.DEV,
  useLogColors: true,
});

/**
 * The console instance for the service worker context.
 */
const console = swManager.toConsole();

swManager.pushEvents.on('push', ({ data, notificationShown, showNotification }) => {
  console.log(`push event received (notificationShown=${notificationShown})`, data);
  if (!notificationShown) {
    console.log('page is responsible for the notification');
    showNotification();
  }
});

if (import.meta.env.DEV) window.swManager = swManager;
