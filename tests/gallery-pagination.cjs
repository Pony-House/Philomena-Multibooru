// Optional browser regression suite against the local Vite dev server.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const test = require('node:test');
const base = 'http://127.0.0.1:5174';
const pic = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
function image(id) {
  return {
    id,
    name: 'test',
    format: 'png',
    tags: ['tag'],
    tag_ids: [1],
    view_url: pic,
    source_urls: [],
    faves: 1,
    size: 123,
    uploader_id: 1,
    uploader: 'user',
    description: 'd',
    mime_type: 'image/png',
    upvotes: 1,
    downvotes: 0,
    orig_size: 123,
    comment_count: 0,
    representations: { full: pic, thumb: pic, small: pic, medium: pic },
    intensities: { ne: 1, nw: 1, se: 1, sw: 1 },
    updated_at: '2020-01-01',
    created_at: new Date(1700000000000 - id * 1000).toISOString(),
    first_seen_at: '2020-01-01',
    wilson_score: 0.5,
    aspect_ratio: 1,
    height: 100,
    width: 100,
    source_url: '',
    thumbnails_generated: true,
  };
}
async function setupBoards(p, boards) {
  await p.goto(base);
  await p.waitForFunction(async () => {
    const name = performance
      .getEntriesByType('resource')
      .find((e) => e.name.includes('/src/db/connection.js'))?.name;
    return name && (await import(name)).getDbConnStatus() === 2;
  });
  await p.evaluate(async (boards) => {
    const { addAccount } = await import(
      performance
        .getEntriesByType('resource')
        .find((e) => e.name.includes('/src/services/api/System.js')).name
    );
    for (const board of boards) await addAccount(board, board === boards[0] ? 'synthetic' : '');
    localStorage.app_visibleBoorus = JSON.stringify(boards);
    localStorage.app_booruFilters = JSON.stringify(
      Object.fromEntries(boards.map((url) => [url, 1])),
    );
    localStorage.app_inAppViewer = 'true';
  }, boards);
}

test('live board changes preserve a coherent gallery and allow recovery', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const context = await browser.newContext({ locale: 'en-US' });
  const p = await context.newPage();
  p.setDefaultTimeout(12000);
  let a = 161,
    b = 2,
    empty = false,
    offline = false,
    cap = 50;
  let capB = 50;
  let corrupt = '';
  let failProbe = false;
  let failOldFilter = false;
  let delayDestination = false;
  let invalidA = false;
  let filterIds = false;
  let failFifth = false;
  let failFourth = false;
  let failDestination = false;
  let displacementB = 0;
  let displacement = 0;
  let invalidFilter;
  const sentFilters = [];
  let failedProbeB = 0;
  let invalidProbeB = false;
  const shifted = { system: false, user: false };
  let overlapFilter = '';
  let distantRepeat = '';
  let repeatAfterGrowth = '';
  let removedFrom = '';
  const filterRequests = [];
  let repeatFirst = false;
  let repeatSecond = false;
  const filterLimits = { system: 2, user: 2 };
  const totals = { system: 4, user: 4 };
  let failing = '';
  const seen = [];
  await p.context().route('https://*.invalid/**', async (route) => {
    const u = new URL(route.request().url());
    const first = u.hostname === 'a.invalid';
    if (u.pathname.includes('comments')) return route.fulfill({ json: { total: 0, comments: [] } });
    const page = Number(u.searchParams.get('page'));
    if (u.pathname.includes('filters/')) {
      const list = u.pathname.split('/').pop();
      if (list === failing) return route.abort();
      filterRequests.push([list, page]);
      const total = totals[list];
      const limit = filterLimits[list];
      const filters = Array.from({ length: limit }, (_, i) => (page - 1) * limit + i + 1)
        .filter((id) => id <= total)
        .map((id) => (repeatAfterGrowth === list && page === 5 ? id - 6 : id))
        .map((id) => (distantRepeat === list && page === 4 ? id - 4 : id))
        .map((id) => (removedFrom === list && id >= 3 ? id + 1 : id))
        .map((id) => (shifted[list] ? (id === 1 ? 99 : id - 1) : id))
        .map((id) => (overlapFilter === list && page === 2 && id === 3 ? 1 : id))
        .map((id) => ({
          description: 'ok',
          hidden_complex: null,
          spoilered_complex: null,
          hidden_tag_ids: [],
          spoilered_tag_ids: [],
          id:
            id === 3 && invalidFilter !== undefined
              ? invalidFilter
              : list === 'user'
                ? 1000 + id
                : id,
          name: list + 'Choice' + id,
          public: true,
          system: list === 'system',
          user_count: 1,
          user_id: null,
        }));
      return route.fulfill({ json: { total, filters } });
    }
    const size = Math.min(
      first ? cap : u.hostname === 'c.invalid' ? 50 : capB,
      Number(u.searchParams.get('per_page')),
    );
    const total = first ? a : b;
    seen.push([u.hostname, page]);
    sentFilters.push([u.hostname, u.searchParams.get('filter_id')]);
    if (first && page >= 3 && invalidA)
      return route.fulfill({ json: { total, images: [image(-1)], interactions: [] } });
    if (first && page === 3 && delayDestination)
      await new Promise((resolve) => setTimeout(resolve, 900));
    if (first && page === 3 && failOldFilter && u.searchParams.get('filter_id') === '1')
      return route.fulfill({ status: 503, body: 'Unavailable' });
    if (first && failFifth && page === 5) return route.abort();
    if (first && ((page === 3 && failDestination) || (page === 4 && failFourth)))
      return route.fulfill({ status: 503, body: 'Unavailable' });
    if (!first && offline) return route.abort();
    if (u.hostname === 'b.invalid' && page === failedProbeB) {
      if (invalidProbeB)
        return route.fulfill({ json: { total, images: [image(-1)], interactions: [] } });
      if (page === 2) return route.fulfill({ status: 503, body: 'Unavailable' });
      return route.abort();
    }
    if (failProbe && first && page === 1) return route.abort();
    const sourcePage = first && page === 3 ? (repeatFirst ? 1 : repeatSecond ? 2 : page) : page;
    const start = (sourcePage - 1) * size;
    const length = empty && first && page === 2 ? 0 : Math.max(0, Math.min(size, total - start));
    const images = Array.from({ length }, (_, i) =>
      image(
        (filterIds && u.searchParams.get('filter_id') === '2' ? 1000 : 0) +
          start +
          i +
          1 +
          (first ? displacement : displacementB) || 999,
      ),
    );
    if (first && a === 51 && page === 2 && size === 50) images[0].id = 0;
    if (first && page === 2 && corrupt) images[0].id = corrupt === 'duplicate' ? images[1].id : 1;
    return route.fulfill({
      json: {
        total,
        interactions: [],
        images,
      },
    });
  });
  await setupBoards(p, ['https://a.invalid', 'https://b.invalid']);
  const search = base + '/search?q=tag&page=1';
  const cards = p.locator('.gallery-grid [data-gallery-image]');
  const more = p.locator('.text-center.py-4.w-100.mt-2 button');
  const nav = p.locator('nav:has(.pagination)').first();
  async function range(start, end, total) {
    await p
      .getByText('Showing ' + start + ' to ' + end + ' of ' + total + ' items', { exact: true })
      .first()
      .waitFor();
    const keys = await cards.evaluateAll((rows) => rows.map((row) => row.dataset.galleryImage));
    assert.equal(keys.length, end - start + 1);
    assert.equal(new Set(keys).size, keys.length);
  }
  const expire = () =>
    p.evaluate(() => {
      const real = Date.now;
      Date.now = () => real() + 121000;
    });
  const jump = (n) => nav.getByText(String(n), { exact: true }).click();
  a = 51;
  await p.goto(base + '/search?q=oldest&page=2');
  await range(53, 53, 53);
  a = 161;
  await p.goto(search);
  await range(1, 52, 163);
  seen.length = 0;
  await jump(2);
  await range(53, 102, 163);
  assert.deepEqual(seen, [
    ['a.invalid', 2],
    ['a.invalid', 1],
  ]);
  await expire();
  offline = true;
  await jump(3);
  await range(103, 152, 163);
  assert.ok(seen.some(([board]) => board === 'b.invalid'));
  offline = false;
  b = 85;
  await jump(2);
  await range(101, 185, 246);
  a = 75;
  b = 2;
  await p.goto(search);
  await range(1, 52, 77);
  cap = 25;
  await jump(2);
  await range(28, 52, 77);
  await jump(3);
  await range(53, 77, 77);
  await jump(1);
  await range(1, 27, 77);
  // A direct jump must not cache a guessed final page after a failed size check.
  const retryPage = p.getByRole('button', { name: 'Retry', exact: true }).first();
  failProbe = true;
  await p.goto(search.replace('page=1', 'page=2'));
  await retryPage.waitFor();
  assert.equal(await cards.count(), 0);
  failProbe = false;
  await retryPage.click();
  await range(28, 52, 77);
  await jump(3);
  await range(53, 77, 77);

  // Direct page 3 must not repeat either page used to establish a smaller limit.
  for (const source of [1, 2]) {
    repeatFirst = source === 1;
    repeatSecond = source === 2;
    await p.goto(search.replace('page=1', 'page=3'));
    await retryPage.waitFor();
    assert.equal(await cards.count(), 0);
    repeatFirst = repeatSecond = false;
    await retryPage.click();
    await range(53, 77, 77);
    assert.equal(await cards.first().getAttribute('data-gallery-image'), 'https://a.invalid_51');
  }

  // A prior size probe must prevent a later repeated page from entering the cache.
  a = 100;
  for (const source of [1, 2]) {
    await p.goto(search.replace('page=1', 'page=' + (source === 1 ? 2 : 1)));
    if (source === 1) await range(28, 52, 102);
    else await range(1, 27, 102);
    repeatFirst = source === 1;
    repeatSecond = source === 2;
    const previousCards = await cards.evaluateAll((rows) =>
      rows.map((row) => row.dataset.galleryImage),
    );
    await jump(3);
    await retryPage.waitFor();
    assert.deepEqual(
      await cards.evaluateAll((rows) => rows.map((row) => row.dataset.galleryImage)),
      previousCards,
    );
    repeatFirst = repeatSecond = false;
    await retryPage.click();
    await range(53, 77, 102);
    const expected = Array.from({ length: 25 }, (_, i) => 'https://a.invalid_' + (51 + i));
    const mediaKeys = () =>
      cards.evaluateAll((rows) => rows.map((row) => row.dataset.galleryImage));
    assert.deepEqual(await mediaKeys(), expected);
    seen.length = 0;
    await jump(2);
    await range(28, 52, 102);
    assert.ok(seen.some(([host, n]) => host === 'a.invalid' && n === 2));
    seen.length = 0;
    await jump(3);
    await range(53, 77, 102);
    assert.deepEqual(await mediaKeys(), expected);
    assert.equal(seen.length, 0);
  }
  a = 75;

  // An increased limit can leave exactly the old batch size on the new last page.
  await p.goto(search);
  await range(1, 27, 77);
  cap = 50;
  await jump(2);
  await range(53, 77, 77);
  assert.equal(await nav.getByText('3', { exact: true }).count(), 0);
  await jump(1);
  await range(1, 52, 77);

  // A changed total invalidates cached offsets without losing the first page's IDs.
  a = 161;
  await p.goto(search);
  await range(1, 52, 163);
  a = 162;
  await jump(2);
  await range(53, 102, 164);
  repeatFirst = true;
  await jump(3);
  await retryPage.waitFor();
  repeatFirst = false;
  await retryPage.click();
  await range(103, 152, 164);
  assert.equal(await cards.first().getAttribute('data-gallery-image'), 'https://a.invalid_101');

  cap = 50;
  a = 161;
  await p.goto(search);
  await range(1, 52, 163);
  await jump(2);
  await range(53, 102, 163);
  repeatFirst = true;
  await jump(3);
  await retryPage.waitFor();
  repeatFirst = false;
  await retryPage.click();
  await range(103, 152, 163);
  assert.equal(await cards.first().getAttribute('data-gallery-image'), 'https://a.invalid_101');
  for (const issue of ['duplicate', 'overlap']) {
    await p.goto(search);
    await range(1, 52, 163);
    corrupt = issue;
    await jump(2);
    const retry = p.getByRole('button', { name: 'Retry', exact: true }).first();
    await retry.waitFor();
    corrupt = '';
    await retry.click();
    await range(53, 102, 163);
  }
  // Retrying the same bad response must still recheck the page it duplicates.
  for (const source of [1, 2]) {
    await p.goto(search);
    await range(1, 52, 163);
    await jump(2);
    await range(53, 102, 163);
    repeatFirst = source === 1;
    repeatSecond = source === 2;
    await jump(3);
    await retryPage.waitFor();
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt === 1) await expire();
      seen.length = 0;
      const request = p.waitForRequest((r) => {
        const u = new URL(r.url());
        return u.hostname === 'a.invalid' && u.searchParams.get('page') === String(source);
      });
      await retryPage.click();
      await request;
      await retryPage.waitFor();
      await range(53, 102, 163);
      assert.equal(new URL(p.url()).searchParams.get('page'), '2');
      assert.equal(seen.filter(([host, n]) => host === 'a.invalid' && n === source).length, 1);
    }
    repeatFirst = repeatSecond = false;
    seen.length = 0;
    await retryPage.click();
    await range(103, 152, 163);
    assert.ok(seen.some(([host, n]) => host === 'a.invalid' && n === source));
    const expected = Array.from({ length: 50 }, (_, i) => 'https://a.invalid_' + (101 + i));
    const ids = () => cards.evaluateAll((rows) => rows.map((row) => row.dataset.galleryImage));
    assert.deepEqual(await ids(), expected);
    await jump(2);
    await range(53, 102, 163);
    seen.length = 0;
    await jump(3);
    await range(103, 152, 163);
    assert.deepEqual(await ids(), expected);
    assert.equal(seen.length, 0);
  }
  // A size probe already fetched the source. Do not request it a second time.
  a = 75;
  cap = 25;
  await p.goto(search);
  await range(1, 27, 77);
  seen.length = 0;
  await jump(2);
  await range(28, 52, 77);
  assert.deepEqual(seen, [
    ['a.invalid', 2],
    ['a.invalid', 1],
  ]);
  a = 161;
  cap = 50;
  // A deletion and insertion leave the total unchanged. Keep the original page until refresh.
  const pageRefresh = p.getByRole('button', { name: /Refresh$/ }).first();
  await p.goto(search);
  await range(1, 52, 163);
  await jump(2);
  await range(53, 102, 163);
  displacement = 1;
  seen.length = 0;
  await jump(3);
  await pageRefresh.waitFor();
  await range(53, 102, 163);
  assert.equal(new URL(p.url()).searchParams.get('page'), '2');
  assert.deepEqual(seen, [
    ['a.invalid', 3],
    ['a.invalid', 2],
  ]);
  await pageRefresh.click();
  await p.locator('[data-gallery-image="https://a.invalid_101"]').first().waitFor();
  await jump(3);
  await range(103, 152, 163);
  assert.equal(await cards.first().getAttribute('data-gallery-image'), 'https://a.invalid_102');
  seen.length = 0;
  await jump(2);
  await range(53, 102, 163);
  assert.deepEqual(seen, []);
  displacement = 0;
  await p.goto(search);
  await range(1, 52, 163);
  failProbe = true;
  await jump(2);
  await retryPage.waitFor();
  await range(1, 52, 163);
  failProbe = false;
  await retryPage.click();
  await range(53, 102, 163);
  await p.goto(search);
  await range(1, 52, 163);
  seen.length = 0;
  await jump(3);
  await range(103, 152, 163);
  assert.deepEqual(seen, [['a.invalid', 3]]);
  // Start at page 3 so the new ID at the front cannot trigger a page 1 history check.
  await p.goto(search.replace('page=1', 'page=3'));
  await range(103, 152, 163);
  seen.length = 0;
  displacement = -1;
  await jump(2);
  await pageRefresh.waitFor();
  await range(103, 152, 163);
  assert.deepEqual(seen, [
    ['a.invalid', 2],
    ['a.invalid', 3],
  ]);
  displacement = 0;
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'true'));
  await p.goto(search);
  await range(1, 52, 163);
  displacement = 1;
  await more.click();
  await more.filter({ hasText: 'Refresh' }).waitFor();
  await range(1, 52, 163);
  await more.click();
  await p.locator('[data-gallery-image="https://a.invalid_51"]').first().waitFor();
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'false'));
  displacement = 0;
  await p.goto(search);
  await range(1, 52, 163);
  await cards.last().locator('a').first().click();
  await p.locator('.viewer-toolbar').waitFor();
  const originalUrl = p.url();
  displacement = 1;
  await p.locator('[title="Next (Right Arrow)"]').click();
  await p
    .getByText(/Back to Gallery.*Refresh/)
    .first()
    .waitFor();
  assert.equal(p.url(), originalUrl);
  await p.locator('.modal.show .modal-footer .btn-primary').last().click();
  await p.locator('[title="Back to Gallery"]').click();
  await pageRefresh.waitFor();
  await range(1, 52, 163);
  displacement = 0;
  // A changed count can hide a shift. Failed moves must leave no extra history entry.
  for (const total of [160, 162]) {
    a = 161;
    displacement = 0;
    await p.goto(search);
    await range(1, 52, 163);
    await jump(2);
    await range(53, 102, 163);
    a = total;
    displacement = 1;
    seen.length = 0;
    await jump(3);
    await pageRefresh.waitFor();
    await range(53, 102, 163);
    assert.deepEqual(seen, [
      ['a.invalid', 3],
      ['a.invalid', 2],
    ]);
    assert.equal(new URL(p.url()).searchParams.get('page'), '2');
    await p.goBack();
    await range(1, 52, total + 2);
    assert.equal(p.url(), search);
    await p.goForward();
    await range(53, 102, total + 2);
    assert.equal(new URL(p.url()).searchParams.get('page'), '2');
    assert.equal(await cards.last().getAttribute('data-gallery-image'), 'https://a.invalid_101');
  }
  a = 301;
  displacement = 0;
  await p.goto(search.replace('page=1', 'page=3'));
  await range(103, 152, 303);
  await jump(5);
  await range(203, 252, 303);
  displacement = -1;
  await jump(2);
  await range(53, 102, 303);
  assert.equal(await cards.last().getAttribute('data-gallery-image'), 'https://a.invalid_99');
  seen.length = 0;
  await jump(3);
  await range(103, 152, 303);
  assert.equal(await cards.first().getAttribute('data-gallery-image'), 'https://a.invalid_100');
  assert.deepEqual(seen, [
    ['a.invalid', 3],
    ['a.invalid', 2],
  ]);
  seen.length = 0;
  await jump(2);
  await range(53, 102, 303);
  await jump(3);
  await range(103, 152, 303);
  assert.deepEqual(seen, []);
  await expire();
  await jump(2);
  await range(53, 102, 303);
  assert.deepEqual(
    seen.filter(([host]) => host === 'a.invalid'),
    [
      ['a.invalid', 2],
      ['a.invalid', 3],
    ],
  );

  // A retry should add just the accepted move and keep the forward stack usable.
  a = 161;
  displacement = 0;
  await p.goto(search);
  await range(1, 52, 163);
  failProbe = true;
  await jump(2);
  await retryPage.waitFor();
  assert.equal(p.url(), search);
  failProbe = false;
  await retryPage.click();
  await range(53, 102, 163);
  await p.goBack();
  await range(1, 52, 163);
  await p.goForward();
  await range(53, 102, 163);
  // Appending results without moving earlier IDs remains safe.
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'true'));
  await p.goto(search);
  await range(1, 52, 163);
  a = 162;
  await more.click();
  await range(1, 102, 164);
  a = 163;
  displacement = 1;
  seen.length = 0;
  await more.click();
  await more.filter({ hasText: 'Refresh' }).waitFor();
  await range(1, 102, 164);
  assert.deepEqual(seen, [
    ['a.invalid', 3],
    ['a.invalid', 2],
  ]);
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'false'));
  displacement = 0;
  a = 161;
  await p.goto(search);
  await range(1, 52, 163);
  await cards.last().locator('a').first().click();
  await p.locator('.viewer-toolbar').waitFor();
  const viewerBeforeGrowth = p.url();
  displacement = 1;
  a = 162;
  await p.locator('[title="Next (Right Arrow)"]').click();
  await p
    .getByText(/Back to Gallery.*Refresh/)
    .first()
    .waitFor();
  assert.equal(p.url(), viewerBeforeGrowth);
  await p.locator('.modal.show .modal-footer .btn-primary').last().click();
  await p.locator('[title="Back to Gallery"]').click();
  await pageRefresh.waitFor();
  await range(1, 52, 163);
  displacement = 0;
  // A complete destination failure must preserve the original transition through Retry.
  for (const recovery of ['shift', 'shrink', 'stable']) {
    a = 161;
    b = 2;
    displacement = 0;
    await p.goto(search);
    await range(1, 52, 163);
    await jump(2);
    await range(53, 102, 163);
    const sourceUrl = p.url();
    failDestination = true;
    await jump(3);
    await retryPage.waitFor();
    await range(53, 102, 163);
    assert.equal(p.url(), sourceUrl);
    assert.equal(await cards.first().getAttribute('data-gallery-image'), 'https://a.invalid_51');
    failDestination = false;
    if (recovery === 'shift') displacement = 1;
    if (recovery === 'shrink') a = 99;
    seen.length = 0;
    await retryPage.click();
    if (recovery === 'shift') {
      await pageRefresh.waitFor();
      await range(53, 102, 163);
      assert.equal(p.url(), sourceUrl);
      assert.deepEqual(seen, [
        ['a.invalid', 3],
        ['a.invalid', 2],
      ]);
    } else if (recovery === 'shrink') {
      await range(53, 101, 101);
      assert.equal(p.url(), sourceUrl);
      assert.deepEqual(seen, [
        ['a.invalid', 3],
        ['a.invalid', 1],
        ['a.invalid', 2],
      ]);
      await p.goBack();
      await range(1, 52, 101);
      assert.equal(p.url(), search);
      await p.goForward();
      await range(53, 101, 101);
    } else {
      await range(103, 152, 163);
      assert.deepEqual(seen, [
        ['a.invalid', 3],
        ['a.invalid', 2],
      ]);
      await p.goBack();
      await range(53, 102, 163);
      assert.equal(p.url(), sourceUrl);
      await p.goForward();
      await range(103, 152, 163);
    }
  }
  // A direct failure has no previous page. Partial success still shows the responding board.
  failDestination = true;
  await p.goto(search.replace('page=1', 'page=3'));
  await retryPage.waitFor();
  assert.equal(await cards.count(), 0);
  failDestination = false;
  await retryPage.click();
  await range(103, 152, 163);
  // Partial transitions retain only the missing board's original source.
  for (const scenario of ['stable', 'shift', 'cancel', 'resumed']) {
    b = scenario === 'resumed' ? 2 : 120;
    displacement = 0;
    await p.goto(search);
    await range(1, b === 2 ? 52 : 100, a + b);
    await jump(2);
    await range(b === 2 ? 53 : 101, b === 2 ? 102 : 200, a + b);
    if (scenario === 'resumed') {
      await expire();
      b = 120;
      failedProbeB = 3;
      invalidProbeB = true;
    } else failDestination = true;
    await jump(3);
    await retryPage.waitFor();
    const partialRange = () =>
      scenario === 'resumed' ? range(101, 150, 161) : range(101, 120, 120);
    await partialRange();
    failDestination = false;
    invalidProbeB = false;
    failedProbeB = 0;
    seen.length = 0;
    if (scenario === 'shift') displacement = 1;
    if (scenario === 'cancel') {
      delayDestination = true;
      const request = p.waitForRequest(
        (r) =>
          new URL(r.url()).hostname === 'a.invalid' &&
          new URL(r.url()).searchParams.get('page') === '3',
      );
      await retryPage.click();
      await request;
      await partialRange();
      await p.goBack();
      await range(101, 200, 281);
      await p.waitForTimeout(1000);
      await range(101, 200, 281);
      delayDestination = false;
      continue;
    }
    await retryPage.click();
    if (scenario === 'stable') await range(201, 270, 281);
    else {
      await pageRefresh.waitFor();
      await partialRange();
    }
    assert.deepEqual(
      seen,
      scenario === 'resumed'
        ? [
            ['b.invalid', 3],
            ['b.invalid', 1],
          ]
        : [
            ['a.invalid', 3],
            ['a.invalid', 2],
          ],
    );
    if (scenario !== 'stable') {
      await pageRefresh.click();
      if (scenario === 'resumed') await range(1, 100, 281);
      else await range(101, 200, 281);
      await p
        .locator(
          scenario === 'resumed'
            ? '[data-gallery-image="https://b.invalid_3"]'
            : '[data-gallery-image="https://a.invalid_101"]',
        )
        .waitFor();
    }
  }

  // Incomplete pages survive navigation and failures can switch origins.
  const recoverPage = p.getByRole('button', { name: /Retry.*Page.*3/ });
  for (const scenario of ['advance', 'alternate', 'renewed', 'unchanged']) {
    b = 161;
    await p.goto(search);
    await range(1, 100, 322);
    await jump(2);
    await range(101, 200, 322);
    failDestination = true;
    await jump(3);
    await retryPage.waitFor();
    await range(101, 150, 161);
    failDestination = false;
    if (scenario === 'advance') {
      await jump(4);
      await range(301, 322, 322);
      await recoverPage.waitFor();
      seen.length = 0;
      await recoverPage.click();
      await range(201, 300, 322);
      assert.deepEqual(seen, [
        ['a.invalid', 3],
        ['a.invalid', 2],
        ['a.invalid', 4],
      ]);
      assert.equal(await recoverPage.count(), 0);
      continue;
    }
    await expire();
    offline = scenario === 'alternate';
    displacementB = scenario === 'renewed' ? 1 : 0;
    seen.length = 0;
    await retryPage.click();
    if (scenario === 'renewed') await pageRefresh.waitFor();
    else await range(201, 300, 322);
    assert.deepEqual(
      seen.filter(([host]) => host === 'b.invalid'),
      [['b.invalid', 3]],
    );
    assert.deepEqual(
      seen.filter(([host]) => host === 'a.invalid'),
      [
        ['a.invalid', 3],
        ['a.invalid', 2],
      ],
    );
    if (scenario === 'alternate') {
      await retryPage.waitFor();
      await p.getByText('Showing previous results for this board.').waitFor();
      await p.locator('[data-gallery-image="https://b.invalid_101"]').waitFor();
      offline = false;
      displacementB = 1;
      seen.length = 0;
      await retryPage.click();
      await pageRefresh.waitFor();
      await range(201, 300, 322);
      assert.deepEqual(seen, [['b.invalid', 3]]);
    }
    if (scenario !== 'unchanged') {
      await p.locator('[data-gallery-image="https://b.invalid_101"]').waitFor();
      await pageRefresh.click();
      await range(101, 200, 322);
      await p.locator('[data-gallery-image="https://b.invalid_101"]').waitFor();
    } else assert.equal(await retryPage.count(), 0);
    displacementB = 0;
  }

  // Recover consecutive failures in both orders and keep page-only history entries compatible.
  const recoverFourth = p.getByRole('button', { name: /Retry.*Page.*4/ });
  for (const scenario of ['history', 'forward', 'reverse', 'stable', 'historyShift', 'earlier']) {
    a = b = 261;
    await p.goto(search);
    await range(1, 100, 522);
    if (scenario === 'earlier') {
      displacement = 1;
      await jump(4);
      await range(301, 400, 522);
      displacement = 0;
    }
    await jump(2);
    await range(101, 200, 522);
    failDestination = true;
    await jump(3);
    await range(101, 150, 261);
    failDestination = false;
    if (scenario === 'earlier') {
      seen.length = 0;
      await retryPage.click();
      await pageRefresh.waitFor();
      await range(101, 150, 261);
      assert.deepEqual(seen, [
        ['a.invalid', 3],
        ['a.invalid', 2],
        ['a.invalid', 4],
      ]);
      continue;
    }
    failFourth = !scenario.startsWith('history');
    if (scenario === 'historyShift') displacement = 1;
    await jump(4);
    await recoverPage.waitFor();
    if (scenario === 'history') {
      await jump(5);
      await range(401, 500, 522);
      seen.length = 0;
      await p.goBack();
      await range(301, 400, 522);
      await recoverPage.waitFor();
      await p.goForward();
      await range(401, 500, 522);
      await recoverPage.waitFor();
      assert.deepEqual(seen, []);
      await p.evaluate(() => {
        localStorage.app_booruFilters = JSON.stringify({
          'https://a.invalid': 2,
          'https://b.invalid': 1,
        });
      });
      await p.goBack();
      await range(301, 400, 522);
      assert.equal(await recoverPage.count(), 0);
      await p.evaluate(() => {
        localStorage.app_booruFilters = JSON.stringify({
          'https://a.invalid': 1,
          'https://b.invalid': 1,
        });
      });
      continue;
    }
    failFourth = false;
    if (scenario === 'reverse' || scenario === 'historyShift') {
      if (scenario === 'reverse') {
        displacement = 1;
        await retryPage.click();
        await range(301, 400, 522);
      }
      displacement = 0;
      seen.length = 0;
      if (scenario === 'reverse') await recoverPage.click();
      else await p.goBack();
      await pageRefresh.waitFor();
      if (scenario === 'reverse') await range(301, 400, 522);
      else await range(101, 150, 261);
      assert.deepEqual(seen, [
        ['a.invalid', 3],
        ['a.invalid', 2],
        ['a.invalid', 4],
      ]);
    } else {
      seen.length = 0;
      await recoverPage.click();
      await range(201, 300, 522);
      assert.deepEqual(seen, [
        ['a.invalid', 3],
        ['a.invalid', 2],
      ]);
      if (scenario === 'forward') displacement = 1;
      seen.length = 0;
      await recoverFourth.click();
      if (scenario === 'stable') {
        await range(301, 400, 522);
        assert.equal(await recoverPage.count(), 0);
        assert.equal(await recoverFourth.count(), 0);
        assert.deepEqual(seen, [
          ['a.invalid', 4],
          ['a.invalid', 3],
        ]);
        seen.length = 0;
        await jump(3);
        await range(201, 300, 522);
        assert.deepEqual(seen, []);
        continue;
      }
      await pageRefresh.waitFor();
      await range(201, 300, 522);
      assert.deepEqual(seen, [
        ['a.invalid', 4],
        ['a.invalid', 3],
      ]);
    }
    await pageRefresh.click();
    await range(201, 300, 522);
    await p
      .locator('[data-gallery-image="https://a.invalid_' + (displacement ? 151 : 150) + '"]')
      .waitFor();
    assert.equal(new URL(p.url()).searchParams.get('page'), '3');
    displacement = 0;
  }
  a = 161;
  // Recover a distant gap after its predecessor reported an exhausted board.
  a = 2;
  b = 261;
  await p.goto(search);
  await range(1, 52, 263);
  await jump(2);
  await range(53, 102, 263);
  await expire();
  a = 201;
  invalidA = true;
  await jump(3);
  await range(101, 150, 261);
  await jump(4);
  await range(151, 200, 261);
  invalidA = false;
  a = 2;
  await recoverPage.click();
  await range(103, 152, 263);
  await jump(1);
  await range(1, 52, 263);
  await expire();
  a = 201;
  seen.length = 0;
  await recoverFourth.click();
  await pageRefresh.waitFor();
  await range(1, 52, 263);
  assert.deepEqual(seen.slice().sort(), [
    ['a.invalid', 4],
    ['b.invalid', 4],
  ]);
  await pageRefresh.click();
  await range(1, 100, 462);
  await p.locator('[data-gallery-image="https://a.invalid_3"]').waitFor();

  // A preference change during a request retries just that origin.
  for (const failed of [false, true]) {
    failOldFilter = failed;
    a = 261;
    await p.goto(search);
    await range(1, 100, 522);
    await jump(2);
    await range(101, 200, 522);
    delayDestination = true;
    sentFilters.length = 0;
    const inFlight = p.waitForRequest(
      (r) => r.url().includes('a.invalid') && new URL(r.url()).searchParams.get('page') === '3',
    );
    await jump(3);
    await inFlight;
    await p.evaluate(
      () =>
        (localStorage.app_booruFilters = JSON.stringify({
          'https://a.invalid': 2,
          'https://b.invalid': 1,
        })),
    );
    delayDestination = false;
    await range(201, 300, 522);
    assert.deepEqual(
      sentFilters.filter(([host]) => host === 'a.invalid').map(([, id]) => id),
      ['1', '2'],
    );
    assert.equal(sentFilters.filter(([host]) => host === 'b.invalid').length, 2);
    await jump(4);
    await range(301, 400, 522);
    assert.equal(await recoverPage.count(), 0);
    await p.evaluate(
      () =>
        (localStorage.app_booruFilters = JSON.stringify({
          'https://a.invalid': 1,
          'https://b.invalid': 1,
        })),
    );
  }
  failOldFilter = false;
  // A failed neighbor probe must leave exactly one action for the same target.
  await p.goto(search);
  await range(1, 100, 522);
  await jump(2);
  await range(101, 200, 522);
  failDestination = true;
  await jump(3);
  await range(101, 150, 261);
  failDestination = false;
  await jump(4);
  await range(301, 400, 522);
  failFourth = true;
  seen.length = 0;
  await recoverPage.click();
  await retryPage.waitFor();
  assert.equal(await p.getByRole('button', { name: /Retry/ }).count(), 1);
  await range(301, 400, 522);
  assert.deepEqual(seen, [
    ['a.invalid', 3],
    ['a.invalid', 2],
    ['a.invalid', 4],
  ]);
  failFourth = false;
  await retryPage.click();
  await range(201, 300, 522);
  a = 161;

  // Invalidation must update the visible snapshot even when no new batch can commit.
  const chooseFilters = (a, b) =>
    p.evaluate(
      ([a, b]) =>
        (localStorage.app_booruFilters = JSON.stringify({
          'https://a.invalid': a,
          'https://b.invalid': b,
        })),
      [a, b],
    );
  filterIds = true;
  a = b = 261;
  for (const scenario of ['empty', 'stale', 'click', 'multiple']) {
    await chooseFilters(1, 1);
    await p.goto(search);
    await range(1, 100, 522);
    await jump(2);
    await range(101, 200, 522);
    failDestination = true;
    await jump(3);
    await range(101, 150, 261);
    if (scenario === 'empty') {
      await chooseFilters(1, 2);
      offline = true;
      seen.length = 0;
      await retryPage.click();
      await cards.first().waitFor({ state: 'detached' });
      await retryPage.waitFor();
      assert.equal(await cards.count(), 0);
      assert.deepEqual(seen.slice().sort(), [
        ['a.invalid', 3],
        ['b.invalid', 3],
      ]);
      offline = false;
      await retryPage.click();
      await p.locator('[data-gallery-image="https://b.invalid_1101"]').waitFor();
      await range(101, 150, 261);
      continue;
    }
    failDestination = false;
    if (scenario === 'multiple') failedProbeB = 4;
    await jump(4);
    await recoverPage.waitFor();
    failedProbeB = 0;
    seen.length = 0;
    if (scenario === 'multiple') {
      await jump(5);
      await range(401, 500, 522);
      seen.length = 0;
      await recoverPage.click();
      await range(201, 300, 522);
      assert.deepEqual(seen.splice(0), [
        ['a.invalid', 3],
        ['a.invalid', 2],
        ['a.invalid', 4],
      ]);
      await recoverFourth.click();
      await range(301, 400, 522);
      assert.deepEqual(seen, [
        ['b.invalid', 4],
        ['b.invalid', 3],
        ['b.invalid', 5],
      ]);
      continue;
    }
    await chooseFilters(2, 1);
    if (scenario === 'click') {
      await recoverPage.click();
      await range(151, 200, 261);
      assert.deepEqual(seen, []);
    } else {
      failFifth = offline = true;
      await jump(5);
      await retryPage.waitFor();
      await range(151, 200, 261);
      assert.deepEqual(seen.slice().sort(), [
        ['a.invalid', 5],
        ['b.invalid', 5],
      ]);
      failFifth = offline = false;
    }
    assert.equal(await recoverPage.count(), 0);
    assert.equal(new URL(p.url()).searchParams.get('page'), '4');
    assert.equal(await p.locator('[data-gallery-image^="https://a.invalid_"]').count(), 0);
  }
  for (const infinite of [true, false]) {
    await chooseFilters(1, 1);
    await p.evaluate((value) => (localStorage.app_infiniteScroll = String(value)), infinite);
    await p.goto(search);
    await range(1, 100, 522);
    if (infinite) {
      await more.dispatchEvent('click');
      await range(1, 200, 522);
    } else {
      await p.locator('[data-gallery-image="https://a.invalid_1"] a').first().click();
      await p.locator('.viewer-toolbar').waitFor();
    }
    seen.length = 0;
    await chooseFilters(2, 1);
    if (infinite) await more.dispatchEvent('click');
    else await p.locator('[title="Next (Right Arrow)"]').click();
    await range(1, infinite ? 100 : 50, 261);
    assert.equal(await p.locator('[data-gallery-image^="https://a.invalid_"]').count(), 0);
    assert.deepEqual(seen, []);
  }
  // A real storage event prunes only the changed board without contacting either server.
  await chooseFilters(1, 1);
  await p.goto(search);
  await range(1, 100, 522);
  const filterTab = await context.newPage();
  await filterTab.goto(base + '/robots.txt');
  seen.length = 0;
  await filterTab.evaluate(
    () =>
      (localStorage.app_booruFilters = JSON.stringify({
        'https://a.invalid': 1,
        'https://b.invalid': 2,
      })),
  );
  await range(1, 50, 261);
  assert.equal(await p.locator('[data-gallery-image^="https://b.invalid_"]').count(), 0);
  assert.deepEqual(seen, []);
  // The last compatible page remains reachable without contacting the unavailable board.
  const updateOther = (a, b) =>
    filterTab.evaluate(
      ([a, b]) =>
        (localStorage.app_booruFilters = JSON.stringify({
          'https://a.invalid': a,
          'https://b.invalid': b,
        })),
      [a, b],
    );
  for (const infinite of [false, true]) {
    for (const refresh of [false, true]) {
      await chooseFilters(1, 1);
      await p.evaluate((value) => (localStorage.app_infiniteScroll = String(value)), infinite);
      a = 261;
      b = 2;
      await p.goto(search.replace('page=1', 'page=4'));
      await range(153, 202, 263);
      seen.length = 0;
      await updateOther(2, 1);
      const previous = p.getByRole('button', { name: /Previous.*Page.*1/ });
      await previous.waitFor();
      assert.equal(await p.getByText(/Showing 0 to 0/).count(), 0);
      assert.deepEqual(seen, []);
      failFourth = true;
      if (refresh) {
        await pageRefresh.click();
        await retryPage.waitFor();
        await previous.waitFor();
      }
      seen.length = 0;
      await previous.click();
      await range(1, 2, 2);
      assert.deepEqual(seen, [['b.invalid', 1]]);
      await recoverFourth.waitFor();
      assert.equal(new URL(p.url()).searchParams.get('page'), '1');
      failFourth = false;
      seen.length = 0;
      await recoverFourth.click();
      await range(153, 202, 263);
      assert.equal(new URL(p.url()).searchParams.get('page'), '4');
      assert.equal(await recoverFourth.count(), 0);
      assert.equal(
        seen.some(([host]) => host === 'b.invalid'),
        false,
      );
    }
  }
  // A failed return keeps both the reachable page and the original destination recoverable.
  await chooseFilters(1, 1);
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'false'));
  b = 45;
  capB = 25;
  await p.goto(search);
  await range(1, 75, 306);
  await jump(4);
  await range(196, 245, 306);
  await updateOther(2, 1);
  const earlierSecond = p.getByRole('button', { name: /Previous.*Page.*2/ });
  await earlierSecond.waitFor();
  seen.length = 0;
  failedProbeB = 2;
  await earlierSecond.click();
  await retryPage.waitFor();
  assert.deepEqual(seen.splice(0), [['b.invalid', 2]]);
  failedProbeB = 0;
  await retryPage.click();
  await range(26, 45, 45);
  assert.deepEqual(seen, [
    ['b.invalid', 2],
    ['b.invalid', 1],
  ]);
  await recoverFourth.waitFor();
  capB = 50;
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'true'));
  // One retry action for the failed infinite batch. Preserve an unaffected viewer.
  await chooseFilters(1, 1);
  b = 261;
  await p.goto(search);
  await range(1, 100, 522);
  await more.dispatchEvent('click');
  await range(1, 200, 522);
  failDestination = true;
  await more.dispatchEvent('click');
  await more.filter({ hasText: 'Retry' }).waitFor();
  assert.equal(await p.getByRole('button', { name: /Retry/ }).count(), 1);
  failDestination = false;
  await more.dispatchEvent('click');
  await range(1, 300, 522);
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'false'));
  await p.goto(search);
  await range(1, 100, 522);
  await p.locator('[data-gallery-image="https://a.invalid_1"] a').first().click();
  await p.locator('.viewer-toolbar').waitFor();
  const viewerUrl = p.url();
  seen.length = 0;
  await updateOther(1, 2);
  await p.waitForTimeout(350);
  assert.equal(p.url(), viewerUrl);
  await p.locator('[title="Next (Right Arrow)"]').click();
  await p.waitForURL(/a\.invalid\/images\/2(?:\?|$)/);
  await p.locator('[title="Back to Gallery"]').click();
  await range(1, 50, 261);
  assert.deepEqual(seen, []);
  await p.locator('[data-gallery-image="https://a.invalid_1"] a').first().click();
  await p.locator('.viewer-toolbar').waitFor();
  await updateOther(2, 2);
  await pageRefresh.waitFor();
  assert.equal(await cards.count(), 0);
  assert.deepEqual(seen, []);
  await filterTab.close();
  filterIds = false;
  await chooseFilters(1, 1);
  a = 161;

  // Resuming after exhaustion must offer the first page containing missed results.
  for (const mode of ['pages', 'infinite', 'viewer']) {
    b = 2;
    await p.evaluate(
      (value) => (localStorage.app_infiniteScroll = String(value)),
      mode === 'infinite',
    );
    await p.goto(search);
    await range(1, 52, 163);
    if (mode === 'infinite') {
      // Avoid scrolling the observer into view while testing the manual control.
      await more.dispatchEvent('click');
      await range(1, 102, 163);
    } else {
      await jump(2);
      await range(53, 102, 163);
    }
    if (mode === 'viewer') {
      await cards.last().locator('a').first().click();
      await p.locator('.viewer-toolbar').waitFor();
    }
    await expire();
    b = 120;
    seen.length = 0;
    if (mode === 'viewer') {
      await p.locator('[title="Next (Right Arrow)"]').click();
      await p
        .getByText(/Back to Gallery.*Refresh/)
        .first()
        .waitFor();
      await p.locator('.modal.show .modal-footer .btn-primary').last().click();
      await p.locator('[title="Back to Gallery"]').click();
    } else if (mode === 'infinite') await more.dispatchEvent('click');
    else await jump(3);
    const update = mode === 'infinite' ? more.filter({ hasText: 'Refresh' }) : pageRefresh;
    await update.waitFor();
    await range(mode === 'infinite' ? 1 : 53, 102, 163);
    assert.deepEqual(
      seen.filter(([host]) => host === 'b.invalid'),
      [
        ['b.invalid', 3],
        ['b.invalid', 1],
      ],
    );
    await update.click();
    await range(1, 100, 281);
    assert.equal(new URL(p.url()).searchParams.get('page'), '1');
    assert.equal(await p.locator('[data-gallery-image="https://b.invalid_3"]').count(), 1);
  }
  b = 2;
  // Expired, previously exhausted boards may fail on either auxiliary request.
  a = 161;
  for (const probe of [1, 2]) {
    capB = probe === 1 ? 50 : 20;
    b = probe === 1 ? 2 : 35;
    await p.goto(search);
    await range(1, 50 + Math.min(capB, b), a + b);
    await jump(2);
    await range(51 + Math.min(capB, b), 100 + b, a + b);
    await expire();
    seen.length = 0;
    failedProbeB = probe;
    await jump(3);
    await range(101 + b, 150 + b, a + b);
    assert.ok(seen.some(([host, n]) => host === 'b.invalid' && n === probe));
    assert.equal(await retryPage.count(), 0);
    failedProbeB = 0;
    seen.length = 0;
    await jump(4);
    await range(151 + b, a + b, a + b);
    assert.ok(seen.some(([host]) => host === 'b.invalid'));
  }
  capB = 50;
  b = 2;
  for (const change of ['total', 'invalid']) {
    await p.goto(search);
    await range(1, 52, 163);
    await expire();
    failedProbeB = 1;
    invalidProbeB = change === 'invalid';
    if (change === 'total') b = 3;
    await jump(3);
    await retryPage.waitFor();
    failedProbeB = 0;
    invalidProbeB = false;
    await retryPage.click();
    await range(101 + b, 150 + b, a + b);
    b = 2;
  }
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'true'));
  await p.goto(search);
  await range(1, 52, 163);
  await more.click();
  await range(1, 102, 163);
  await expire();
  failedProbeB = 1;
  await more.click();
  await range(1, 152, 163);
  assert.equal(await retryPage.count(), 0);
  failedProbeB = 0;
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'false'));

  // An empty deep link cannot establish the last page of a silently capped board.
  const pageUrl = (n) => search.replace('page=1', 'page=' + n);
  a = 50;
  cap = 20;
  await p.goto(pageUrl(4));
  await range(43, 52, 52);
  assert.equal(new URL(p.url()).searchParams.get('page'), '3');
  b = 251;
  await p.goto(pageUrl(4));
  await range(201, 250, 301);
  seen.length = 0;
  await jump(3);
  await range(141, 200, 301);
  assert.ok(seen.some(([host, n]) => host === 'a.invalid' && n === 3));
  const keys = () => cards.evaluateAll((rows) => rows.map((row) => row.dataset.galleryImage));
  const reverseKeys = await keys();
  assert.deepEqual(
    reverseKeys.filter((key) => key.includes('a.invalid')),
    Array.from({ length: 10 }, (_, i) => 'https://a.invalid_' + (41 + i)),
  );
  await p.reload();
  await range(141, 200, 301);
  assert.deepEqual(await keys(), reverseKeys);
  await jump(4);
  await range(201, 250, 301);
  seen.length = 0;
  await jump(5);
  await range(251, 300, 301);
  assert.deepEqual(seen, [
    ['b.invalid', 5],
    ['b.invalid', 4],
  ]);

  // A failed first-page probe leaves the boundary unknown until retry.
  b = 2;
  failProbe = true;
  await p.goto(pageUrl(4));
  await retryPage.waitFor();
  failProbe = false;
  await retryPage.click();
  await range(43, 52, 52);

  // Swapping two page sizes leaves the combined offset unchanged.
  a = b = 251;
  cap = 25;
  await p.goto(pageUrl(3));
  await range(151, 225, 502);
  await cards.last().locator('a').first().click();
  await p.locator('.viewer-toolbar').waitFor();
  const imageUrl = p.url();
  cap = 50;
  capB = 25;
  await p.locator('[title="Next (Right Arrow)"]').click();
  await p
    .getByText(/Back to Gallery.*Refresh/)
    .first()
    .waitFor();
  assert.equal(p.url(), imageUrl);
  await p.locator('.modal.show .modal-footer .btn-primary').last().click();
  await p.locator('[title="Back to Gallery"]').click();
  await range(151, 225, 502);
  await p
    .getByRole('button', { name: /Refresh/ })
    .first()
    .click();
  await p.locator('[data-gallery-image="https://a.invalid_101"]').first().waitFor();
  await range(151, 225, 502);
  await cards.last().locator('a').first().click();
  await p.locator('[title="Next (Right Arrow)"]').click();
  await p.waitForURL(/b\.invalid\/images\/76(?:[?#]|$)/);
  await p.locator('[title="Back to Gallery"]').click();
  await range(226, 300, 502);

  await p.evaluate(() => (localStorage.app_infiniteScroll = 'true'));
  cap = 25;
  capB = 50;
  await p.goto(pageUrl(3));
  await range(151, 225, 502);
  const original = await keys();
  cap = 50;
  capB = 25;
  await more.click();
  await more.filter({ hasText: 'Refresh' }).waitFor();
  await range(151, 225, 502);
  assert.deepEqual(await keys(), original);
  assert.equal(new URL(p.url()).searchParams.get('page'), '3');
  await more.click();
  await range(151, 225, 502);
  await more.filter({ hasText: 'Next' }).click();
  await range(151, 300, 502);
  const refreshed = await keys();
  for (const [origin, start, count] of [
    ['a', 101, 100],
    ['b', 51, 50],
  ]) {
    assert.deepEqual(
      refreshed.filter((key) => key.includes(origin + '.invalid')),
      Array.from({ length: count }, (_, i) => 'https://' + origin + '.invalid_' + (start + i)),
    );
  }
  capB = 50;
  a = 161;
  b = 2;
  await p.goto(search);
  await range(1, 52, 163);
  empty = true;
  await more.click();
  await more.filter({ hasText: 'Retry' }).waitFor();
  await range(1, 52, 163);
  assert.equal(p.url(), search);
  empty = false;
  corrupt = 'duplicate';
  await more.click();
  await more.filter({ hasText: 'Retry' }).waitFor();
  await range(1, 52, 163);
  corrupt = 'overlap';
  await more.click();
  await more.filter({ hasText: 'Refresh' }).waitFor();
  await range(1, 52, 163);
  corrupt = '';
  await more.click();
  await range(1, 52, 163);
  await more.click();
  await range(1, 102, 163);
  a = 10;
  await more.click();
  await more.filter({ hasText: 'Refresh' }).waitFor();
  await range(1, 102, 163);
  await more.click();
  await range(1, 12, 12);
  a = 161;
  await p.goto(search);
  await range(1, 52, 163);
  cap = 25;
  await more.click();
  await more.filter({ hasText: 'Refresh' }).waitFor();
  await range(1, 52, 163);
  await more.click();
  await range(1, 27, 163);
  await more.click();
  await range(1, 52, 163);

  a = 75;
  await p.goto(search);
  await range(1, 27, 77);
  cap = 50;
  await more.click();
  await more.filter({ hasText: 'Refresh' }).waitFor();
  await range(1, 27, 77);
  assert.equal(p.url(), search);
  await more.click();
  await range(1, 52, 77);
  await more.click();
  await range(1, 77, 77);
  assert.equal(
    await p.locator('.gallery-grid [data-gallery-image="https://a.invalid_26"]').count(),
    1,
  );
  a = 161;

  // Expire an individual cached page without expiring its board total.
  cap = 50;
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'false'));
  await p.goto(search);
  await range(1, 52, 163);
  await jump(2);
  await range(53, 102, 163);
  await p.evaluate(async () => {
    const { dbConnection } = await import(
      performance.getEntriesByType('resource').find((e) => e.name.includes('/src/db/connection.js'))
        .name
    );
    await dbConnection.update({
      in: 'GalleryPages',
      set: { updatedAt: 1 },
      where: { booruUrl: 'https://a.invalid' },
    });
  });
  seen.length = 0;
  await jump(1);
  await range(1, 52, 163);
  assert.deepEqual(seen, [
    ['a.invalid', 1],
    ['a.invalid', 2],
  ]);

  // A deletion while the viewer is open must not mix the new total with old cards.
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'true'));
  await p.reload();
  await range(1, 52, 163);
  await cards.nth(12).locator('a').first().click();
  await p.locator('.viewer-toolbar').waitFor();
  a = 10;
  await p.locator('[title="Back to Gallery"]').click();
  await more.filter({ hasText: 'Next' }).evaluate((button) => button.click());
  await more.filter({ hasText: 'Refresh' }).waitFor();
  await range(1, 52, 163);
  await more.click();
  await range(1, 12, 12);

  // A different tab edits favorites after the gallery has cached their order.
  const other = await p.context().newPage();
  await other.goto(base + '/settings');
  await other.waitForFunction(async () => {
    const name = performance
      .getEntriesByType('resource')
      .find((e) => e.name.includes('/src/db/connection.js'))?.name;
    return name && (await import(name)).getDbConnStatus() === 2;
  });
  const replaceFavorites = async (count) =>
    other.evaluate(
      async (rows) => {
        const moduleUrl = (path) =>
          performance.getEntriesByType('resource').find((e) => e.name.includes(path)).name;
        const { parseImageData } = await import(moduleUrl('/src/services/api/Images.js'));
        const { clearLocalFaves, importLocalFaves, exportLocalFaves } = await import(
          moduleUrl('/src/services/api/LocalFaves.js')
        );
        await clearLocalFaves();
        await importLocalFaves(rows.map((row) => parseImageData('https://a.invalid', row)));
        return (await exportLocalFaves()).length;
      },
      Array.from({ length: count }, (_, i) => image(i + 1)),
    );
  assert.equal(await replaceFavorites(60), 60);
  await p.bringToFront();
  await p.goto(search + '&mode=local_fav');
  await range(1, 50, 60).catch(async (error) => {
    error.message +=
      ' URL ' +
      p.url() +
      ' cards ' +
      (await cards.count()) +
      ' state ' +
      (await p.locator('body').innerText()).slice(0, 350);
    throw error;
  });
  assert.equal(await replaceFavorites(7), 7);
  await more.click();
  await more.filter({ hasText: 'Refresh' }).waitFor();
  await range(1, 50, 60);
  await more.click();
  await range(1, 7, 7);

  await p.goto(base + '/settings');
  await p.getByRole('button', { name: 'Filters', exact: true }).first().click();
  for (const [index, list] of ['system', 'user'].entries()) {
    const choice = (n) =>
      p
        .getByText(list + 'Choice' + n)
        .first()
        .waitFor();
    const next = p.getByRole('button', { name: 'Next', exact: true }).nth(index);
    const prev = p.getByRole('button', { name: 'Prev', exact: true }).nth(index);
    await choice(1);
    totals[list] = 5;
    filterLimits[list] = 3;
    await next.click();
    await choice(3);
    await choice(1);
    assert.ok(await prev.isDisabled());
    await next.click();
    await choice(4);
    await choice(5);
    assert.ok(await next.isDisabled());
    filterLimits[list] = 2;
    await prev.click();
    await choice(3);
    await prev.click();
    await choice(1);
    totals[list] = 6;
    failing = list;
    await next.click();
    const retry = p.getByRole('button', { name: 'Retry', exact: true }).first();
    await retry.waitFor();
    await choice(1);
    failing = '';
    await retry.click();
    await choice(3);
    await next.click();
    await choice(5);
    assert.ok(await next.isDisabled());
    totals[list] = 3;
    await prev.click();
    await choice(3);
    await prev.click();
    await choice(1);
    filterLimits[list] = 1;
    await next.click();
    await p
      .getByText(list + 'Choice1')
      .first()
      .waitFor({ state: 'hidden' });
    await choice(3);
    assert.ok(await next.isDisabled());
    await prev.click();
    await choice(2);
    assert.ok(await next.isEnabled());
    await next.click();
    await choice(3);
    filterLimits[list] = 2;
    totals[list] = 2;
    await prev.click();
    await choice(1);
    assert.ok(await next.isDisabled());
    assert.ok(await prev.isDisabled());
  }

  for (const list of ['system', 'user']) {
    filterLimits[list] = 3;
    totals[list] = 9;
  }
  await p.reload();
  await p.getByRole('button', { name: 'Filters', exact: true }).first().click();
  for (const [index, list] of ['system', 'user'].entries()) {
    const choice = (n) =>
      p
        .getByText(list + 'Choice' + n)
        .first()
        .waitFor();
    const next = p.getByRole('button', { name: 'Next', exact: true }).nth(index);
    const prev = p.getByRole('button', { name: 'Prev', exact: true }).nth(index);
    await choice(1);
    await next.click();
    await choice(4);
    await next.click();
    await choice(7);
    filterLimits[list] = 2;
    await prev.click();
    await choice(5);
    await choice(6);
    await prev.click();
    await choice(3);
    await choice(4);
  }

  const resetLists = async (size, total) => {
    for (const list of ['system', 'user']) {
      shifted[list] = false;
      filterLimits[list] = size;
      totals[list] = total;
    }
    await p.reload();
    await p.getByRole('button', { name: 'Filters', exact: true }).first().click();
  };
  await resetLists(2, 4);
  for (const [index, list] of ['system', 'user'].entries()) {
    const next = p.getByRole('button', { name: 'Next', exact: true }).nth(index);
    const label = (n) =>
      p
        .locator('label')
        .filter({ hasText: list + 'Choice' + n })
        .first();
    await label(2).click();
    assert.ok(await label(2).locator('input').isChecked(), list + ' before insertion');
    shifted[list] = true;
    totals[list] = 5;
    await next.click();
    await label(99).waitFor();
    assert.equal(await retryPage.count(), 0);
    await next.click();
    await label(3).waitFor();
    assert.ok(await label(2).locator('input').isChecked(), list + ' after insertion');
    await next.click();
    await label(4).waitFor();
    assert.ok(await next.isDisabled());
  }
  await resetLists(3, 12);
  for (const [index, list] of ['system', 'user'].entries()) {
    const next = p.getByRole('button', { name: 'Next', exact: true }).nth(index);
    const choice = (n) => p.getByText(list + 'Choice' + n, { exact: true }).waitFor();
    await choice(1);
    await next.click();
    await choice(4);
    await next.click();
    await choice(7);
    filterLimits[list] = 1;
    for (const n of [10, 11, 12]) {
      await next.click();
      await choice(n);
    }
    assert.ok(await next.isDisabled());
  }
  await resetLists(2, 4);
  await p.getByText('systemChoice1', { exact: true }).waitFor();
  overlapFilter = 'system';
  const nextSystem = p.getByRole('button', { name: 'Next', exact: true }).first();
  await nextSystem.click();
  const refresh = p.locator('.btn-group button').filter({ hasText: 'Refresh' }).first();
  await refresh.waitFor();
  overlapFilter = '';
  await refresh.click();
  await refresh.waitFor({ state: 'hidden' });
  await nextSystem.click();
  await p.getByText('systemChoice3', { exact: true }).waitFor();

  await resetLists(2, 10);
  for (const [index, list] of ['system', 'user'].entries()) {
    const next = p.getByRole('button', { name: 'Next', exact: true }).nth(index);
    const choice = (n) => p.getByText(list + 'Choice' + n, { exact: true });
    await choice(1).waitFor();
    await next.click();
    await choice(3).waitFor();
    await next.click();
    await choice(5).waitFor();
    await choice(6).click();
    distantRepeat = list;
    filterRequests.length = 0;
    await next.click();
    await refresh.waitFor();
    await choice(5).waitFor();
    assert.equal(filterRequests.filter(([k, n]) => k === list && n === 2).length, 1);
    distantRepeat = '';
    await refresh.click();
    await choice(1).waitFor();
    await next.click();
    await choice(3).waitFor();
    await next.click();
    await choice(5).waitFor();
    assert.ok(await choice(6).locator('xpath=ancestor::label/input').isChecked());
    filterRequests.length = 0;
    await next.click();
    await choice(7).waitFor();
    assert.deepEqual(filterRequests, [
      [list, 4],
      [list, 3],
    ]);
  }
  await resetLists(2, 10);
  for (const [index, list] of ['system', 'user'].entries()) {
    const next = p.getByRole('button', { name: 'Next', exact: true }).nth(index);
    const choice = (n) => p.getByText(list + 'Choice' + n, { exact: true });
    await choice(1).waitFor();
    await next.click();
    await choice(3).waitFor();
    await choice(4).click();
    removedFrom = list;
    totals[list] = 9;
    filterRequests.length = 0;
    await next.click();
    await choice(5).waitFor();
    await choice(4).waitFor();
    assert.ok(await choice(4).locator('xpath=ancestor::label/input').isChecked());
    assert.equal(filterRequests.filter(([k, n]) => k === list && n === 2).length, 1);
    await next.click();
    await choice(6).waitFor();
    await choice(7).waitFor();
  }

  removedFrom = '';
  await resetLists(2, 12);
  for (const [index, list] of ['system', 'user'].entries()) {
    const next = p.getByRole('button', { name: 'Next', exact: true }).nth(index);
    const choice = (n) => p.getByText(list + 'Choice' + n, { exact: true });
    await choice(1).waitFor();
    await next.click();
    await choice(3).waitFor();
    await next.click();
    await choice(5).waitFor();
    totals[list] = 13;
    await next.click();
    await choice(7).waitFor();
    await choice(8).click();
    repeatAfterGrowth = list;
    filterRequests.length = 0;
    await next.click();
    await refresh.waitFor();
    assert.equal(filterRequests.filter(([k, n]) => k === list && n === 2).length, 1);
    assert.ok(await choice(8).locator('xpath=ancestor::label/input').isChecked());
    repeatAfterGrowth = '';
    await refresh.click();
    await choice(1).waitFor();
    for (const n of [3, 5, 7, 9]) {
      await next.click();
      await choice(n).waitFor();
    }
  }

  // Removing 3 and adding an item at the end leaves the total unchanged.
  for (const scenario of ['warm', 'expired', 'resize']) {
    removedFrom = '';
    await resetLists(2, 13);
    for (const [index, list] of ['system', 'user'].entries()) {
      const next = p.getByRole('button', { name: 'Next', exact: true }).nth(index);
      const choice = (n) => p.getByText(list + 'Choice' + n, { exact: true });
      await choice(1).waitFor();
      await next.click();
      await choice(3).waitFor();
      await choice(4).click();
      if (scenario === 'expired') await expire();
      if (scenario === 'resize') {
        totals[list] = 12;
        filterLimits[list] = 1;
      }
      removedFrom = list;
      filterRequests.length = 0;
      await next.click();
      await choice(5).waitFor();
      if (scenario === 'resize') {
        await next.click();
        await choice(6).waitFor();
        await p.getByRole('button', { name: 'Prev', exact: true }).nth(index).click();
        await choice(5).waitFor();
        continue;
      }
      assert.equal(filterRequests.filter(([k, n]) => k === list && n === 2).length, 1);
      assert.ok(await choice(4).locator('xpath=ancestor::label/input').isChecked());
      await next.click();
      await choice(6).waitFor();
      await choice(7).waitFor();
    }
  }
  removedFrom = '';
  await resetLists(2, 6);
  for (const [index, list] of ['system', 'user'].entries()) {
    const next = p.getByRole('button', { name: 'Next', exact: true }).nth(index);
    const choice = (n) => p.getByText(list + 'Choice' + n, { exact: true });
    await choice(1).waitFor();
    for (const value of [3.5, -3, 0, Number.MAX_SAFE_INTEGER + 1]) {
      invalidFilter = value;
      await next.click();
      await retryPage.waitFor();
      await choice(1).waitFor();
      assert.equal(await choice(3).count(), 0);
      invalidFilter = undefined;
      await retryPage.click();
      await choice(3).waitFor();
      await p.getByRole('button', { name: 'Prev', exact: true }).nth(index).click();
      await choice(1).waitFor();
    }
  }
  a = 161;
  b = 2;
  await p.evaluate(() => (localStorage.app_infiniteScroll = 'false'));
  for (const raw of ['{', JSON.stringify({ 'https://a.invalid': -3, 'https://b.invalid': 7 })]) {
    await p.evaluate((value) => localStorage.setItem('app_booruFilters', value), raw);
    sentFilters.length = 0;
    await p.goto(search);
    await range(1, 52, 163);
    const expected = { 'https://a.invalid': 1, 'https://b.invalid': raw === '{' ? 1 : 7 };
    assert.deepEqual(
      await p.evaluate(async () =>
        (await import('/src/storage.js')).storage.record('app_booruFilters'),
      ),
      expected,
    );
    assert.equal(sentFilters.length, 2);
    for (const [host, id] of sentFilters) assert.equal(id, String(expected['https://' + host]));
  }
  // Two boards recover together while the third stays cached.
  await p.evaluate(async () => {
    const { addAccount } = await import(
      performance
        .getEntriesByType('resource')
        .find((e) => e.name.includes('/src/services/api/System.js')).name
    );
    await addAccount('https://c.invalid', '');
    localStorage.app_visibleBoorus = JSON.stringify([
      'https://a.invalid',
      'https://b.invalid',
      'https://c.invalid',
    ]);
    localStorage.app_booruFilters = JSON.stringify({
      'https://a.invalid': 1,
      'https://b.invalid': 1,
      'https://c.invalid': 1,
    });
  });
  b = 120;
  await p.goto(search);
  await range(1, 150, 401);
  await jump(2);
  await range(151, 300, 401);
  failDestination = true;
  failedProbeB = 3;
  invalidProbeB = true;
  await jump(3);
  await retryPage.waitFor();
  await range(101, 120, 120);
  failDestination = false;
  failedProbeB = 0;
  seen.length = 0;
  await retryPage.click();
  await range(301, 390, 401);
  assert.deepEqual(
    seen.filter(([host]) => host === 'a.invalid').map(([, n]) => n),
    [3, 2],
  );
  assert.deepEqual(
    seen.filter(([host]) => host === 'b.invalid').map(([, n]) => n),
    [3, 1, 2],
  );
  assert.equal(seen.length, 5);
  // A shorter compatible board contributes to the offset without another request.
  a = 261;
  b = 45;
  capB = 25;
  await p.goto(search);
  await range(1, 120, 351);
  await jump(2);
  await range(121, 190, 351);
  await jump(4);
  await range(241, 290, 351);
  const thirdTab = await context.newPage();
  await thirdTab.goto(base + '/robots.txt');
  seen.length = 0;
  await thirdTab.evaluate(
    () =>
      (localStorage.app_booruFilters = JSON.stringify({
        'https://a.invalid': 2,
        'https://b.invalid': 1,
        'https://c.invalid': 1,
      })),
  );
  await p.getByRole('button', { name: /Previous.*Page.*2/ }).click();
  await range(71, 90, 90);
  assert.deepEqual(seen, []);
  await recoverFourth.waitFor();
  await thirdTab.close();
});

test('Home shares concurrent loads and relays expiry and thumbnail recovery to another tab', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const context = await browser.newContext({ locale: 'en-US' });
  const p = await context.newPage();
  p.setDefaultTimeout(12000);
  let featuredRequests = 0,
    trendingRequests = 0;

  await context.route('https://*.invalid/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.includes('featured')) {
      featuredRequests++;
      return r.fulfill({ json: { image: image(77 + featuredRequests), interactions: [] } });
    }
    if (u.searchParams.get('sf') === 'wilson_score') trendingRequests++;
    return r.fulfill({ json: { total: 1, images: [image(1)], interactions: [] } });
  });
  await setupBoards(p, ['https://a.invalid']);
  const key = 'app_homeHighlights:https://a.invalid';
  async function visit() {
    await p.reload();
    await p.waitForSelector('.featured-images img', { state: 'attached' });
    return p.evaluate(async (k) => (await import('/src/storage.js')).storage.record(k), key);
  }
  const start = Date.now();
  const peer = await context.newPage();
  peer.setDefaultTimeout(12000);
  // Exercise worker delivery independently of the storage event fallback.
  await peer.addInitScript(() =>
    window.addEventListener(
      'storage',
      (event) => {
        if (event.key?.startsWith('app_homeHighlights:')) event.stopImmediatePropagation();
      },
      true,
    ),
  );
  const featured = (id) => '.featured-images [data-gallery-image="https://a.invalid_' + id + '"]';
  const [data] = await Promise.all([visit(), peer.goto(base)]);
  await peer.waitForSelector(featured(78), { state: 'attached' });
  await peer.waitForFunction(() => navigator.serviceWorker.controller);
  assert(data.expires >= start + 60000 && data.expires <= Date.now() + 300000);
  assert(!JSON.stringify(data).includes('synthetic'));
  assert.deepEqual(await visit(), data);
  assert.deepEqual([featuredRequests, trendingRequests], [1, 1]);
  await p.evaluate(
    (k) => (localStorage[k] = JSON.stringify({ ...JSON.parse(localStorage[k]), expires: 1 })),
    key,
  );
  await visit();
  await peer.waitForSelector(featured(79), { state: 'attached' });
  assert.deepEqual([featuredRequests, trendingRequests], [2, 2]);
  await p.evaluate((k) => {
    const data = JSON.parse(localStorage[k]);
    data.trending[0].representations.thumb = 'data:image/png;base64,AAAA';
    localStorage[k] = JSON.stringify(data);
  }, key);
  await p.reload();
  await p.waitForFunction(
    (k) =>
      localStorage[k] &&
      JSON.parse(localStorage[k]).trending[0].representations.thumb.startsWith('data:image/gif'),
    key,
  );
  await peer.waitForSelector(featured(80), { state: 'attached' });
  assert.deepEqual([featuredRequests, trendingRequests], [3, 3]);
});

test('anonymous tag lists persist and only expand on their own board', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const p = await browser.newPage({ locale: 'en-US' });
  p.setDefaultTimeout(8000);
  const requests = [];
  await p.route('https://*.invalid/**', (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.includes('filters/')) return route.fulfill({ json: { total: 0, filters: [] } });
    if (u.pathname.includes('search/images')) requests.push([u.hostname, u.searchParams.get('q')]);
    return route.fulfill({ json: { total: 0, images: [], interactions: [] } });
  });
  await setupBoards(p, ['https://a.invalid', 'https://b.invalid', 'https://c.invalid']);
  async function open(expected) {
    await p.goto(base + '/settings');
    await p.getByText('Filters', { exact: true }).first().click();
    const active = p
      .locator('button.list-group-item.active:visible')
      .filter({ hasText: '.invalid' });
    assert.ok((await active.innerText()).includes(expected));
  }
  await open('a.invalid');
  assert.equal(await p.locator('textarea:visible').count(), 0);
  const selectSecond = () =>
    p.locator('button.list-group-item:visible').filter({ hasText: 'b.invalid' }).first().click();
  await selectSecond();
  await open('b.invalid');
  await p.evaluate(() => {
    localStorage.app_filterBoard = localStorage.app_filterBoard.replace(
      'b.invalid',
      'removed.invalid',
    );
  });
  await open('a.invalid');
  await selectSecond();
  await p.evaluate(() => {
    localStorage.app_filterBoard = 'malformed';
  });
  await open('a.invalid');
  await selectSecond();
  const hidden = p.getByLabel('Excluded tags');
  const toggle = p.getByRole('switch', { name: 'Modern tag editor' });
  assert.ok(await toggle.isChecked());
  await hidden.fill('rain, fog\nrain, snow');
  await hidden.press('Enter');
  assert.equal(await p.getByRole('button', { name: 'Remove rain' }).count(), 1);
  await p.getByRole('button', { name: 'Remove snow' }).click();
  await p.getByLabel('Watched List').fill('blue sky');
  await toggle.click();
  assert.equal(await hidden.inputValue(), 'rain, fog');
  assert.equal(await p.getByLabel('Watched List').inputValue(), 'blue sky');
  await p.getByLabel('Watched List').fill('blue sky, sun');
  const download = p.waitForEvent('download');
  await p.getByRole('button', { name: 'Export JSON' }).click();
  const path = await (await download).path();
  assert.deepEqual(JSON.parse(require('node:fs').readFileSync(path, 'utf8')), {
    hidden: 'rain, fog',
    watched: 'blue sky, sun',
  });
  await hidden.fill('');
  await p.getByLabel('Watched List').fill('');
  const picker = p.waitForEvent('filechooser');
  await p.getByRole('button', { name: 'Import JSON' }).click();
  await (await picker).setFiles(path);
  await p.waitForFunction(() =>
    Array.from(document.querySelectorAll('textarea')).some((field) => field.value === 'rain, fog'),
  );
  assert.equal(await p.getByLabel('Watched List').inputValue(), 'blue sky, sun');
  assert.equal(await p.evaluate(() => localStorage.app_anonymousTags), undefined);
  await p.getByText('Save Changes', { exact: true }).click();
  await p.waitForFunction(() => !!localStorage.app_anonymousTags);
  await open('b.invalid');
  assert.equal(await toggle.isChecked(), false);
  assert.equal(await hidden.inputValue(), 'rain, fog');
  requests.length = 0;
  await p.goto(base + '/search?q=my%3Awatched');
  await p.waitForFunction(
    () =>
      performance.getEntriesByType('resource').filter((e) => e.name.includes('/search/images'))
        .length >= 2,
  );
  assert.deepEqual(requests.sort(), [
    ['a.invalid', 'my:watched'],
    ['b.invalid', '(blue sky OR sun), -rain, -fog'],
  ]);
});
