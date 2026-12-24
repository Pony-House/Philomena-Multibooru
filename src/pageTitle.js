import { t } from './i18n.js';
import { geString } from './queries/globalTags.js';

export const siteTitle = 'Philomena Multi-Booru';

/** Name a local route before its frame loads, without displaying the raw URL.
 * @param {string} path - Local path including search parameters.
 * @returns {string} Localized document title, refined by the viewer when board data arrives.
 */
export function routeTitle(path) {
  const { pathname, searchParams } = new URL(path, location.origin);
  const title = siteTitle;
  if (pathname === '/') return t('homeTab') + ' - ' + title;
  if (pathname === '/settings') return t('settingsTitle', { title });
  if (pathname === '/notifications') return t('notificationsTitle', { title });
  if (pathname === '/search') {
    const query = searchParams.get('q');
    const local = searchParams.get('mode') === 'local_fav';
    const page = Number(searchParams.get('page'));
    const suffix = page > 1 && Number.isSafeInteger(page) ? ' · ' + t('page') + ' ' + page : '';
    const label = local ? t('localFaves') : t('search');
    if (!query || query === geString) return label + suffix + ' - ' + title;
    return t('searchTitle', {
      query: query + suffix,
      title: local ? label + ' - ' + title : title,
    });
  }
  const image = pathname.match(/^\/[^/]+\/images\/(\d+)$/);
  if (image) return t('imageTitle', { id: image[1], tags: '', title });
  const profile = pathname.match(/^\/[^/]+\/profiles\/([^/]+)$/);
  if (profile) {
    try {
      return t('profileTitle', {
        user: decodeURIComponent(profile[1].replaceAll('+', ' ')),
        title,
      });
    } catch {}
  }
  return t('notFoundTitle', { title });
}
