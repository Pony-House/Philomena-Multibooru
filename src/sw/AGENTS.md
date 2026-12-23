# Service worker

- [browser/sw.mjs](browser/sw.mjs) configures the browser manager. [ReactRouter.jsx](../components/utils/ReactRouter.jsx) registers it. [service/sw.js](service/sw.js) loads configuration and listeners before initialization.
- Keep static and dynamic routes in [service/config.mjs](service/config.mjs) aligned with [App.jsx](../App.jsx). Check direct navigation, a reload with an active worker and the generated Pages fallback. Avoid caching requests containing credentials.
- Trace scanner coordination through [scannerLock.js](../components/home/scannerLock.js), its service worker fallback [scanner.mjs](service/scanner.mjs) and favicon messages through [favicon.mjs](service/favicon.mjs). When changing message shapes, update senders and listeners and verify behavior in two tabs.
- Worker code uses [its own TypeScript configuration](service/tsconfig.json) with WebWorker libraries. Run `yarn typecheck` and inspect the production worker built by [Vite](../../vite.config.js). Keep browser DOM operations on the page side.
