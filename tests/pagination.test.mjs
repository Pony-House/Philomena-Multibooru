import test from 'node:test';
import assert from 'node:assert/strict';
import {
  confirmedSize,
  confirmNeighbors,
  confirmedNeighbors,
  validImageIds,
  overlapsVisited,
  pageHistory,
  rememberPage,
  matchesPage,
  conflictingPages,
  invalidateCacheEntries,
  adjacentAction,
  boardRanges,
  visibleBoundary,
  pageTransition,
  pendingTransition,
  incompletePages,
  recordIncomplete,
  recoveryBoundaries,
  recoveredGap,
  forgetBoard,
  pruneGallery,
  nextIncomplete,
  previousDestination,
  availableOrigins,
  changedDestination,
  continuousBoards,
  resumedBoardPage,
  needsSizeCheck,
  filterDestination,
  boardProgress,
  expectedCount,
  pageSession,
  pageLifetime,
  imageKey,
  orderImages,
  pageBounds,
  parsePage,
} from '../src/services/api/pagination.js';

test('URL pages must be positive decimal integers', () => {
  for (const value of [null, '', '0', '-2', '3foo', '1.5', '1e3', '9007199254740992'])
    assert.equal(parsePage(value), 1);
  assert.equal(parsePage('23'), 23);
});

test('a direct jump accounts for exhausted boards without reading earlier pages', () => {
  assert.deepEqual(pageBounds([1000, 100], 11, 50), {
    totalCount: 1100,
    totalPages: 20,
    offset: 600,
  });
  assert.deepEqual(pageBounds([161, 2], 4, 50), { totalCount: 163, totalPages: 4, offset: 152 });
  assert.equal(pageBounds([1000, 0], 1, 50).totalPages, 20);
  assert.equal(pageBounds([], 1, 50).totalPages, 1);
});

test('page offsets cover the union exactly once across gallery and recommendation batches', () => {
  for (const size of [4, 20, 50]) {
    for (const totals of [[0], [1], [50], [51], [99, 100], [0, 21, 309], [1, 5000, 2]]) {
      const { totalPages, totalCount } = pageBounds(totals, 1, size);
      let count = 0;
      for (let page = 1; page <= totalPages; page++) {
        assert.equal(pageBounds(totals, page, size).offset, count);
        const batch = totals.reduce(
          (sum, total) => sum + Math.max(0, Math.min(size, total - (page - 1) * size)),
          0,
        );
        if (totalCount) assert.ok(batch > 0);
        count += batch;
      }
      assert.equal(count, totalCount);
    }
  }
});

test('board keys distinguish equal IDs and break sort ties deterministically', () => {
  const a = {
    id: 1,
    booruUrl: 'https://a.invalid',
    createdAt: 1,
    upvotes: 9,
    downvotes: 1,
    wilsonScore: 0.1,
  };
  const b = { ...a, booruUrl: 'https://b.invalid', score: 4, wilsonScore: 0.9 };
  assert.notEqual(imageKey(a), imageKey(b));
  const rows = [b, a];
  orderImages(rows, 'score', 'desc');
  assert.equal(rows[0], a);
  orderImages(rows, 'wilson_score', 'desc');
  assert.equal(rows[0], b);
  orderImages(rows, 'created_at', 'asc');
  assert.equal(rows[0], a);
});

test('mixed board limits preserve the final page and the actual range', () => {
  assert.deepEqual(pageBounds([161, 2], 4, [25, 50]), {
    offset: 77,
    totalCount: 163,
    totalPages: 7,
  });
  assert.equal(pageBounds([161, 2], 7, [25, 50]).offset, 152);
  assert.equal(pageBounds([161, 100], 3, [25, 50]).offset, 150);
});

test('confirm a smaller batch only from two consistent pages', () => {
  const batch = (start, length, total = 161) => ({
    total,
    images: Array.from({ length }, (_, i) => ({ id: i + start })),
  });
  assert.equal(confirmedSize(50, batch(1, 25), batch(26, 25)), 25);
  assert.equal(confirmedSize(50, batch(1, 25, 33), batch(26, 8, 33)), 25);
  assert.equal(confirmedSize(50, batch(1, 25), batch(51, 50)), 50);
  assert.equal(confirmedSize(50, batch(1, 25), batch(1, 25)), 50);
  assert.equal(confirmedSize(50, batch(1, 25), batch(26, 25, 170)), 50);
  assert.equal(confirmedSize(50, batch(1, 0), batch(1, 0)), 50);
});

test('expired totals always revalidate, retaining only an exhausted fallback for the same search', () => {
  const session = pageSession();
  const state = {
    identity: 'tag',
    size: 50,
    total: 2,
    expires: pageLifetime,
    visited: new Map([[1, { ids: new Set([1, 2]), stored: true }]]),
  };
  session.set('board', state);
  assert.equal(boardProgress(session, 'board', 'tag', 2, pageLifetime - 1).known, state);
  const expired = boardProgress(session, 'board', 'tag', 2, pageLifetime);
  assert.equal(expired.known, undefined);
  assert.equal(expired.fallback, state);
  assert.equal(boardProgress(session, 'board', 'tag', 1, pageLifetime).fallback, undefined);
  assert.equal(boardProgress(session, 'board', 'other', 2, pageLifetime).fallback, undefined);
  state.total = 85;
  assert.equal(boardProgress(session, 'board', 'tag', 2, pageLifetime).fallback, undefined);
});

test('distinguish missing batches from exhaustion and partial final pages', () => {
  assert.equal(expectedCount(161, 2, 50), 50);
  assert.equal(expectedCount(161, 4, 50), 11);
  assert.equal(expectedCount(161, 5, 50), 0);
  assert.equal(expectedCount(161, 7, 25), 11);
  assert.equal(expectedCount(0, 1, 50), 0);
});

test('do not mix incompatible totals or offsets with an accumulated range', () => {
  const loaded = { offset: 0, count: 52, total: 163 };
  const action = (offset, count, totalCount) =>
    adjacentAction(loaded, { offset, totalCount, images: Array(count) }, false);
  assert.equal(action(52, 0, 163), 'retry');
  assert.equal(action(77, 0, 77), 'refresh');
  assert.equal(action(52, 50, 163), 'merge');
  assert.equal(action(52, 50, 165), 'merge');
  assert.equal(action(12, 0, 12), 'refresh');
  assert.equal(action(52, 10, 62), 'refresh');
  assert.equal(action(27, 25, 163), 'refresh');
  assert.equal(action(102, 50, 246), 'refresh');
  assert.equal(action(52, 112, 163), 'retry');
});

test('only contiguous pages can be prepended to a direct jump', () => {
  const current = { offset: 102, count: 50, total: 163 };
  assert.equal(
    adjacentAction(current, { offset: 52, images: Array(50), totalCount: 163 }, true),
    'merge',
  );
  assert.equal(
    adjacentAction(current, { offset: 52, images: Array(49), totalCount: 163 }, true),
    'refresh',
  );
});

test('one board must supply unique nonnegative integer image IDs, including size probes', () => {
  assert.ok(validImageIds([]));
  assert.ok(validImageIds([{ id: 1 }, { id: 0 }]));
  assert.equal(validImageIds([{ id: 0 }, { id: 0 }]), false);
  assert.ok(validImageIds([{ id: 1 }, { id: 2 }]));
  for (const row of [
    null,
    {},
    ...[-1, 1.5, '2', Number.MAX_SAFE_INTEGER + 1, 1].map((id) => ({ id })),
  ]) {
    assert.equal(validImageIds([{ id: 1 }, row]), false);
  }
  const first = { total: 4, images: [{ id: 1 }, { id: 2 }] };
  const duplicate = { total: 4, images: [{ id: 3 }, { id: 3 }] };
  assert.equal(confirmedSize(50, first, duplicate), 50);
  assert.equal(confirmedSize(50, duplicate, first), 50);
});

test('check distant visits in either direction without rejecting the same page', () => {
  const board = {
    identity: 'tag',
    total: 200,
    size: 50,
    expires: pageLifetime,
    visited: new Map([
      [1, { ids: new Set([1, 2]), stored: false }],
      [4, { ids: new Set([151, 152]), stored: true }],
    ]),
  };
  assert.ok(overlapsVisited(board, 4, [{ id: 2 }]));
  assert.ok(overlapsVisited(board, 1, [{ id: 151 }]));
  assert.equal(overlapsVisited(board, 1, [{ id: 1 }]), false);
  assert.equal(overlapsVisited(board, 2, [{ id: 55 }]), false);
  assert.equal(overlapsVisited(undefined, 4, [{ id: 2 }]), false);
});

test('probe a full batch when a larger limit could leave exactly that remainder', () => {
  assert.ok(needsSizeCheck(75, 2, 25, 25, 50));
  assert.ok(needsSizeCheck(125, 3, 25, 25, 50));
  assert.ok(needsSizeCheck(5, 2, 2, 2));
  assert.ok(needsSizeCheck(75, 2, 25, 50, 50));
  assert.equal(needsSizeCheck(161, 2, 50, 50, 50), false);
  assert.equal(needsSizeCheck(124, 3, 25, 25, 50), false);
  assert.equal(needsSizeCheck(75, 3, 25, 25, 50), false);
  assert.equal(needsSizeCheck(50, 1, 50, 50, 50), false);
  assert.equal(needsSizeCheck(0, 2, 0, 25, 50), false);
});

test('validate each board at both boundaries even when the combined offset matches', () => {
  const accounts = [{ booruUrl: 'a' }, { booruUrl: 'b' }];
  const batch = (page, sizes) =>
    boardRanges(
      accounts,
      sizes.map((size) => ({ size, total: 251, images: Array(size) })),
      page,
    );
  const third = batch(3, [25, 50]);
  const fourth = batch(4, [25, 50]);
  const swapped = batch(4, [50, 25]);
  assert.equal(continuousBoards(third, fourth, false), true);
  assert.equal(continuousBoards(fourth, third, true), true);
  assert.equal(continuousBoards(third, swapped, false), false);
  assert.equal(continuousBoards(swapped, third, true), false);
  assert.equal(continuousBoards(third, batch(5, [25, 50]), false), false);
  const exhausted = boardRanges(accounts, [{ size: 25, total: 2, images: [] }], 3);
  assert.deepEqual(exhausted.get('a'), { start: 2, end: 2, total: 2, size: 25 });
  assert.equal(continuousBoards(third, exhausted, false), false);
  assert.equal(continuousBoards(exhausted, exhausted, false), true);
});

test('an empty deep page can hide a smaller limit even below the requested size', () => {
  assert.ok(needsSizeCheck(50, 4, 0, 50, 50));
  assert.ok(needsSizeCheck(30, 4, 0, 50, 50));
  assert.equal(needsSizeCheck(1, 4, 0, 50, 50), false);
  assert.equal(needsSizeCheck(0, 4, 0, 50, 50), false);
});

test('fresh filter boundaries track deletions and insertions in both directions', () => {
  assert.equal(filterDestination(2, 2, 3, 1, 12, 2), 4);
  assert.equal(filterDestination(3, 2, 2, 1, 14, 5), 5);
  assert.equal(filterDestination(2, 2, 3, 1, 3, 2), 3);
  assert.equal(filterDestination(2, 2, 1, 1, 3, 0), 1);
});

test('filter navigation follows the adjacent item when limits change', () => {
  assert.equal(filterDestination(3, 3, 4, 1, 12), 10);
  assert.equal(filterDestination(3, 3, 2, 2, 9), 3);
  assert.equal(filterDestination(1, 2, 2, 3, 5), 1);
  assert.equal(filterDestination(4, 3, 5, 2, 7), 4);
  assert.equal(filterDestination(3, 3, 4, 0, 0), 1);
  for (let old = 1; old <= 15; old++)
    for (let size = 1; size <= 15; size++)
      for (let page = 2; page <= 10; page++) {
        for (const dir of [-1, 1]) {
          const anchor = dir === 1 ? page * old : (page - 1) * old - 1;
          const dest = filterDestination(page, old, page + dir, size, 200);
          assert.ok((dest - 1) * size <= anchor && anchor < dest * size);
        }
      }
});

test('size checks cover three million combinations of totals, limits and pages', () => {
  for (let total = 1; total <= 120; total++)
    for (let actual = 1; actual <= 50; actual++)
      for (let old = 1; old <= 50; old++)
        for (let page = 1; page <= 10; page++) {
          const start = Math.min(total, (page - 1) * actual);
          const count = Math.min(total - start, actual);
          if (!needsSizeCheck(total, page, count, old, 50)) {
            assert.equal(start, Math.min(total, (page - 1) * old));
            assert.equal(Math.ceil(total / actual), Math.ceil(total / old));
            assert.equal(count, expectedCount(total, page, old));
          }
        }
});

test('stable board limits allow 22500 transitions in each direction', () => {
  const accounts = [{ booruUrl: 'a' }, { booruUrl: 'b' }];
  for (let a = 1; a <= 50; a++)
    for (let b = 1; b <= 50; b++) {
      const ranges = (page) =>
        boardRanges(
          accounts,
          [117, 51].map((total, i) => {
            const size = i ? b : a;
            return { total, size, images: Array(expectedCount(total, page, size)) };
          }),
          page,
        );
      let previous = ranges(1);
      for (let page = 2; page <= 10; page++) {
        const current = ranges(page);
        assert.ok(continuousBoards(previous, current, false));
        assert.ok(continuousBoards(current, previous, true));
        previous = current;
      }
    }
});

test('probe IDs constrain later pages without granting cache access', () => {
  const history = pageHistory();
  const rows = [{ id: 1 }, { id: 2 }];
  rememberPage(history, 1, rows);
  assert.equal(history.get(1).stored, false);
  assert.deepEqual(conflictingPages(history, 3, [{ id: 2 }]), [1]);
  assert.deepEqual(conflictingPages(history, 1, rows), []);
  rememberPage(history, 1, rows, true);
  rememberPage(history, 1, rows);
  assert.equal(history.get(1).stored, true);
  const reversed = rows.slice().reverse();
  assert.equal(matchesPage(history.get(1).ids, reversed), false);
  rememberPage(history, 1, reversed);
  assert.equal(history.get(1).stored, false);
  assert.deepEqual(conflictingPages(pageHistory(), 2, rows), []);
  rememberPage(history, 1, []);
  assert.equal(history.size, 0);
});
test('history evicts older pages and retains the latest observations', () => {
  const history = pageHistory();
  for (let page = 1; page <= 128; page++) rememberPage(history, page, [{ id: page }]);
  rememberPage(history, 1, [{ id: 1 }]);
  rememberPage(history, 129, [{ id: 129 }]);
  assert.equal(history.size, 128);
  assert.equal(history.has(2), false);
  assert.deepEqual(conflictingPages(history, 200, [{ id: 1 }, { id: 129 }]), [1, 129]);
});

test('rejecting a batch disables cache access but preserves conflict references until expiry', () => {
  const history = pageHistory();
  rememberPage(history, 1, [{ id: 1 }, { id: 2 }], true);
  rememberPage(history, 2, [{ id: 3 }, { id: 4 }], true);
  const session = pageSession();
  session.set('a', { identity: 'tag', total: 8, size: 2, expires: pageLifetime, visited: history });
  for (let attempt = 0; attempt < 3; attempt++) {
    invalidateCacheEntries(history);
    assert.ok([...history.values()].every((entry) => !entry.stored));
    assert.deepEqual(conflictingPages(history, 3, [{ id: 1 }, { id: 4 }]), [1, 2]);
    assert.ok(boardProgress(session, 'a', 'tag', 3, pageLifetime - 1).known);
  }
  assert.equal(boardProgress(session, 'a', 'other', 3, 0).known, undefined);
  assert.equal(boardProgress(session, 'a', 'tag', 3, pageLifetime).known, undefined);
  assert.deepEqual(conflictingPages(history, 3, [{ id: 5 }, { id: 6 }]), []);
});

test('visible edges survive history replacement and exclude exhausted boards', () => {
  const session = pageSession();
  const visited = pageHistory();
  const images = [{ id: 7 }, { id: 3 }];
  rememberPage(visited, 2, images, true);
  session.set('a', { identity: 'tag', visited, size: 2, total: 6 });
  session.set('b', { identity: 'other', visited, size: 2, total: 1 });
  const ranges = boardRanges(
    [{ booruUrl: 'a' }, { booruUrl: 'b' }],
    [
      { size: 2, total: 6, images },
      { size: 2, total: 1, images: [] },
    ],
    2,
  );
  const edge = visibleBoundary(session, ranges, 2);
  rememberPage(visited, 2, [{ id: 3 }, { id: 7 }]);
  assert.deepEqual([...edge.keys()], ['a']);
  assert.deepEqual([...edge.get('a').ids], [7, 3]);
  assert.equal(edge.get('a').identity, 'tag');
  assert.equal(edge.get('a').page, 2);
});

test('adjacent cache reuse requires both ordered versions and a shared validation', () => {
  const history = pageHistory();
  const rows = [{ id: 1 }, { id: 2 }];
  const next = [{ id: 3 }, { id: 4 }];
  rememberPage(history, 1, rows, true);
  rememberPage(history, 2, next, true);
  const visible = history.get(1).ids;
  const right = history.get(2).ids;
  assert.equal(confirmedNeighbors(history, 1, visible, 2), false);
  confirmNeighbors(history, 2, new Map([[1, rows]]));
  assert.ok(confirmedNeighbors(history, 1, visible, 2));
  assert.ok(confirmedNeighbors(history, 2, right, 1));
  rememberPage(history, 1, rows);
  assert.ok(confirmedNeighbors(history, 1, visible, 2));
  rememberPage(history, 2, [...next].reverse(), true);
  assert.equal(confirmedNeighbors(history, 1, visible, 2), false);
  assert.equal(confirmedNeighbors(history, 2, right, 1), false);
  confirmNeighbors(history, 2, new Map([[1, rows]]));
  invalidateCacheEntries(history);
  assert.equal(confirmedNeighbors(history, 1, visible, 2), false);
  confirmNeighbors(history, 2, new Map([[1, rows]]));
  rememberPage(history, 1, [...rows].reverse(), true);
  assert.equal(confirmedNeighbors(history, 1, history.get(1).ids, 2), false);
  confirmNeighbors(history, 2, new Map([[1, rows]]));
  for (let n = 3; n <= 129; n++) rememberPage(history, n, [{ id: n + 2 }]);
  assert.equal(history.has(2), false);
  assert.equal(history.get(1).next, undefined);
});

test('recovery starts at the first skipped result across exhausted boards', () => {
  const accounts = [{ booruUrl: 'a' }, { booruUrl: 'b' }];
  const batch = (total, count = 0) => ({ total, images: Array(count), size: 50 });
  const prior = boardRanges(accounts, [batch(50), batch(2)], 2);
  const next = boardRanges(accounts, [batch(130, 30), batch(120, 20)], 3);
  assert.equal(resumedBoardPage(prior, next), 1);
  assert.equal(resumedBoardPage(prior, prior), 0);
  assert.equal(resumedBoardPage(prior, boardRanges(accounts, [batch(80), batch(2)], 3)), 2);
  assert.equal(
    resumedBoardPage(
      boardRanges(accounts, [batch(50, 50)], 1),
      boardRanges(accounts, [batch(120, 50)], 2),
    ),
    0,
  );
  const partial = boardRanges(accounts, [batch(100, 50), { ...batch(0), failure: {} }], 2);
  assert.equal(resumedBoardPage(partial, next), 0);
  assert.equal(resumedBoardPage(boardRanges(accounts, [batch(0)], 2), next), 1);
});

test('partial moves release recovered or replaced origins and preserve exhausted intervals', () => {
  const session = new Map(['a', 'b', 'c'].map((identity) => [identity, { identity }]));
  const ranges = new Map(
    ['a', 'b', 'c'].map((origin) => [origin, { start: 2, end: 2, total: 2, size: 50 }]),
  );
  ranges.set('a', { start: 50, end: 52, total: 52, size: 50 });
  const boundary = new Map([
    ['a', { page: 2, identity: 'a', ids: new Set([42, 12]), total: 52, size: 50 }],
  ]);
  assert.equal(pageTransition(session, ranges, boundary, 2, 4), null);
  const move = pageTransition(session, ranges, boundary, 2, 3);
  ranges.clear();
  boundary.clear();
  const missing = pendingTransition(move, session, [{ origin: 'a' }, { origin: 'b' }]);
  assert.deepEqual([...missing.boundary.get('a').ids], [42, 12]);
  assert.deepEqual([...missing.ranges.keys()], ['a', 'b']);
  const remaining = pendingTransition(missing, session, [{ origin: 'b' }]);
  assert.equal(remaining.boundary.size, 0);
  assert.equal(resumedBoardPage(remaining.ranges, new Map([['b', { start: 100, size: 50 }]])), 1);
  assert.equal(pendingTransition(remaining, session, []), null);
  session.get('b').identity = 'changed filter';
  assert.equal(pendingTransition(remaining, session, [{ origin: 'b' }]), null);
});

test('incomplete destinations retain the earliest gap and clear only the recovered page', () => {
  const pages = incompletePages();
  for (let page = 2; page <= 140; page++)
    recordIncomplete(pages, page, null, [{ origin: 'a' }, { origin: 'b' }], new Map(), new Map());
  assert.equal(pages.size, 128);
  assert.ok(pages.has(2));
  recordIncomplete(pages, 2, null, [{ origin: 'b' }], new Map(), new Map());
  assert.deepEqual([...pages.get(2).failed], ['b']);
  recordIncomplete(pages, 2, null, [], new Map(), new Map());
  assert.ok(!pages.has(2) && pages.has(140));
});
test('renewed boards compare ordered IDs only under the same identity', () => {
  const session = new Map([['a', { identity: 'a' }]]);
  const edge = (ids) => new Map([['a', { identity: 'a', size: 2, ids: new Set(ids) }]]);
  const ranges = new Map([['a', {}]]);
  const prior = edge([7, 4]);
  assert.equal(changedDestination(prior, edge([7, 4]), ranges, session), false);
  assert.equal(changedDestination(prior, edge([4, 7]), ranges, session), true);
  assert.equal(changedDestination(prior, new Map(), ranges, session), true);
  assert.equal(changedDestination(prior, new Map(), new Map(), session), false);
  session.get('a').identity = 'new';
  assert.equal(changedDestination(prior, edge([4, 7]), ranges, session), false);
});

test('committed recoveries replace both missing neighbors without probing healthy origins', () => {
  const pages = incompletePages();
  const session = new Map([
    ['a', { identity: 'a' }],
    ['b', { identity: 'b' }],
  ]);
  const edges = (page, id) =>
    new Map(
      ['a', 'b'].map((identity) => [
        identity,
        { identity, page, ids: new Set([id]), size: 1, total: 6 },
      ]),
    );
  const commit = (page, id) => recordIncomplete(pages, page, null, [], edges(page, id), new Map());
  recordIncomplete(pages, 3, null, [{ origin: 'a' }], new Map(), new Map());
  commit(4, 4);
  commit(2, 2);
  commit(2, 12);
  const checks = recoveryBoundaries(pages, 3, session);
  assert.deepEqual(
    checks.map((map) => [...map.keys()]),
    [['a'], ['a']],
  );
  assert.deepEqual(
    checks.map((map) => [...map.get('a').ids]),
    [[12], [4]],
  );
  session.get('a').identity = 'different';
  assert.deepEqual(recoveryBoundaries(pages, 3, session), []);
  commit(3, 3);
  assert.equal(recoveryBoundaries(pages, 3, session), undefined);
});

test('empty predecessor metadata survives distant navigation and selective filter invalidation', () => {
  const pages = incompletePages(),
    recent = new Map();
  const session = new Map(['a', 'b'].map((identity) => [identity, { identity }]));
  const missing = [{ origin: 'a' }, { origin: 'b' }];
  recordIncomplete(pages, 4, null, missing, new Map(), new Map(), recent, session);
  const ranges = new Map([
    ['a', { start: 2, end: 2, total: 2, size: 50 }],
    ['b', { start: 53, end: 53, total: 53, size: 50 }],
  ]);
  recordIncomplete(pages, 3, null, [], new Map(), ranges, recent, session);
  const incoming = new Map(
    ['a', 'b'].map((origin) => [origin, { start: 150, end: 200, total: 201, size: 50 }]),
  );
  assert.deepEqual(recoveryBoundaries(pages, 4, session), []);
  assert.equal(recoveredGap(pages, 4, incoming, session), 1);
  forgetBoard(pages, recent, 'a');
  assert.equal(recoveredGap(pages, 4, incoming, session), 2);
  assert.deepEqual([...pages.get(4).failed], ['b']);
  forgetBoard(pages, recent, 'b');
  assert.equal(pages.size, 0);
});

test('selective removal keeps unaffected navigation and recomputes the first pending page', () => {
  const range = {
    first: 2,
    ranges: new Map([
      ['a_x', { start: 50, total: 155, size: 50 }],
      ['b', { start: 20, total: 65, size: 20 }],
    ]),
    pages: new Map([
      ['a_x_1', 2],
      ['b_1', 2],
    ]),
    leading: new Map(),
    trailing: new Map(),
  };
  assert.equal(pruneGallery(range, new Set(['a_x'])), 4);
  assert.deepEqual([...range.pages], [['b_1', 2]]);
  assert.deepEqual([range.offset, range.total], [20, 65]);
  const pages = new Map([
    [4, {}],
    [3, {}],
    [2, {}],
  ]);
  assert.equal(nextIncomplete(pages, 2), 3);
  pages.delete(3);
  assert.equal(nextIncomplete(pages, 2), 4);
  pages.delete(4);
  assert.equal(nextIncomplete(pages, 2), 0);
});

test('previous navigation respects reduced limits and counts compatible exhausted origins', () => {
  assert.deepEqual(
    [
      [6, 6],
      [6, 3],
      [4, 1],
      [2, 1],
      [1, 1],
    ].map(([first, last]) => previousDestination(first, last)),
    [5, 3, 1, 1, 0],
  );
  const ranges = new Map([
    ['a', { size: 20, total: 40 }],
    ['b', { size: 50, total: 101 }],
  ]);
  assert.deepEqual(availableOrigins(ranges), ['a', 'b']);
});
