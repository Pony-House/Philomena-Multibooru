# Working on Philomena Multi-Booru

Start with [the product guide](public/project.md) for behavior, data boundaries and routes.
Read [README.md](README.md) for setup and [changelog/](changelog/) for release history.
Check the working tree before editing and preserve unrelated changes.

## Keep the changelog current

- Update the changelog as part of every task that adds a feature, changes behavior, fixes a bug or improves development tooling or workflows. Do this without waiting for a separate request.
- Use the version in `package.json` to select `changelog/<major>/<minor>/<patch>.md` (for example, `1.1.0` maps to `changelog/1/1/0.md`). Create the file if missing and preserve earlier releases.
- Write concise, professional English under the appropriate heading (`Added`, `Changed`, `Fixed` or `Development`). Update an existing bullet when it covers the same change.
- Before finishing, compare the entries with the final changes. Include only completed work and remove any claims introduced by the task that no longer apply.

## Find the implementation

- Start at `src/main.jsx` and `src/App.jsx`. App owns TinyRouter, view state and search orchestration. Follow the route handler and the corresponding navigation call together.
- For search, trace `src/components/search/` → `src/App.jsx` → `src/services/api/Images.js` → `src/services/api/Philomena.js`. Check `src/queries/` for tag handling and `LocalFaves.js` for the local search path. Keep host identity with image IDs. Check pagination and cached results across query changes.
- For accounts and preferences, follow `src/components/settings/` into `src/services/api/System.js`. Inspect `src/db/connection.js` before changing persistent records. Preserve existing browser data across upgrades. Use synthetic credentials and redact request URLs and exports.
- For rendering, see `src/components/image/`, `user/` and `home/` under components. Trace styles from `src/index.scss` into `src/scss/` and theme changes through `src/services/theme.js`. Match nearby JSX, ES modules and JSDoc.
- For deployment, see `vite.config.js`, `src/sw/browser/sw.mjs` and `src/sw/service/`. When routes change, check the service worker route list, direct navigation and the generated GitHub Pages 404 fallback.

## Run and verify

1. Install with `yarn` using the committed lockfile. Run `yarn dev` (default port 5174).
2. Exercise the changed flow in a disposable browser profile. For search changes, check empty results, switching pages and browser Back. For settings, reload to verify persistence.
3. Run `yarn typecheck` to check the app and service worker in strict mode, then run `yarn build`. There is no dedicated test script. Use `yarn preview` to check production behavior, including a direct reload of any changed route. The Pages workflow publishes `dist/`.
4. Edit sources, never generated bundles. Keep `public/llms.txt`, `public/project.md` and metadata in `index.html` aligned with public behavior. Verify both documents under the preview root return readable text without executing JavaScript. Keep private notes and configuration outside `public/`.
5. Before marking each task list complete, run `./node_modules/.bin/prettier --check <paths>` on all supported, non-ignored files created or edited for that list, including the changelog. Use explicit file paths. Avoid `yarn prettier` for verification because it rewrites files across the project. Fix formatting issues introduced by your changes, preserve unrelated edits and rerun the check. Report any remaining failures or blockers.
