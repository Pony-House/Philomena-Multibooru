const prefix = 'philomena-interface-';

/**
 * Cache the built app shell and selected languages separately from board requests.
 * @param {ServiceWorkerGlobalScope} sw - Production worker that loads the generated asset list.
 * @param {typeof import('./config.mjs').tinySw} tinySw - Router that serves cached interface files.
 * @returns {string} Cache name for navigation fallback in this build.
 */
export function enableOfflineInterface(sw, tinySw) {
  sw.importScripts('/offline-assets.js');
  if (!('appAssets' in sw)) throw new Error('Missing offline assets');
  const { shell, catalogs, paths, version } =
    /** Read the static asset list emitted by Vite. @type {ServiceWorkerGlobalScope & {appAssets:{shell:string[], catalogs:Record<string,string>,paths:Record<string,string>,version:string}}} Worker with build-specific paths. */ (
      sw
    ).appAssets;
  const cacheName = prefix + version;
  const resources = new Set([...shell, ...Object.values(catalogs)]);
  const manifests = new Map(Object.entries(paths));

  /**
   * Save a selected catalog and install metadata that may have loaded before worker activation.
   * @param {string} code - Language requested by a page on this origin.
   * @returns {Promise<void>} Resolves once missing files have been cached.
   */
  async function rememberLanguage(code) {
    const path = manifests.get(code);
    if (!path) return;
    const cache = await caches.open(cacheName);
    for (const file of [catalogs[code], path]) {
      if (!(await cache.match(file)))
        await cache.add(
          new Request(file, {
            credentials: 'omit',
            cache: file === path ? 'no-cache' : 'force-cache',
          }),
        );
    }
  }

  // Keep waitUntil here so a failed precache rejects installation even when the engine logs listener errors.
  tinySw.addInstallListener('interface-assets', ({ event }) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(cacheName);
        await cache.addAll(
          shell.map(
            (file) =>
              new Request(file, {
                credentials: 'omit',
                cache: file === '/index.html' ? 'reload' : 'force-cache',
              }),
          ),
        );
        await rememberLanguage('en-US');
        // Carry previously selected languages forward when Vite changes their chunk hashes.
        for (const [code, path] of manifests) {
          if (code !== 'en-US' && (await caches.match(path))) await rememberLanguage(code);
        }
      })(),
    );
  });

  tinySw.addActivateListener('interface-assets', ({ event }) => {
    event.waitUntil(
      caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((name) => name.startsWith(prefix) && name !== cacheName)
              .map((name) => caches.delete(name)),
          ),
        ),
    );
  });

  tinySw.addMessageListener('CACHE_LANGUAGE', ({ event, data }) => {
    // Older pages sent the language at the top level.
    return rememberLanguage(data?.language ?? event.data.language);
  });

  const manifestPaths = new Set(manifests.values());
  tinySw.addFetchGlobalListener(
    'interface-assets',
    async ({ url, request, isSameOrigin }, result) => {
      if (!isSameOrigin || request.method !== 'GET' || request.headers.has('authorization')) return;
      const path = url.pathname;
      const manifest = manifestPaths.has(path);
      if (!manifest && (!resources.has(path) || url.search)) return;
      if (manifest && url.search && !/^\?v=\d+$/.test(url.search)) return;
      // Keep failed offline requests out of the generic asset cache and router.
      result.continueCheck = false;
      result.needValidation = false;
      const cache = await caches.open(cacheName);
      const hit = await cache.match(path);
      if (hit) {
        result.customResponse = hit;
        return;
      }
      const response = await fetch(path, { credentials: 'omit' }).catch(() => Response.error());
      result.customResponse = response;
      if (response.ok) await cache.put(path, response.clone());
    },
  );
  return cacheName;
}
