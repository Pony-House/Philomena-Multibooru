// Run with the same Chromium setup as gallery-pagination.cjs and an optional preview URL.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const test = require('node:test');
const base = process.argv[2] || 'http://127.0.0.1:5174';

test('task panels report cached images before iframe load', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const context = await browser.newContext({ locale: 'en-US' });
  context.setDefaultTimeout(15000);
  const pending = Promise.withResolvers();
  t.after(() => pending.resolve());
  await context.route('**/delay.png', async (route) => {
    await pending.promise;
    await route.abort();
  });
  await context.addInitScript(() => {
    const media = window.matchMedia.bind(window);
    window.matchMedia = (q) =>
      q === '(display-mode: standalone)'
        ? Object.assign(new EventTarget(), { matches: true })
        : media(q);
    if (window.frameElement)
      addEventListener('DOMContentLoaded', () => {
        const image = new Image();
        image.src = '/delay.png';
        document.body.append(image);
      });
  });
  const page = await context.newPage();
  await page.goto(base);
  await page.locator('.pwa-panes button').first().click();
  const frame = page.frameLocator('.pwa-panes iframe');
  await frame.locator('.magical-float[src^="blob:"]').waitFor();
  await page.locator('[data-panel=tasks]').click();
  const sizes = page.locator('.modal.show .panel-size');
  await sizes.nth(1).waitFor();
  const popup = await context.newPage();
  await popup.goto(base + '/popup.html#tasks');
  const popupSizes = popup.locator('section .panel-size');
  await popupSizes.nth(1).waitFor();
  const bytes = await sizes.nth(1).innerText();
  assert.match(bytes, /[1-9]/);
  assert.deepEqual(await sizes.allInnerTexts(), [bytes, bytes]);
  assert.deepEqual(await popupSizes.allInnerTexts(), [bytes, bytes]);
  assert.equal(await frame.locator('body').evaluate(() => document.readyState), 'interactive');
  pending.resolve();
  await frame
    .locator('body')
    .evaluate(
      () =>
        new Promise((resolve) =>
          document.readyState === 'complete'
            ? resolve()
            : addEventListener('load', () => resolve()),
        ),
    );
  assert.deepEqual(await sizes.allInnerTexts(), [bytes, bytes]);
});
