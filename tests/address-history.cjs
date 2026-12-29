const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const test = require('node:test');
const base = process.argv[2] || 'http://127.0.0.1:5174';
test('PWA address history persists, ranks, filters and deletes visits', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: 'en-US' });
  page.setDefaultTimeout(10000);
  await page.addInitScript(() => {
    const media = window.matchMedia.bind(window);
    window.matchMedia = (q) =>
      q === '(display-mode: standalone)'
        ? Object.assign(new EventTarget(), { matches: true })
        : media(q);
  });
  await page.goto(base);
  const bar = page.locator('[name=address]');
  const options = page.locator('#address-options [role=option]');
  async function visit(path, minWeight = 0, fromList = false) {
    if (fromList) await options.first().click();
    else {
      await bar.fill(base + path);
      await bar.press('Enter');
    }
    for (let attempt = 0; attempt < 100; attempt++) {
      if (
        await page.evaluate(
          async ({ path, minWeight }) => {
            if (document.querySelector('iframe')?.contentWindow.location.pathname !== path)
              return false;
            const name = 'philomena-address-history';
            if (!(await indexedDB.databases()).some((d) => d.name === name)) return false;
            const db = await new Promise((resolve) => {
              const req = indexedDB.open(name);
              req.onsuccess = () => resolve(req.result);
            });
            const req = db
              .transaction('visits')
              .objectStore('visits')
              .get(location.origin + path);
            db.close();
            return new Promise(
              (resolve) => (req.onsuccess = () => resolve(req.result?.weight > minWeight)),
            );
          },
          { path, minWeight },
        )
      )
        return;
      await page.waitForTimeout(100);
    }
    assert.fail('Visit missing ' + path);
  }
  await visit('/settings');
  await visit('/notifications');
  await visit('/settings', 1);
  await page.reload();
  await bar.focus();
  assert.match(await options.first().innerText(), /\/settings/);
  await bar.fill('notif');
  await bar.press('ArrowDown');
  assert.equal(await bar.inputValue(), base + '/notifications');
  await bar.press('Shift+Delete');
  assert.equal(await options.count(), 0);
  await bar.press('Escape');
  await bar.blur();
  await bar.focus();
  await options.first().waitFor();
  assert.equal(await options.count(), 1);
  await bar.pressSequentially('http');
  assert.equal(await bar.inputValue(), base + '/settings');
  await visit('/settings', 2, true);
  await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open('philomena-address-history');
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction('visits', 'readwrite');
    const store = tx.objectStore('visits');
    navigator.storage.persisted = async () => true;
    navigator.storage.estimate = async () => ({ usage: 96, quota: 100 });
    store.clear();
    for (const days of [1, 2, 3, 4, 70, 100]) {
      store.put({
        url: location.origin + '/search?q=day' + days,
        title: 'Day ' + days,
        weight: days === 4 || days === 100 ? 100 : 1,
        last: Date.now() - days * 86400000,
      });
    }
    db.close();
    await new Promise((resolve) => (tx.oncomplete = resolve));
  });
  await bar.focus();
  assert.match(await options.first().innerText(), /day4/);
  assert.equal(await options.count(), 4);
  await bar.blur();
  await page.evaluate(() => {
    navigator.storage.persisted = async () => false;
  });
  await bar.focus();
  await options.first().waitFor();
  assert.equal(await options.count(), 3);
  assert.doesNotMatch(await page.locator('#address-options').innerText(), /day4/);
  await page.locator('.address-popup > button').click();
  assert.equal(await options.count(), 0);
});
