/** Map a supported public URL to a local route without copying credentials.
 * @param {string} text - Submitted address or search expression.
 * @param {string[]} boards - Active board base URLs.
 */
export function boardPath(text, boards) {
  try {
    const url = new URL(text.trim());
    if (url.username || url.password) return null;
    if (url.origin === location.origin) {
      const local = url.pathname.match(/^\/([^/]+)(\/(?:images\/\d+|profiles\/[\w.%+-]+))\/?$/);
      if (local && boards.some((board) => new URL(board).hostname === local[1]))
        return '/' + local[1] + local[2];
    }
    if (!boards.some((board) => new URL(board).origin === url.origin)) return null;
    const path = url.pathname.replace(/\/$/, '');
    if (!path) return '/';
    if (/^\/images\/\d+$|^\/profiles\/[\w.%+-]+$/.test(path)) return '/' + url.hostname + path;
    if (['/search', '/images'].includes(path)) {
      const params = new URLSearchParams();
      for (const field of ['q', 'sf', 'sd', 'page'])
        if (url.searchParams.has(field)) params.set(field, url.searchParams.get(field) || '');
      return '/search?' + params;
    }
  } catch {}
  return null;
}
/** Display the public equivalent when a route identifies one board.
 * @param {string} path - Local route.
 * @param {string[]} boards - Active board origins.
 */
export function address(path, boards) {
  const [, host, ...parts] = path.split('/');
  const board = boards.find((value) => new URL(value).hostname === host);
  if (board) return new URL('/' + parts.join('/'), board).href;
  if (
    boards.length === 1 &&
    (path === '/' || (path.startsWith('/search?') && !path.includes('mode=local')))
  )
    return new URL(path, boards[0]).href;
  return new URL(path, location.origin).href;
}
