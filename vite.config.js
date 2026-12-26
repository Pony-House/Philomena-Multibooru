import { createHash } from 'node:crypto';
import {
  defaultLanguage,
  languageOptions,
  languages,
  manifestPath,
  direction,
} from './src/languages.js';
import english from './src/locales/en.js';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import react from '@vitejs/plugin-react';
import TinyVitePwaPlugin from 'tiny-essentials/webTemplates/vite/7.3/plugins/TinyVitePwaPlugin';
import { CopyIndexToGithub404 } from 'tiny-essentials/webTemplates/vite/7.3/plugins/githubUtils';

const manifest = {
  id: 'philomena_multibooru',
  name: 'Philomena Multi-Booru',
  short_name: 'Multi-Booru',
  lang: defaultLanguage,
  dir: direction(defaultLanguage),
  description: english.siteDescription,
  start_url: '/',
  display: 'standalone',
  background_color: '#f8fafc',
  theme_color: '#4f46e5',
  orientation: 'any',
  categories: ['entertainment', 'photo', 'utilities', 'philomena'],
  icons: [
    { src: '/icon/16.png', type: 'image/png', sizes: '16x16', purpose: 'any maskable' },
    { src: '/icon/48.png', type: 'image/png', sizes: '48x48', purpose: 'any maskable' },
    { src: '/icon/72.png', type: 'image/png', sizes: '72x72', purpose: 'any maskable' },
    { src: '/icon/96.png', type: 'image/png', sizes: '96x96', purpose: 'any maskable' },
    { src: '/icon/144.png', type: 'image/png', sizes: '144x144', purpose: 'any maskable' },
    { src: '/icon/168.png', type: 'image/png', sizes: '168x168', purpose: 'any maskable' },
    { src: '/icon/192.png', type: 'image/png', sizes: '192x192', purpose: 'any maskable' },
    { src: '/icon/512.png', type: 'image/png', sizes: '512x512', purpose: 'any maskable' },
  ],
};

// Read catalog descriptions at build time without adding translations to the browser entry.
/** Serve serialized translations at the same URLs during development and production.
 * @type {Map<string, string>} Localized manifest JSON by absolute path, excluding the plugin default.
 */
const manifests = new Map();
for (const code of languages) {
  if (code === defaultLanguage) continue;
  const catalog = (await languageOptions[code].load()).default;
  manifests.set(
    manifestPath(code),
    JSON.stringify({
      ...manifest,
      lang: code,
      dir: direction(code),
      description: catalog.siteDescription ?? manifest.description,
    }),
  );
}

export default defineConfig({
  // tiny-essentials 1.30.15 ships the format but omits its package export.
  resolve: {
    alias: {
      'tiny-essentials/libs/html/loader/formats/TinyImageLoader': fileURLToPath(
        new URL(
          './formats/TinyImageLoader.mjs',
          import.meta.resolve('tiny-essentials/libs/html/loader/TinyMediaLoader'),
        ),
      ),
    },
  },
  server: {
    port: 5174,
  },
  base: '/',
  build: {
    assetsDir: 'assets',
    rollupOptions: { input: ['index.html', 'popup.html'] },
  },
  plugins: [
    react(),
    {
      name: 'localized-app-assets',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const body = manifests.get(req.url?.split('?')[0] ?? '');
          if (!body) return next();
          res.setHeader('Content-Type', 'application/manifest+json');
          res.end(body);
        });
      },
      generateBundle(_, bundle) {
        for (const [path, source] of manifests) {
          this.emitFile({ type: 'asset', fileName: path.slice(1), source });
        }
        const shell = [
          '/index.html',
          '/popup.html',
          ...manifest.icons.map((icon) => icon.src),
          '/icon/512-alert.png',
        ];
        const catalogs = Object.fromEntries(
          languages.map((code) => {
            const name = code === defaultLanguage ? 'en' : code;
            const chunk = Object.values(bundle).find(
              (item) =>
                item.type === 'chunk' && item.facadeModuleId?.endsWith('/locales/' + name + '.js'),
            );
            if (!chunk) throw new Error('Missing catalog for ' + code);
            return [code, '/' + chunk.fileName];
          }),
        );
        for (const item of Object.values(bundle)) {
          if (
            (item.type === 'chunk' && item.moduleIds.some((id) => id.endsWith('/src/main.jsx'))) ||
            /^(assets\/jsstore\.worker-.*\.js|assets\/.*\.(css|woff2))$/.test(item.fileName)
          )
            shell.push('/' + item.fileName);
        }
        const paths = Object.fromEntries(languages.map((code) => [code, manifestPath(code)]));
        const version = createHash('sha256')
          .update(JSON.stringify([shell, catalogs, paths, manifest, ...manifests.values()]))
          .digest('hex')
          .slice(0, 16);
        this.emitFile({
          type: 'asset',
          fileName: 'offline-assets.js',
          source: 'self.appAssets = ' + JSON.stringify({ shell, catalogs, paths, version }) + ';',
        });
      },
    },
    CopyIndexToGithub404(),
    nodePolyfills({ include: ['events'] }),
    TinyVitePwaPlugin({
      injectManifestToGlobal: false,
      injectRegister: false,
      manifest: manifest,
      manifestPath: '/manifest.json',
      srcDir: 'src/sw/service',
      filename: 'sw.js',
    }),
  ],
});
