/** Return a canonical search route, dropping credentials and unsupported parameters.
 * @param {URLSearchParams} input - Search parameters from a board or app link.
 * @param {boolean} local - Whether app-only favorites mode is available.
 * @returns {string} Search path without a dangling question mark.
 */
function searchPath(input, local) {
  const params = new URLSearchParams();
  for (const key of ['q', 'sf', 'sd', 'page']) {
    const value = input.get(key);
    if (!value) continue;
    if (key === 'page' && (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))))
      continue;
    if (key === 'sd' && !['asc', 'desc'].includes(value)) continue;
    params.set(key, value);
  }
  if (local && input.get('mode') === 'local_fav') params.set('mode', 'local_fav');
  return '/search' + (params.size ? '?' + params : '');
}

/** Validate the public board and numeric ID used to find an offline copy.
 * @param {string|null} value - Decoded OPFS search parameter.
 * @returns {string} Canonical library key or an empty string for an invalid link.
 */
export function offlineKey(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) &&
      !url.username &&
      !url.password &&
      /^\/images\/\d+$/.test(url.pathname)
      ? url.origin + url.pathname
      : '';
  } catch {
    return '';
  }
}

/** Map a supported public URL to a local route without copying credentials.
 * @param {string} text - Submitted address or search expression.
 * @param {string[]} boards - Active board base URLs.
 * @param {boolean} [toolbar] - Accept app navigation links and scheme-less board addresses in the address bar only.
 * @returns {string|null} Local route or null for an unsupported destination.
 */
export function boardPath(text, boards, toolbar = false) {
  try {
    const raw = text.trim();
    if (!raw || raw.includes('\\')) return null;
    const url = new URL(toolbar && !/^[a-z][\w+.-]*:\/\//i.test(raw) ? 'https://' + raw : raw);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    const path = url.pathname.replace(/\/$/, '');
    if (url.origin === location.origin) {
      const local = path.match(/^\/([^/]+)(\/(?:images\/\d+|profiles\/[\w.%+-]+))$/);
      if (local && boards.some((board) => new URL(board).hostname === local[1]))
        return '/' + local[1] + local[2];
      if (toolbar) {
        if (path === '/settings') {
          const key = offlineKey(url.searchParams.get('opfs'));
          return key ? '/settings?' + new URLSearchParams({ opfs: key }) : path;
        }
        if (!path || path === '/notifications') return path || '/';
        if (path === '/search') return searchPath(url.searchParams, true);
      }
    }
    if (!boards.some((board) => new URL(board).origin === url.origin)) return null;
    if (!path) return '/';
    if (/^\/\d+$/.test(path)) return '/' + url.hostname + '/images' + path;
    if (/^\/images\/\d+$|^\/profiles\/[\w.%+-]+$/.test(path)) return '/' + url.hostname + path;
    if (['/search', '/images'].includes(path)) return searchPath(url.searchParams, false);
  } catch {}
  return null;
}

/** Display the public equivalent when a route identifies one board.
 * @param {string} path - Local route.
 * @param {string[]} boards - Active board origins.
 * @param {string} [profileSlug] - Public profile slug or username once the board resolves the user.
 * @returns {string} Display URL with app-only search options omitted for remote boards.
 */
export function address(path, boards, profileSlug) {
  const local = new URL(path, location.origin);
  const match = local.pathname.match(/^\/([^/]+)(\/(?:images|profiles)\/[^/]+)$/);
  if (match) {
    const board = boards.find((value) => new URL(value).hostname === match[1]);
    if (
      board &&
      match[2].startsWith('/profiles/') &&
      profileSlug &&
      !/^\.{1,2}$/.test(profileSlug)
    ) {
      const slug = encodeURIComponent(profileSlug.replace(/ /g, '+')).replace(/%2B/g, '+');
      return new URL('/profiles/' + slug, board).href;
    }
    if (board) return new URL(match[2], board).href;
  }
  if (boards.length === 1) {
    if (local.pathname === '/') return new URL('/', boards[0]).href;
    if (local.pathname === '/search' && local.searchParams.get('mode') !== 'local_fav')
      return new URL(searchPath(local.searchParams, false), boards[0]).href;
  }
  return local.href;
}
