import { storage } from '../../storage.js';

/** Read browser-only drafts keyed by board URL.
 * @returns {Record<string,{hidden:string, watched:string}>} - Saved comma-separated lists for each board.
 */
export function readAnonymousTags() {
  const entries = storage.record('app_anonymousTags') ?? {};
  const lists = Object.entries(entries).flatMap(([url, v]) => {
    if (
      !v ||
      typeof v !== 'object' ||
      !('hidden' in v) ||
      !('watched' in v) ||
      typeof v.hidden !== 'string' ||
      typeof v.watched !== 'string'
    )
      return [];
    return [[url, { hidden: v.hidden, watched: v.watched }]];
  });
  return Object.fromEntries(lists);
}

/** Merge changed boards so another tab's unrelated edits survive.
 * @param {ReturnType<typeof readAnonymousTags>} changes - Edited lists, including cleared boards.
 */
export function saveAnonymousTags(changes) {
  const saved = readAnonymousTags();
  for (const [url, value] of Object.entries(changes)) {
    if (value.hidden.trim() || value.watched.trim()) saved[url] = value;
    else delete saved[url];
  }
  if (!storage.save('app_anonymousTags', saved)) throw new Error('Unable to save anonymous tags');
}

/** Keep authenticated searches independent of local preferences.
 * @param {string} url - Board origin.
 * @param {string} key - Board key, empty for anonymous access.
 */
export function anonymousTags(url, key) {
  return key?.trim() ? undefined : readAnonymousTags()[url];
}

/** Split tag names without breaking spaces inside a tag.
 * @param {string} input - Comma or newline separated names. Defaults to empty.
 * @returns {string[]} - Unique trimmed names in input order.
 */
export function splitTags(input = '') {
  return Array.from(
    new Set(
      input
        .split(/[,\n]/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  );
}

/** Expand the watched feed and apply exclusions before the board counts results.
 * @param {string} query - Search with global constraints already applied.
 * @param {ReturnType<typeof anonymousTags>} lists - Preferences for this anonymous board.
 * @returns {string|null} - Remote expression or null for an empty watch list.
 */
export function anonymousQuery(query, lists) {
  const watched = splitTags(lists?.watched);
  const token = /(?<![^\s,(])my:watched(?=$|[\s,)])/gi;
  if (!watched.length && token.test(query)) return null;
  const expanded = query.replace(token, () => '(' + watched.join(' OR ') + ')');
  const hidden = splitTags(lists?.hidden);
  return hidden.length
    ? [
        query.trim().toLowerCase() === 'my:watched' ? expanded : '(' + expanded + ')',
        ...hidden.map((tag) => '-' + tag),
      ].join(', ')
    : expanded;
}
