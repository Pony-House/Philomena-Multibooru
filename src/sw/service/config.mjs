import { enableOfflineInterface } from './offline.mjs';
import TinyServiceWorkerEngine from 'tiny-essentials/libs/sw/service/TinyServiceWorkerEngine';
import RegisterGlobCachePlugin from 'tiny-essentials/libs/sw/service/plugins/GlobCachePlugin';
import ViteFileDetectorPlugin from 'tiny-essentials/libs/sw/service/plugins/ViteFileDetector';
import GlobBypassPlugin from 'tiny-essentials/libs/sw/service/plugins/GlobBypassPlugin';

export const sw =
  /** Worker context. @type {ServiceWorkerGlobalScope & typeof globalThis} - Global scope exposing service worker APIs. */ (
    self
  );

/**
 * Worker options.
 * @type {Partial<import('tiny-essentials/libs/sw/service/TinyServiceWorkerEngine').PartialServiceWorkerSettings>} - Fetch routing overrides for the engine.
 */
const MY_CONFIG = { fetch: { router: { enabled: true } } };
/**
 * A TinyServiceWorker instance.
 */
export const tinySw = new TinyServiceWorkerEngine(MY_CONFIG, {
  debugMode: import.meta.env.DEV,
  useLogColors: true,
});

/**
 * A logger for the service worker context.
 */
export const logger = tinySw.toConsole();

// Leave external requests to the browser so fetch failures reach the caller directly.
// Production handles versioned manifests through the offline interface cache.
tinySw.on('fetchRequested', ({ url, result }) => {
  if (
    url.origin !== sw.location.origin ||
    (import.meta.env.DEV && /^\/manifest(?:\.[\w-]+)?\.json$/.test(url.pathname))
  ) {
    result.canStart = false;
  }
});

// Worker files
const workerFiles = ['**/sw.js', '**/worker.js', '**/sw.js?*', '**/worker.js?*'];

const interfaceCache = import.meta.env.PROD ? enableOfflineInterface(sw, tinySw) : undefined;

// Install plugins
tinySw.installPlugin(ViteFileDetectorPlugin);
tinySw.installPlugin(RegisterGlobCachePlugin, {
  patterns: ['**/*.{js,css,html,ico,jpg,png,svg}'],
  exclude: [...workerFiles, '**/node_modules/**'],
  cacheName: 'static-assets-v1',
});

tinySw.installPlugin(GlobBypassPlugin, {
  patterns: [...workerFiles, '/llms.txt', '/project.md', '/robots.txt'],
});

[
  // Static routes matching
  '/',
  '/notifications',
  '/settings',
  '/search',
  // Dynamic route pattern: /<any.hostname.com>/images/<id> or /<any.hostname.com>/profiles/<id>
  // This regex matches a domain-like string in the first segment
  '/:host/images/:id',
  '/:host/profiles/:id',
].forEach((path) =>
  tinySw.addFetchUrlListener(path, async (f, r) => {
    if (
      interfaceCache &&
      f.isSameOrigin &&
      f.request.mode === 'navigate' &&
      f.request.method === 'GET'
    ) {
      try {
        r.customResponse = await fetch('/index.html', { cache: 'no-cache', credentials: 'omit' });
      } catch {
        r.customResponse = await caches.match('/index.html', { cacheName: interfaceCache });
      }
      if (r.customResponse) {
        r.continueCheck = false;
        r.needValidation = false;
      }
    }
    r.code = 200;
  }),
);
