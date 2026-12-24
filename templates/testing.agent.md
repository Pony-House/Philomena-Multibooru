# Agent for testing Philomena Multi-Booru

Use this brief when implementing a feature, investigating a regression or verifying a change. Start with the [repository instructions](../AGENTS.md) and the guides for the areas you touch. The examples below come from testing this application with Vite and disposable Chromium profiles. Choose the scenarios that exercise the change.

> Reproduce the reported behavior, identify where the actual result diverges from the expected result, implement the fix and rerun the same check. Exercise adjacent flows and report what you observed, including any limits of the test environment.

## 1. Establish the baseline

1. Run `git status --short` and inspect both staged and unstaged changes. Preserve work already in progress. Read the [product guide](../public/project.md), [setup instructions](../README.md), [public index](../public/llms.txt) and current [changelog](../changelog/).
2. Write down the starting state, user action and observable result. Include the URL without credentials, browser or standalone mode, active pane, viewport, relevant settings and whether the cache is warm. For a new feature, define the expected result before editing.
3. Follow the action from the control to its owner. For example, a PWA Back click involves the shell, the selected iframe, TinyIframeEvents and the router. Check the top-level URL, frame URL and rendered page separately.
4. Reproduce the smallest failing sequence. Keep that sequence intact for the first retest. If you cannot reproduce the report, record the conditions you tried and distinguish a suspected cause from an observed failure.

## 2. Run in isolation

Use the committed lockfile and run `yarn` if dependencies are missing. Check the [package scripts](../package.json) before choosing commands. This project has no dedicated test script. Start development and preview in separate terminals, using free ports and the origins printed by Vite.

```sh
yarn dev --host 127.0.0.1 --port 5174 --strictPort
```

After editing, run the strict checks for the app and worker, build, then serve that build.

```sh
yarn typecheck
yarn build
yarn preview --host 127.0.0.1 --port 4187 --strictPort
```

- Use a fresh browser context for each independent scenario. Keep the same context for pages that must share localStorage, IndexedDB, OPFS, locks or messages. Close and reopen a page in that context to test session recovery. Reload separately to test sessionStorage.
- Use synthetic accounts, an empty API key and intercepted board responses. For multi-board tests, give two boards the same image ID. Use local fixtures for media and compare the expected file bytes. Keep profile data, scripts, screenshots and logs outside the repository. Redact keys, authorization headers and private URLs.
- Install request interception before navigation. Capture page errors, failed requests and unexpected popups. For deterministic API tests, block service workers in the disposable context if they interfere with interception. Run a separate production pass with the worker enabled and controlling the page for caching, offline navigation and notifications.
- Prefer waiting for an observable condition such as a resolved URL, decoded image, committed storage change or Bootstrap's `shown.bs.modal` and `hidden.bs.modal`. Set a timeout. Check the actual target when a locator fails. The parent window can have the same URL as its active iframe.

## 3. Reproduce a PWA startup regression

During development, the first window sometimes opened only the requested link. The saved routes were still present. React Strict Mode restarted the registration effect and the second registration detected the first as another window. The production preview alone did not expose this failure.

This example exercises the same sequence. It uses Playwright and Chromium when available. Neither is a project dependency. Save the block as `restore.cjs` in a temporary directory where Node can resolve `playwright-core` and its matching Chromium installation, then run it once against each server. If Chromium is already available at a separate path, set `CHROMIUM_PATH` to that executable. The script uses a new context and synthetic routes. It simulates standalone display mode and leaves one regular browser page open.

```js
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function check(origin) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    context.setDefaultTimeout(15000);
    const regular = await context.newPage();
    await regular.goto(origin + '/settings');
    await regular.evaluate(() => {
      localStorage.setItem(
        'app_tabSession',
        JSON.stringify({ groups: [['/settings', '/']], active: 0, split: -1 }),
      );
    });

    async function launch(path) {
      const page = await context.newPage();
      await page.addInitScript(() => {
        const original = window.matchMedia.bind(window);
        window.matchMedia = (query) =>
          query === '(display-mode: standalone)'
            ? Object.assign(new EventTarget(), { matches: true, media: query })
            : original(query);
      });
      await page.goto(origin + path);
      const tabs = page.locator('.desktop-tabs .tab-select');
      await tabs.first().waitFor();
      assert.equal(page.url(), origin + path);
      return { page, tabs };
    }

    const first = await launch('/search?q=blue');
    assert.equal(await first.tabs.count(), 3);
    assert.equal(await first.tabs.nth(2).getAttribute('aria-current'), 'page');
    const second = await launch('/notifications');
    assert.equal(await second.tabs.count(), 1);
    await second.page.close();
    await first.page.close();
    const reopened = await launch('/notifications');
    assert.equal(await reopened.tabs.count(), 4);
    console.log('Session checks passed', origin);
  } finally {
    await browser.close();
  }
}

check(process.argv[2]).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

```sh
node restore.cjs http://127.0.0.1:5174
node restore.cjs http://127.0.0.1:4187
```

For changes to installation, window focus or operating-system link handling, also exercise an installed PWA when available. Report any reliance on emulation. If Playwright is unavailable, perform the same sequence manually in a disposable profile and record the tab counts and active route.

## 4. Select regression checks by feature

| Area                     | Actions and evidence                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation               | Enter Settings from Welcome, search, an image and a direct link. Use Back to Page, browser Back and Forward. Compare the complete route, query, visible content and selected pane. Delay one image response until after navigating elsewhere and verify the old result cannot replace the new one.                                                  |
| Tabs and split view      | Give each pane a different history. Focus each one before Back, Forward and reload. Drag to an edge, drop at the center, move a group by its counter and Shift-click a mixed selection. Assert visual order, group membership and unchanged iframe identities. Close both visible panes and verify a usable tab remains.                            |
| Menus and dialogs        | Right-click the link text and a nested icon. Verify that only one menu appears. Check gallery, profile and ordinary links with external navigation enabled and disabled. Check the actual tab or popup destination. Test Escape, backdrop dismissal, focus restoration and live updates while a Bootstrap modal is open.                            |
| Responsive UI            | Inspect desktop, tablet and phone widths, including both sides of the 768 px tab breakpoint and 576 px split breakpoint. Use real pointer or emulated touch events for dragging and swiping. Check hidden scrollbars, wheel movement, clipping, long labels, dark and light themes, RTL and reduced motion. Inspect screenshots of the rendered UI. |
| Gallery and media        | Test empty results, pagination and partial board failure. Compare cold and cached loads. Verify image dimensions and opacity after decoding. Toggle GIF and PNG live with a fixture whose first frame is black and a later frame is colored. Sample a known pixel and verify the still remains unchanged.                                           |
| API failures             | Test a readable HTTP error, an unknown body and a blocked fetch separately. Verify that HTTP 501 does not create a CORS block. Check the image-memory and OPFS blocklists independently. Confirm that displayed diagnostics omit credentials.                                                                                                       |
| Settings and i18n        | Toggle preferences, reload and check another open document. Switch languages repeatedly, including RTL and automatic selection. Test a failed catalog load. Leave Filters during a delayed request and verify cancellation. See the [TinyI18 guide](i18n.agent.md).                                                                                 |
| OPFS and downloads       | Save a synthetic original. Observe the start animation, committed history row and library entry. Export from both locations and compare bytes. Open the filtered library and check board plus ID. Clear history and verify the file remains. Remove the copy and check that a retained history row disables export.                                 |
| Worker and notifications | With the production worker controlling the page, reload a previously visited route offline. Check focus and navigation with only browser windows, an installed window and multiple PWA tabs. Verify scan limits and interaction updates across documents.                                                                                           |

## 5. Investigate memory retention

Warm up the view before measuring. In one disposable profile, record the initial counts, repeat the same open, change and close cycle several times, then return to the initial view. Compare equivalent states after asynchronous cleanup.

- In Chromium, inspect event listeners on the window and service worker container. The development checks tracked `focus`, `storage`, `languagechange` and `controllerchange` across six language and settings cycles.
- Track created and revoked object URLs in a test-only page initialization script. Compare the live set with the baseline. The application logo can keep one URL alive. Expand an OPFS entry, filter it out, switch panels and repeat.
- Inspect pending requests, detached frames, observers, channels and retained objects when counts grow. Use heap snapshots and retaining paths for suspected leaks. The task manager reports cached file bytes and excludes decoded pixels and JavaScript heap usage.
- State precisely which counts stabilized. Stable listener or URL counts alone cannot establish that all memory has been released.

## 6. Verify and report

1. Rerun the original reproduction and a neighboring case that previously worked. Rebuild after the final source edit. Record each command's exit status, including background commands.
2. Follow the [root verification rules](../AGENTS.md#run-and-verify). Check the diff and new files, update the versioned changelog and run Prettier with explicit supported paths. For example, when editing this guide, run `./node_modules/.bin/prettier --check templates/testing.agent.md` and include the other edited files.
3. For documentation changes, request the preview's `/llms.txt` and `/project.md` without JavaScript. Check HTTP 200, compare the bodies with the source files and validate local links and anchors. Review crawler rules for route changes.
4. Close disposable contexts and stop servers you started for the task. Preserve pre-existing processes and user data.

Use a short handoff that another developer can reproduce.

- **Environment** — build, browser, viewport, worker state and simulated features.
- **Reproduction** — starting data, action, expected result and observed failure.
- **Verification** — results before and after the change, regression cases and command outcomes.
- **Limitations** — untested platforms, blocked steps and remaining uncertainty.
