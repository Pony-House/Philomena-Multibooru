# Application entry points

- [main.jsx](main.jsx) mounts React, configures Bootstrap dialogs and loads [index.scss](index.scss). Follow [App.jsx](App.jsx) for TinyRouter, active accounts, search state and viewer navigation.
- [i18n.js](i18n.js) registers TinyI18 catalogs and exposes `useLanguage()` for subscriptions. App subscribes for the component tree. Use `t()` for labels and named placeholders, keeping query values and board content unchanged. Match keys and placeholders in [English](locales/en.js) and [Brazilian Portuguese](locales/pt-BR.js). Register new catalogs in `resources`. Check browser matching, manual selection and reload in App & Storage.
- For a route change, update the handler and the navigation calls together. Check URL parameters, direct entry, Back and the [worker routes](sw/service/config.mjs). Keep the board hostname in image and profile links.
- Trace searches from [SearchBar.jsx](components/search/SearchBar.jsx) and [SearchControls.jsx](components/search/SearchControls.jsx) through App to [Images.js](services/api/Images.js) or [LocalFaves.js](services/api/LocalFaves.js). Check that changing the query or active boards resets stale results and pagination.
- [tools/utils.js](tools/utils.js) handles image and profile links, embed metadata and queued tasks. [Console.mjs](Console.mjs) provides logging. Keep credentials out of diagnostics.
- Match nearby ES modules, JSX and JSDoc. Use [env.d.ts](env.d.ts) for browser globals. Run `yarn typecheck` from the repository root to check both TypeScript configurations.
