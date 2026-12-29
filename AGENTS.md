# Working on Philomena Multi-Booru

Start with [the product guide](public/project.md) for behavior, data boundaries and routes.
Read [README.md](README.md) for setup and [changelog/](changelog/) for release history.
Check the working tree before editing and preserve unrelated changes.

## UI stack

The React app uses **Bootstrap 5** for layout, controls and interactive components, and **Font Awesome Free** for icons. [main.jsx](src/main.jsx) loads both packages and the Bootstrap JavaScript bundle. Reuse these imports and check [package.json](package.json) for versions. Start with Bootstrap’s grid, responsive utilities, forms and modal structure. Use the existing theme variables for custom colors. Pair icon-only controls with localized accessible names. See the [component guide](src/components/AGENTS.md) and [style guide](src/scss/AGENTS.md).

## Write useful JSDoc

- Start each JSDoc block with a short English description of its purpose, including inline type annotations. Explain behavior, side effects or constraints that matter to the reader.
- Describe every tag that accepts prose, including `@type`, `@typedef`, `@template`, `@param`, `@property`, `@returns` and `@throws`. Cover nested fields, units, defaults and missing values where relevant. Keep marker tags such as `@private` standalone.
- Check descriptions against the implementation when editing code. Preserve type expressions and the placement of inline casts, then run `yarn typecheck`.

## Keep public documentation current

- Review [llms.txt](public/llms.txt) and [project.md](public/project.md) during every task. Update affected content in the same change, without waiting for a separate request. Recheck both against the final diff before finishing.
- Keep `llms.txt` concise. Summarize the purpose, data sources and limitations, then link to the relevant guide sections and project references. Update its anchors whenever headings move or change.
- Keep `project.md` accurate for the current app. Document important changes to setup, supported features, defaults, routes and query parameters, board requirements, storage, privacy, external requests and limitations. Verify claims against the implementation. Use English and credential-free examples.
- Keep the US English [README](README.md) and [translated editions](readme/) in sync. Use `readme/README.<tag>.md` for each other locale in [the language registry](src/languages.js). Check all language menus, relative paths, translated settings labels and setup commands after changes.
- Check related README text, `index.html` metadata and the changelog for consistency. Keep internal instructions in the contributor guides. If an internal change leaves the public description accurate, leave the public files unchanged.
- After documentation changes, build and request `/llms.txt` and `/project.md` from the preview root without JavaScript. Check for HTTP 200, the expected text instead of fallback HTML, and valid local links and section anchors.

## Maintain crawler rules

- Review [robots.txt](public/robots.txt) whenever routes, public files or crawling requirements change. Compare [App routes](src/App.jsx) with [service worker routes](src/sw/service/config.mjs). Update affected rules and public documentation in the same task.
- Keep the home page, public documentation and static assets crawlable. Ask crawlers to skip search, settings, notifications and board-specific image and profile views. Include the hostname segment in dynamic patterns such as `/*/images/`. Never rely on crawler rules for access control.
- After changing rules, test representative allowed and disallowed paths, including query strings and board hostnames. Build and verify that the preview serves `/robots.txt` with HTTP 200, `text/plain` and the contents of `public/robots.txt`.

## Keep the changelog current

- Update the changelog as part of every task that adds a feature, changes behavior, fixes a bug or improves development tooling or workflows. Do this without waiting for a separate request.
- Use the version in `package.json` to select `changelog/<major>/<minor>/<patch>.md` (for example, `1.1.0` maps to `changelog/1/1/0.md`). Create the file if missing and preserve earlier releases.
- Write concise, professional English under the appropriate heading (`Added`, `Changed`, `Fixed` or `Development`). Update an existing bullet when it covers the same change.
- Before finishing, compare the entries with the final changes. Include only completed work and remove any claims introduced by the task that no longer apply.

## Maintain the project map

- Before editing a file, read this guide and each applicable `AGENTS.md` from the repository root down to the file's directory. Local instructions apply to that subtree. More specific guidance takes precedence within its scope.
- As you work, update the relevant guides in the same task whenever a change affects where code lives, how modules interact, data contracts, build commands, workflows or verification steps. Check both sides of a move or a cross-directory change.
- Keep shared rules here and local details in the closest applicable guide. Add a guide when an area needs distinct instructions, link it from this map and remove obsolete guidance. Routine edits that leave the guidance accurate need no documentation churn.
- Before finishing, compare the final diff with the affected guides. Verify paths, links and commands, including references to renamed or deleted files. Keep release history in the changelog.

## Project map

| Area                                           | Where to start                                             |
| ---------------------------------------------- | ---------------------------------------------------------- |
| Testing and regression investigation           | [templates/testing.agent.md](templates/testing.agent.md)   |
| Reusable TinyI18 implementation guide          | [templates/i18n.agent.md](templates/i18n.agent.md)         |
| App startup, navigation and shared utilities   | [src/AGENTS.md](src/AGENTS.md)                             |
| Gallery, viewer, profiles, search and settings | [src/components/AGENTS.md](src/components/AGENTS.md)       |
| Board requests, cached results and preferences | [src/services/AGENTS.md](src/services/AGENTS.md)           |
| IndexedDB schema and upgrades                  | [src/db/AGENTS.md](src/db/AGENTS.md)                       |
| Query construction, tags and recommendations   | [src/queries/AGENTS.md](src/queries/AGENTS.md)             |
| Styles and theme variables                     | [src/scss/AGENTS.md](src/scss/AGENTS.md)                   |
| Service worker, caching and offline routes     | [src/sw/AGENTS.md](src/sw/AGENTS.md)                       |
| Checks and deployment                          | [.github/workflows/AGENTS.md](.github/workflows/AGENTS.md) |

Use [package.json](package.json) for tasks and dependencies, [tsconfig.json](tsconfig.json) for app type checking and [vite.config.js](vite.config.js) for builds. Repository artwork lives in [img/](img/). `yarn dev` and `yarn build` run `yarn icons` to generate `public/icon/` from `img/logo/original/transparent.png`. Keep manifest and generator sizes in [scripts/icon-sizes.mjs](scripts/icon-sizes.mjs). Vite copies [public/](public/) to the site root, so keep internal guides out of that directory.

## Run and verify

Use the [testing agent](templates/testing.agent.md) when planning regression checks, reproducing browser failures or investigating memory retention.

1. Install with `yarn` using the committed lockfile. Run `yarn dev` (default port 5174).
2. Exercise the changed flow in a disposable browser profile. For search changes, check empty results, switching pages and browser Back. For settings, reload to verify persistence.
3. Run `yarn typecheck` to check the app and service worker in strict mode, then run `yarn build`. Run `node --test tests/pagination.test.mjs` for page bounds, URL validation and sorting. With Vite on port 5174, run `node tests/gallery-pagination.cjs` for live changes, cache expiry, viewer return and cross-tab favorites. This optional browser check uses `playwright-core` and Chromium as described in the testing guide. Set `NODE_PATH` to the external node_modules directory and `CHROMIUM_PATH` to the browser executable if needed. There is no dedicated package test script. Use `yarn preview` to check production behavior, including a direct reload of any changed route. The Pages workflow publishes `dist/`.
4. Edit sources, never generated bundles. Follow the public documentation checks above. Keep private notes and configuration outside `public/`.
5. Before marking each task list complete, run `./node_modules/.bin/prettier --check <paths>` on all supported, non-ignored files created or edited for that list, including the changelog. Use explicit file paths. Avoid `yarn prettier` for verification because it rewrites files across the project. Fix formatting issues introduced by your changes, preserve unrelated edits and rerun the check. Report any remaining failures or blockers.
