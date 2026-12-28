/** Return a valid one-based page for a URL parameter.
 * @param {string|null} value - Decimal page from the route.
 * @returns {number} - Positive safe integer, defaulting to one.
 */
export function parsePage(value) {
  const page = Number(value);
  return value && /^\d+$/.test(value) && Number.isSafeInteger(page) && page > 0 ? page : 1;
}

/** Identify a record across independent board ID sequences.
 * @param {{booruUrl:string,id:number}} image - Board and remote ID.
 * @returns {string} - Storage and deduplication key.
 */
export function imageKey(image) {
  return image.booruUrl + '_' + image.id;
}

/** Resolve server field names and derive scores for legacy favorites.
 * @param {import('./Images.js').ImageObj} image - Source record.
 * @param {string} field - Requested API sort field.
 * @returns {number} - Numeric ranking value.
 */
export function sortValue(image, field) {
  switch (field) {
    case 'score':
      return image.score ?? image.upvotes - image.downvotes;
    case 'wilson_score':
      return image.wilsonScore;
    case 'updated_at':
      return image.updatedAt;
    case 'first_seen_at':
      return image.firstSeenAt;
    case 'comments':
    case 'comment_count':
      return image.commentCount;
    case 'upvotes':
    case 'downvotes':
    case 'faves':
    case 'size':
    case 'width':
    case 'height':
      return image[field];
    default:
      return image.createdAt;
  }
}
/** Sort a single synchronized batch or the complete filtered favorites list.
 * @param {import('./Images.js').ImageObj[]} images - Records reordered in place.
 * @param {string} field - Philomena sort name.
 * @param {string} direction - Ascending for asc, descending otherwise.
 */
export function orderImages(images, field, direction) {
  images.sort(
    (a, b) =>
      (sortValue(a, field) - sortValue(b, field)) * (direction === 'asc' ? 1 : -1) ||
      imageKey(a).localeCompare(imageKey(b)),
  );
}

/** Count results before this page without assuming equally sized boards.
 * @param {number[]} totals - Counts for responding boards.
 * @param {number} page - One-based remote page.
 * @param {number|number[]} size - Common size or effective size for each responding board.
 * @returns {{totalCount:number,totalPages:number,offset:number}} - Combined count, last page and zero-based start.
 */
export function pageBounds(totals, page, size) {
  const sizes = typeof size === 'number' ? totals.map(() => size) : size;
  return {
    totalCount: totals.reduce((sum, total) => sum + total, 0),
    totalPages: Math.max(1, ...totals.map((total, i) => Math.ceil(total / sizes[i]))),
    offset: totals.reduce((sum, total, i) => sum + Math.min(total, (page - 1) * sizes[i]), 0),
  };
}

/** Track half-open result intervals independently of the combined gallery offset.
 * @typedef {Map<string,{start:number,end:number,size:number,total:number}>} BoardRanges - Board URL to zero-based start, exclusive end, effective page size and total.
 */

/** Build a snapshot of one remote page, including zero-width ranges for exhausted boards.
 * @param {{booruUrl:string}[]} accounts - Board origins in request order.
 * @param {{total:number,size:number,images:unknown[],failure?:unknown}[]} results - Matching batches. Failed boards have no known interval.
 * @param {number} page - One-based requested page.
 * @returns {BoardRanges} - Independent ranges for continuity checks in either direction.
 */
export function boardRanges(accounts, results, page) {
  const ranges = new Map();
  results.forEach(({ total, size, images, failure }, index) => {
    if (failure) return;
    const start = Math.min(total, (page - 1) * size);
    ranges.set(accounts[index].booruUrl, { start, end: start + images.length, size, total });
  });
  return ranges;
}

/** Capture the ordered server IDs before an adjacent request can replace the history.
 * @param {ReturnType<typeof pageSession>} session - Board progress for this pane.
 * @param {BoardRanges} ranges - Ranges of the page being displayed.
 * @param {number} page - One-based page at the visible edge.
 * @returns {Map<string,{page:number,identity:string,ids:Set<number>,total:number,size:number}>} - Nonempty board edges with their original identity, membership and limits.
 */
export function visibleBoundary(session, ranges, page) {
  const edge = new Map();
  for (const [origin, { start, end, total, size }] of ranges) {
    const board = session.get(origin);
    const ids = board?.visited.get(page)?.ids;
    if (board && ids && end > start && ids.size === end - start)
      edge.set(origin, { page, identity: board.identity, ids, total, size });
  }
  return edge;
}

/** Find the earliest page containing results skipped after an exhausted board grew.
 * @param {BoardRanges} current - Displayed intervals, including empty ones at a known end.
 * @param {BoardRanges} incoming - Immediately following page for the same search.
 * @returns {number} - One-based page to refresh, or zero when no board left a gap.
 */
export function resumedBoardPage(current, incoming) {
  let restart = 0;
  for (const [origin, prior] of current) {
    const next = incoming.get(origin);
    if (next && prior.end === prior.total && next.start > prior.end) {
      const page = Math.floor(prior.end / next.size) + 1;
      if (!restart || page < restart) restart = page;
    }
  }
  return restart;
}

/** Prevent opposite changes on separate boards from cancelling out in the combined offset.
 * @param {BoardRanges} current - All visible intervals.
 * @param {BoardRanges} incoming - Intervals for the requested neighbor.
 * @param {boolean} prepend - Whether the neighbor precedes the visible interval.
 * @returns {boolean} - Whether every board still meets the visible boundary.
 */
export function continuousBoards(current, incoming, prepend) {
  if (current.size !== incoming.size) return false;
  for (const [url, prior] of current) {
    const next = incoming.get(url);
    if (!next || next.total < prior.total || next.size !== prior.size) return false;
    if (prepend ? next.end !== prior.start : next.start !== prior.end) return false;
  }
  return true;
}

/** Hold only validated identities, independently of persistent media availability.
 * @typedef {Map<number,{ids:Set<number>,stored:boolean,next?:Set<number>}>} PageHistory - Ordered IDs, cache eligibility and the next ID set checked with this version, by one-based page.
 */

/** Create an isolated history for one search or filter list.
 * @returns {PageHistory} - Empty page membership without credentials or row data.
 */
export function pageHistory() {
  return new Map();
}

/** Check whether a page still contains the same IDs in the same order.
 * @param {Set<number>|undefined} ids - Previously observed IDs, absent for a new page.
 * @param {{id:number}[]} rows - Current rows in server order.
 * @returns {boolean} - True only for identical membership and ordering.
 */
export function matchesPage(ids, rows) {
  if (!ids || ids.size !== rows.length) return false;
  let i = 0;
  for (const id of ids) if (rows[i++].id !== id) return false;
  return true;
}

/** Trust only the exact two ordered memberships observed together in this history.
 * @param {PageHistory} history - Unexpired observations for the same board and search.
 * @param {number} source - Visible one-based page.
 * @param {Set<number>} ids - Original ordered IDs at the visible edge.
 * @param {number} destination - Neighbor requested in either direction.
 * @returns {boolean} - Whether the cached neighbor belongs to the confirmed pair.
 */
export function confirmedNeighbors(history, source, ids, destination) {
  if (Math.abs(source - destination) !== 1 || history.get(source)?.ids !== ids) return false;
  const left = Math.min(source, destination);
  const next = history.get(left)?.next;
  return !!next && next === history.get(left + 1)?.ids;
}

/** Link a validated destination only to neighbors read during this same operation.
 * @param {PageHistory} history - Committed membership after all probes pass.
 * @param {number} page - Requested one-based destination.
 * @param {Map<number,{id:number}[]>} probes - Fresh server pages used for validation.
 */
export function confirmNeighbors(history, page, probes) {
  for (const left of [page - 1, page]) {
    const neighbor = left === page ? page + 1 : page - 1;
    const entry = history.get(left);
    const right = history.get(left + 1);
    if (entry && right && probes.has(neighbor)) entry.next = right.ids;
  }
}

/** Record validated membership and evict the oldest observations beyond the session budget.
 * @param {PageHistory} history - History scoped to one list and effective page size.
 * @param {number} page - One-based page to replace.
 * @param {{id:number}[]} rows - Validated rows in server order.
 * @param {boolean} [stored] - Cache write result. A probe preserves only identical cached membership.
 */
export function rememberPage(history, page, rows, stored) {
  const prior = history.get(page);
  const unchanged = prior && matchesPage(prior.ids, rows);
  if (!unchanged) {
    const previous = history.get(page - 1);
    if (previous) delete previous.next;
  }
  history.delete(page);
  if (!rows.length) return;
  history.set(page, {
    ids: unchanged ? prior.ids : new Set(rows.map((row) => row.id)),
    next: unchanged ? prior.next : undefined,
    stored: stored ?? !!(unchanged && prior.stored),
  });
  if (history.size > 128) {
    const oldest = history.keys().next();
    if (!oldest.done) {
      const previous = history.get(oldest.value - 1);
      if (previous) delete previous.next;
      history.delete(oldest.value);
    }
  }
}

/** Disable media cache reuse while retaining evidence for subsequent overlap checks.
 * @param {PageHistory} history - Previously validated membership for the current search.
 */
export function invalidateCacheEntries(history) {
  for (const entry of history.values()) {
    entry.stored = false;
    delete entry.next;
  }
}

/** Find other observed pages sharing IDs with the incoming batch.
 * @param {PageHistory} history - Validated pages from the same list.
 * @param {number} page - Page being revalidated, excluded from comparison.
 * @param {{id:number}[]} rows - Incoming results.
 * @returns {number[]} - Conflicting page numbers for rejection or revalidation.
 */
export function conflictingPages(history, page, rows) {
  const conflicts = [];
  for (const [number, entry] of history)
    if (number !== page && rows.some((row) => entry.ids.has(row.id))) conflicts.push(number);
  return conflicts;
}

/** Cache the most recent validated search for a single board.
 * @typedef {object} BoardProgress - Scoped pagination data without credentials.
 * @property {string} identity - Board, account, filter and search settings.
 * @property {number} total - Last confirmed number of results.
 * @property {number} size - Effective records per page.
 * @property {number} expires - Time to recheck the total in milliseconds since the Unix epoch.
 * @property {PageHistory} visited - Validated image membership, including size probes.
 * @property {Map<number,number[]>} [pending] - Failed pages and source numbers to compare again, independent of ID expiry.
 * @property {boolean} [recheck] - Ignore cached rows and exhaustion on the next read, normally false.
 */

/** Track one query per board within a pane or recommendations feed.
 * @returns {Map<string,BoardProgress>} - Board totals and page numbers, without credentials or media.
 */
export function pageSession() {
  return new Map();
}

/** Check a batch against the existing ID sets without copying the session history.
 * @param {BoardProgress|undefined} board - Unexpired progress for the same search.
 * @param {number} page - Page being loaded or revalidated.
 * @param {{id:number}[]} images - Validated rows from this board.
 * @returns {boolean} - Whether another visited page already contains any of these images.
 */
export function overlapsVisited(board, page, images) {
  return !!board && conflictingPages(board.visited, page, images).length > 0;
}

/** Validate image identities within one board response.
 * @param {unknown[]} rows - Untrusted search results.
 * @returns {boolean} - Whether every row has a unique nonnegative safe integer ID.
 */
export function validImageIds(rows) {
  const ids = new Set();
  for (const row of rows) {
    if (!row || typeof row !== 'object' || !('id' in row)) return false;
    const { id } = row;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 0 || ids.has(id)) return false;
    ids.add(id);
  }
  return true;
}

/** Check a suspected server cap against two distinct remote pages.
 * @param {number} requested - Requested batch size.
 * @param {{total:number,images:{id:number}[]}} first - First page.
 * @param {{total:number,images:{id:number}[]}} second - Second page of the same search.
 * @returns {number} - Confirmed batch size or original request size.
 */
export function confirmedSize(requested, first, second) {
  const n = first.images.length;

  return n > 0 &&
    n < requested &&
    first.total > n &&
    first.total === second.total &&
    second.images.length === Math.min(n, first.total - n) &&
    validImageIds([...first.images, ...second.images])
    ? n
    : requested;
}

/** Lifetime in milliseconds for both cached page records and board progress. */
export const pageLifetime = 120000;

/** Calculate how many records a board owes for a one-based page.
 * @param {number} total - Current board result count.
 * @param {number} page - Requested one-based page.
 * @param {number} size - Effective server page size.
 * @returns {number} - Expected count, including zero beyond the last page.
 */
export function expectedCount(total, page, size) {
  return Math.max(0, Math.min(size, total - (page - 1) * size));
}

/** Decide whether a batch could have been sliced with a different unreported page size.
 * @param {number} total - Current number of results.
 * @param {number} page - One-based requested page.
 * @param {number} count - Number of rows received.
 * @param {number} size - Previously observed or requested page size.
 * @param {number} [maximum] - Largest allowed size, unbounded for filters.
 * @returns {boolean} - Whether the first page must be checked before using this offset.
 */
export function needsSizeCheck(total, page, count, size, maximum = Infinity) {
  if (!total) return false;
  if (count !== expectedCount(total, page, size)) return true;
  if (page === 1) return false;
  // An empty deep link proves nothing about earlier pages below the requested limit.
  if (!count) return total > 1;
  if (total <= size) return false;
  if (count < size) return true;
  // A larger limit can leave exactly one old batch on its final page.
  const candidate = (total - count) / (page - 1);
  return Number.isSafeInteger(candidate) && candidate > size && candidate <= maximum;
}

/** Locate the item just outside the visible filter interval under the new page size.
 * @param {number} current - Current one-based page.
 * @param {number} previousSize - Previous page size, zero before the first response.
 * @param {number} requested - Requested one-based page indicating direction.
 * @param {number} size - Newly verified number of filters per page.
 * @param {number} total - Current number of choices.
 * @param {number} [edge] - Fresh zero-based position of the boundary ID, defaulting to the old interval edge.
 * @returns {number} - Page containing the adjacent item, clamped to the available choices.
 */
export function filterDestination(current, previousSize, requested, size, total, edge) {
  if (!total || !size || !previousSize) return 1;
  const last = Math.ceil(total / size);
  if ((edge === undefined && size === previousSize) || requested === current)
    return Math.min(requested, last);
  const forward = requested > current;
  const position =
    edge === undefined
      ? forward
        ? current * previousSize
        : (current - 1) * previousSize - 1
      : edge + (forward ? 1 : -1);
  return Math.max(1, Math.min(last, Math.floor(position / size) + 1));
}

/** Revalidate expired board totals even when paging beyond a previous end.
 * @param {ReturnType<typeof pageSession>} session - Progress for the current pane.
 * @param {string} origin - Board URL.
 * @param {string} identity - Search identity including account and filter.
 * @param {number} page - Requested one-based page.
 * @param {number} [now] - Current epoch time in milliseconds.
 * @returns {{known:BoardProgress|undefined,fallback:BoardProgress|undefined}} - Fresh progress or an expired, exhausted board usable only on a failed refresh.
 */
export function boardProgress(session, origin, identity, page, now = Date.now()) {
  const prior = session.get(origin);
  if (!prior || prior.identity !== identity) return { known: undefined, fallback: undefined };
  if (prior.expires > now) return { known: prior, fallback: undefined };
  const exhausted =
    prior.size > 0 && page > 1 && expectedCount(prior.total, page, prior.size) === 0;
  return { known: undefined, fallback: exhausted ? prior : undefined };
}

/** Decide whether a neighboring batch is contiguous with the displayed snapshot.
 * @param {{offset:number,count:number,total:number}} current - Zero-based start, displayed count and original result count.
 * @param {{offset:number,totalCount:number,images:unknown[]}} batch - Adjacent results using the latest server counts.
 * @param {boolean} prepend - True when fetching the page before the first visible card.
 * @returns {'merge'|'retry'|'refresh'} - Preserve the snapshot on a gap, shrink or unexpected empty response.
 */
export function adjacentAction(current, batch, prepend) {
  const end = current.offset + current.count;
  if (batch.totalCount < current.total || batch.totalCount < end) return 'refresh';
  if (!batch.images.length)
    return !prepend && batch.offset === end && batch.totalCount > end ? 'retry' : 'refresh';
  if (batch.offset + batch.images.length > batch.totalCount) return 'retry';
  const contiguous = prepend
    ? batch.offset + batch.images.length === current.offset
    : batch.offset === end;
  return contiguous ? 'merge' : 'refresh';
}

/** Snapshot an adjacent move before the destination replaces the displayed intervals.
 * @param {ReturnType<typeof pageSession>} session - Progress for the current search.
 * @param {BoardRanges} ranges - Source intervals, including exhausted boards.
 * @param {ReturnType<typeof visibleBoundary>} boundary - Original ordered IDs at the moving edge.
 * @param {number} source - One-based visible page.
 * @param {number} page - One-based destination.
 * @returns {{source:number,page:number,ranges:BoardRanges,boundary:ReturnType<typeof visibleBoundary>,identities:Map<string,string>}|null} - One source per origin for adjacent moves only.
 */
export function pageTransition(session, ranges, boundary, source, page) {
  if (Math.abs(source - page) !== 1) return null;
  const identities = new Map();
  for (const origin of ranges.keys()) {
    const identity = boundary.get(origin)?.identity ?? session.get(origin)?.identity;
    if (identity) identities.set(origin, identity);
  }
  return { source, page, ranges: new Map(ranges), boundary: new Map(boundary), identities };
}

/** Release completed or replaced sources without changing the snapshot of a canceled request.
 * @param {ReturnType<typeof pageTransition>} move - Original adjacent transition, if any.
 * @param {ReturnType<typeof pageSession>} session - Current identities after loading.
 * @param {{origin:string}[]} failures - Boards still missing from the displayed result.
 * @returns {ReturnType<typeof pageTransition>} - Remaining sources or null after recovery.
 */
export function pendingTransition(move, session, failures) {
  if (!move || !failures.length) return null;
  const failed = new Set(failures.map((f) => f.origin));
  const identities = new Map(
    [...move.identities].filter(
      ([origin, id]) => failed.has(origin) && session.get(origin)?.identity === id,
    ),
  );
  if (!identities.size) return null;
  return {
    ...move,
    identities,
    ranges: new Map([...move.ranges].filter(([origin]) => identities.has(origin))),
    boundary: new Map([...move.boundary].filter(([origin]) => identities.has(origin))),
  };
}

/** Keep incomplete destinations independent of the currently visible page.
 * @returns {Map<number,{move:ReturnType<typeof pageTransition>,failed:Set<string>,neighbors:Map<number,ReturnType<typeof visibleBoundary>>,shown:ReturnType<typeof visibleBoundary>,ranges:BoardRanges}>} - One-based page to original source, missing origins, adjacent snapshots and last displayed server intervals and IDs.
 */
export function incompletePages() {
  return new Map();
}

/** Record only committed failures. Keep the earliest gap and the latest page under pressure.
 * @param {ReturnType<typeof incompletePages>} pages - Search-local incomplete destinations.
 * @param {number} page - One-based published destination.
 * @param {ReturnType<typeof pageTransition>} move - Original move including boards that can fail on a later retry.
 * @param {{origin:string}[]} failures - Current failures by exact origin.
 * @param {ReturnType<typeof visibleBoundary>} shown - Ordered server IDs including retained rows.
 * @param {BoardRanges} ranges - Published intervals for this destination.
 * @param {Map<number,ReturnType<typeof visibleBoundary>>} [recent] - Last 128 committed pages in this search, excluding unshown probes.
 * @param {ReturnType<typeof pageSession>} [session] - Current identities for exhausted intervals without IDs.
 */
export function recordIncomplete(pages, page, move, failures, shown, ranges, recent, session) {
  const snapshotEdges = new Map(shown);
  for (const [origin, { start, end, total, size }] of ranges) {
    const board = session?.get(origin);
    if (board && start === end && end === total)
      snapshotEdges.set(origin, { page, identity: board.identity, ids: new Set(), total, size });
  }
  const neighbors = pages.get(page)?.neighbors ?? new Map();
  pages.delete(page);
  if (recent) {
    recent.delete(page);
    recent.set(page, snapshotEdges);
    if (recent.size > 128) {
      const oldest = recent.keys().next();
      if (!oldest.done) recent.delete(oldest.value);
    }
  }
  // A previously unavailable source can become visible on either side of a gap.
  for (const number of [page - 1, page + 1]) {
    const earlier = recent?.get(number);
    if (earlier && failures.length) {
      const snapshot = neighbors.get(number) ?? new Map();
      for (const { origin } of failures) {
        const edge = earlier.get(origin);
        if (edge) snapshot.set(origin, edge);
      }
      if (snapshot.size) neighbors.set(number, snapshot);
    }
    const gap = pages.get(number);
    if (!gap) continue;
    const edge = gap.neighbors.get(page) ?? new Map();
    for (const origin of gap.failed) {
      const current = snapshotEdges.get(origin);
      if (current) edge.set(origin, current);
    }
    if (edge.size) gap.neighbors.set(page, edge);
  }
  if (!failures.length) return;
  if (pages.size >= 128) {
    const first = Math.min(...pages.keys());
    for (const number of pages.keys())
      if (number !== first) {
        pages.delete(number);
        break;
      }
  }
  pages.set(page, {
    neighbors,
    move,
    failed: new Set(failures.map((f) => f.origin)),
    shown,
    ranges: new Map(ranges),
  });
}

/** Detect reordered or missing rows on a renewed destination without another server read.
 * @param {ReturnType<typeof visibleBoundary>} shown - Last displayed ordered IDs.
 * @param {ReturnType<typeof visibleBoundary>} incoming - Newly validated destination IDs.
 * @param {BoardRanges} ranges - Successful batches including exhausted boards.
 * @param {ReturnType<typeof pageSession>} session - Current account, query and filter identities.
 * @returns {boolean} - True if a previously displayed board changed size, membership or ordering.
 */
export function changedDestination(shown, incoming, ranges, session) {
  for (const [origin, edge] of shown) {
    if (!ranges.has(origin) || session.get(origin)?.identity !== edge.identity) continue;
    const next = incoming.get(origin);
    if (
      !next ||
      next.size !== edge.size ||
      !matchesPage(
        edge.ids,
        Array.from(next.ids, (id) => ({ id })),
      )
    )
      return true;
  }
  return false;
}

/** Select at most two adjacent snapshots per missing board, preferring later publications.
 * @param {ReturnType<typeof incompletePages>} pages - Unresolved destinations for this search.
 * @param {number} page - One-based destination to recover.
 * @param {ReturnType<typeof pageSession>} session - Current identities used to exclude stale sources.
 * @returns {ReturnType<typeof visibleBoundary>[]|undefined} - Missing origins only, or undefined for ordinary navigation.
 */
export function recoveryBoundaries(pages, page, session) {
  const saved = pages.get(page);
  if (!saved) return;
  const missing = [...saved.failed]
    .filter((origin) => !saved.shown.has(origin))
    .map((origin) => ({ origin }));
  const move = pendingTransition(saved.move, session, missing);
  const result = [];
  for (const number of [page - 1, page + 1]) {
    const boundary = new Map(move?.source === number ? move.boundary : undefined);
    for (const { origin } of missing) {
      const edge = saved.neighbors.get(number)?.get(origin);
      if (edge && edge.identity === session.get(origin)?.identity) {
        if (edge.ids.size) boundary.set(origin, edge);
        else boundary.delete(origin);
      }
    }
    if (boundary.size) result.push(boundary);
  }
  return result;
}

/** Locate the first missed row when an exhausted predecessor was recovered after the failure.
 * @param {ReturnType<typeof incompletePages>} pages - Pending batches in this pane.
 * @param {number} page - One-based destination, including distant retries.
 * @param {BoardRanges} incoming - Newly returned intervals.
 * @param {ReturnType<typeof pageSession>} session - Active board identities.
 * @returns {number} - Earliest page containing skipped results, or zero for a continuous move.
 */
export function recoveredGap(pages, page, incoming, session) {
  const prior = new Map();
  for (const [origin, edge] of pages.get(page)?.neighbors.get(page - 1) ?? []) {
    if (!edge.ids.size && edge.identity === session.get(origin)?.identity)
      prior.set(origin, { start: edge.total, end: edge.total, total: edge.total, size: edge.size });
  }
  return resumedBoardPage(prior, incoming);
}

/** Remove obsolete filter references without discarding another board's pending work.
 * @param {ReturnType<typeof incompletePages>} pages - Incomplete pages in the current search.
 * @param {Map<number,ReturnType<typeof visibleBoundary>>} recent - Published snapshots.
 * @param {string} origin - Exact origin whose filter changed.
 */
export function forgetBoard(pages, recent, origin) {
  for (const snapshot of recent.values()) snapshot.delete(origin);
  for (const [number, gap] of pages) {
    gap.failed.delete(origin);
    gap.shown.delete(origin);
    gap.ranges.delete(origin);
    gap.move?.ranges.delete(origin);
    gap.move?.boundary.delete(origin);
    gap.move?.identities.delete(origin);
    for (const neighbor of gap.neighbors.values()) neighbor.delete(origin);
    if (!gap.failed.size) pages.delete(number);
  }
}

/** Remove incompatible gallery rows and recompute the visible interval before any early return.
 * @param {{ranges:BoardRanges,pages:Map<string,number>,leading:ReturnType<typeof visibleBoundary>,trailing:ReturnType<typeof visibleBoundary>,offset:number,total:number,first:number}} range - Mutable gallery snapshot with board-qualified image keys.
 * @param {Set<string>} origins - Boards whose active filter changed.
 * @returns {number} - Page count of the remaining compatible boards, at least one.
 */
export function pruneGallery(range, origins) {
  for (const origin of origins) {
    range.ranges.delete(origin);
    range.leading.delete(origin);
    range.trailing.delete(origin);
  }
  for (const key of range.pages.keys()) {
    if (origins.has(key.slice(0, key.lastIndexOf('_')))) range.pages.delete(key);
  }
  const intervals = [...range.ranges.values()];
  const bounds = pageBounds(
    intervals.map((row) => row.total),
    range.first,
    intervals.map((row) => row.size),
  );
  range.offset = intervals.reduce((sum, row) => sum + row.start, 0);
  range.total = bounds.totalCount;
  return bounds.totalPages;
}

/** Find the next numbered retry after a publication or selective invalidation.
 * @param {ReturnType<typeof incompletePages>} pages - Current unresolved batches.
 * @param {number} current - Page already served by the ordinary retry control.
 * @returns {number} - Lowest other incomplete page or zero when none remain.
 */
export function nextIncomplete(pages, current) {
  let first = 0;
  for (const page of pages.keys()) if (page !== current && (!first || page < first)) first = page;
  return first;
}

/** Find a usable previous destination after the available page count shrinks.
 * @param {number} first - First visible one-based page.
 * @param {number} limit - Last page of the remaining compatible boards.
 * @returns {number} - Previous reachable page, or zero at the start.
 */
export function previousDestination(first, limit) {
  return Math.max(0, Math.min(first - 1, limit));
}

/** Keep compatible boards in the earlier page count, including those exhausted before it.
 * @param {BoardRanges} ranges - Compatible intervals after a failed load or filter change.
 * @returns {string[]} - Origins contributing to the total. Valid exhausted entries require no network read.
 */
export function availableOrigins(ranges) {
  return [...ranges.keys()];
}
