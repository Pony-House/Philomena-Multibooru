import { anonymousTags } from './services/api/anonymousTags.js';
import { storage } from './storage.js';
import {
  adjacentAction,
  boardRanges,
  visibleBoundary,
  pageTransition,
  recoveryBoundaries,
  recoveredGap,
  forgetBoard,
  pruneGallery,
  nextIncomplete,
  previousDestination,
  availableOrigins,
  incompletePages,
  recordIncomplete,
  changedDestination,
  orderImages,
  continuousBoards,
  resumedBoardPage,
  imageKey,
  parsePage,
  pageBounds,
  pageSession,
} from './services/api/pagination.js';
import { readBooruFilters } from './services/api/Filters.js';
import { LinkContextMenu } from './components/utils/LinkContextMenu.jsx';
import { routeTitle, siteTitle } from './pageTitle.js';
import { shell } from './tabEvents.js';
import { addressHistory } from './addressHistory.js';
import { boardPath, address, offlineKey } from './boardLinks.js';
import { useLanguage } from './i18n.js';
import { ManagedImage } from './components/utils/ManagedImage.jsx';
import { useEffect, useState, useRef } from 'react';
import { loadHighlights } from './components/home/highlights.js';
import TinySimpleDice from 'tiny-essentials/libs/math/TinySimpleDice';
import { alert } from 'tiny-essentials/webTemplates/bootstrap/5.3/html/BootstrapDialogs';
import TinyRouter from 'tiny-essentials/libs/router/TinyRouter';
import TinyMapCache from 'tiny-essentials/libs/storage/TinyMapCache';
import { waitForTrue } from 'tiny-essentials/basics/promiseUtils';

import { logger } from './Console.mjs';
import { getDbConnStatus, initDatabase } from './db/connection.js';
import { useTheme } from './services/theme.js';

import {
  fetchSingleImage,
  fixImageObj,
  randomImage,
  syncUserGalleryPages,
} from './services/api/Images.js';
import { setMediaBoards } from './services/imageMemory.js';
import { getActiveAccounts } from './services/api/System.js';
import { fetchProfile, resolveProfileId } from './services/api/Profile.js';
import { searchLocalFaves } from './services/api/LocalFaves.js';

import { SearchBar } from './components/search/SearchBar.jsx';
import { ImageGallery, Image } from './components/image/ImageGallery.jsx';
import { SettingsPanel } from './components/settings/SettingsPanel.jsx';
import { NotificationsMode } from './components/home/NotificationsMode.jsx';
import { ImageViewer } from './components/image/ImageViewer.jsx';
import { UserProfile } from './components/user/UserProfile.jsx';
import { Welcome } from './components/home/Welcome.jsx';
import { Error404, ErrorPage } from './components/errors/404.jsx';
import { PaginationBar } from './components/utils/PaginationBar.jsx';
import { SearchControls } from './components/search/SearchControls.jsx';
import { geString, parseQueryResults } from './queries/globalTags.js';
import { WatchedImages } from './components/home/WatchedImages.jsx';
import { updateEmbedMetadata } from './tools/utils.js';
import { swManager } from './sw/browser/sw.mjs';

/**
 * Representation of an image result.
 *
 * @typedef {import('./services/api/Images.jsx').ImageResult} ImageResult - Image with board interaction data.
 */
/**
 * Board image.
 * @typedef {import('./services/api/Images.jsx').ImageObj} ImageObj - Media and metadata shared by search and favorites.
 */
/**
 * Board connection.
 * @typedef {import('./services/api/System.jsx').Account} Account - Account used to query a Philomena instance.
 */
/**
 * Link activation.
 * @typedef {import('react').MouseEvent} MouseEvent - React mouse event from a clickable element.
 */

/**
 * Runs a preset search.
 * @typedef {(e: MouseEvent, query: string, sf: string, sd: string) => void} HandleQuickLinkClick - Receives the click, query, sort field and direction.
 */

/**
 * Cache for images.
 *
 * @type {TinyMapCache<ImageResult>} - Viewer results available for reuse.
 */
const imageCache = new TinyMapCache();

/**
 * Cache for profiles.
 *
 * @type {TinyMapCache<{ booruUrl: string; username: string; slug: string; id: number; }>} - Board identities for previously opened users.
 */
const profileCache = new TinyMapCache();

if (import.meta.env.DEV) window.TinyMapCache = TinyMapCache;
/**
 * Scrolls to the top of the window.
 */
const scrollUp = () => window.scrollTo({ top: 0, behavior: 'smooth' });

/**
 * The main application component.
 */
const App = () => {
  const { t, locale } = useLanguage();
  /**
   * Startup gate.
   * @type {UseStateTemplate<boolean>} - Whether the database and worker are ready.
   */
  const [isReady, setIsReady] = useState(false);
  /**
   * Result count.
   * @type {UseStateTemplate<number>} - Matches across all pages.
   */
  const [totalItems, setTotalItems] = useState(0);

  const [currentImages, setCurrentImages] = useState(
    /** Gallery contents. @type {ImageResult[]} - Results available for navigation. */ ([]),
  );

  const [highlightErrors, setHighlightErrors] = useState(
    /** Current panel error handler. @type {{onErrorCapture?: () => void}} - Empty until panels load. */ ({}),
  );
  const [trendingImages, setTrendingImages] = useState(
    /** Trending feed. @type {ImageResult[]} - Popular images on the home page. */ ([]),
  );

  const [watchedImages, setWatchedImages] = useState(
    /** Watch feed. @type {ImageResult[]} - Home page results for watched tags. */ ([]),
  );

  const [featuredImage, setFeaturedImage] = useState(
    /**
     * Featured selection.
     * @type {{account: Account, image: ImageResult}|null} - Source account and image, or null before selection.
     */ (null),
  );

  /**
   * Database readiness.
   * @type {UseStateTemplate<boolean>} - Whether local data can be queried.
   */
  const [isDbReady, setIsDbReady] = useState(false);

  const [connectedAccounts, setConnectedAccounts] = useState(
    /** Board list. @type {Account[]|null} - Connected accounts or null while loading. */ (null),
  );

  /**
   * Settings visibility.
   * @type {UseStateTemplate<boolean>} - Whether the configuration panel is open.
   */
  const [showSettings, setShowSettings] = useState(false);
  const [offlineSearch, setOfflineSearch] = useState('');

  /**
   * Scanner visibility.
   * @type {UseStateTemplate<boolean>} - Whether notification controls are shown.
   */
  const [showNotifications, setShowNotifications] = useState(false);

  /**
   * Home route.
   * @type {UseStateTemplate<boolean>} - Whether to display the landing page.
   */
  const [isHomepage, setIsHomepage] = useState(true);

  /**
   * Missing route.
   * @type {UseStateTemplate<boolean>} - Whether to render the error view.
   */
  const [is404, setIs404] = useState(false);
  const [routeError, setRouteError] = useState('');

  const [viewingImage, setViewingImage] = useState(
    /** Viewer selection. @type {ImageResult|null} - Open image or null when closed. */ (null),
  );

  /**
   * Loaded range.
   * @type {UseStateTemplate<number>} - Records preceding the loaded range.
   */
  const [rangeOffset, setRangeOffset] = useState(0);
  const gallerySession = useRef(pageSession());
  const emptyBoundary = visibleBoundary(gallerySession.current, boardRanges([], [], 1), 1);
  const loaded = useRef({
    leading: emptyBoundary,
    trailing: emptyBoundary,
    offset: 0,
    total: 0,
    first: 1,
    last: 1,
    ranges: boardRanges([], [], 1),
    pages: new Map(
      /** Track visible images. @type {[string,number][]} - Board keys and source pages. */ ([]),
    ),
  });
  const pending = useRef(new AbortController());
  // A page control requests a new entry. Router events already own their history entry.
  const requestedPage = useRef(0);
  const incomplete = useRef(incompletePages());
  const recentPages = useRef(
    /** Published server IDs retained without image payloads. @type {Map<number,ReturnType<typeof visibleBoundary>>} - Page snapshots for this pane. */ (
      new Map()
    ),
  );
  const anonymousBoards = useRef(new Set());
  const boardFilters = useRef(
    /** Last filter per active board. @type {Map<string,string>} - Saved filter and applicable tag lists. */ (
      new Map()
    ),
  );
  const searchIdentity = useRef('');
  const [retainedBoards, setRetainedBoards] = useState(
    new Set(
      /** Origins whose displayed cards predate the latest failure. @type {string[]} - Initially empty. */ ([]),
    ),
  );
  const [missingPage, setMissingPage] = useState(0);
  const resetIncomplete = () => {
    incomplete.current.clear();
    boardFilters.current.clear();
    recentPages.current.clear();
    setRetainedBoards(new Set());
    setMissingPage(0);
  };
  const [retryingPartial, setRetryingPartial] = useState(false);
  const recoveryPage = useRef(0);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [retryTarget, setRetryTarget] = useState(0);
  const [moreFailed, setMoreFailed] = useState(false);
  const [lastLoaded, setLastLoaded] = useState(1);
  const [firstLoaded, setFirstLoaded] = useState(1);
  const [routeVersion, reloadRoute] = useState(0);
  const pageLimit = 50;
  useEffect(() => () => pending.current.abort(), []);

  /**
   * Gallery position.
   * @type {UseStateTemplate<number>} - One-based page number.
   */
  const [currentPage, setCurrentPage] = useState(1);

  /**
   * Pagination bound.
   * @type {UseStateTemplate<number>} - Pages available for the current search.
   */
  const [totalPages, setTotalPages] = useState(1);

  /**
   * Search expression.
   * @type {UseStateTemplate<string>} - Tags submitted to the gallery.
   */
  const [searchQuery, setSearchQuery] = useState('');

  /**
   * Search source.
   * @type {UseStateTemplate<string>} - Remote boards or local favorites.
   */
  const [searchMode, setSearchMode] = useState('api');

  const [failedBoards, setFailedBoards] = useState(
    /**
     * Partial failures.
     * @type {import('./services/api/Images.js').GalleryFailure[]} - Boards that could not complete the search.
     */ ([]),
  );

  /**
   * Search progress.
   * @type {UseStateTemplate<boolean>} - Whether results are being loaded.
   */
  const [isSearching, setIsSearching] = useState(false);

  /**
   * Random selection.
   * @type {UseStateTemplate<boolean>} - Whether a random image request is pending.
   */
  const [isRandomizing, setIsRandomizing] = useState(false);

  const isDark = useTheme();

  const [viewingProfile, setViewingProfile] = useState(
    /**
     * Profile selection.
     * @type {{ booruUrl: string, username: string, slug: string, id: number }|null} - User to display or null when closed.
     */ (null),
  );

  /**
   * Board selection.
   * @type {UseStateTemplate<string[]>} - Board URLs included in searches.
   */
  const [visibleBoorus, setVisibleBoorus] = useState(() => {
    return storage.boards() ?? [];
  });

  const [selectedLinkAccount, setSelectedLinkAccount] = useState(
    /**
     * Link destination.
     * @type {Account|null} - Account used for board links when selected.
     */ (null),
  );

  /**
   * Result ordering.
   * @type {UseStateTemplate<string>} - Field used to compare images.
   */
  const [sortField, setSortField] = useState('created_at');

  /**
   * Sort order.
   * @type {UseStateTemplate<string>} - Ascending or descending traversal.
   */
  const [sortDirection, setSortDirection] = useState('desc');

  // --- Infinite Scroll States ---
  /**
   * Pagination preference.
   * @type {UseStateTemplate<boolean>} - Whether scrolling loads further results.
   */
  const [isInfiniteScroll, setIsInfiniteScroll] = useState(() => {
    return storage.getBool('app_infiniteScroll') === true;
  });

  /**
   * Append progress.
   * @type {UseStateTemplate<boolean>} - Whether the next batch is pending.
   */
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  /**
   * Request throttle.
   * @type {UseStateTemplate<boolean>} - Whether gallery loading hit a rate limit.
   */
  const [galleryRateLimited, setGalleryRateLimited] = useState(false);

  /**
   * Startup guard.
   * @type {Ref<boolean>} - Tracks initialization across renders.
   */
  const hasInitialized = useRef(false);

  /**
   * Navigation controller.
   * @type {Ref<null|TinyRouter>} - Router instance once mounted.
   */
  const router = useRef(null);
  const lastVisit = useRef('');
  const [resolvedPath, setResolvedPath] = useState('');

  /**
   * Return route.
   * @type {Ref<string | null>} - Gallery path saved before opening a detail view.
   */
  const galleryPath = useRef(null);
  /**
   * Scroll restoration.
   * @type {Ref<string | null>} - Card identifier to focus after navigating back.
   */
  const returnToCard = useRef(null);
  const returnToEmptyGallery = useRef(false);
  /** Synchronize visible rows, navigation and pending controls with the active filters.
   * @param {string[]} boards - Active remote origins for this search.
   * @returns {{filters:Record<string,string>,changed:Set<string>}} - Saved choices and invalidated origins.
   */
  const checkFilters = (boards) => {
    const ids = readBooruFilters();
    const filters = Object.fromEntries(
      boards.map((url) => [
        url,
        JSON.stringify([
          ids[url] ?? null,
          anonymousBoards.current.has(url) ? anonymousTags(url, '') : undefined,
        ]),
      ]),
    );
    const changed = new Set(
      /** Changed origins. @type {string[]} - Empty until a prior choice differs. */ ([]),
    );
    for (const origin of boards) {
      const filter = filters[origin] ?? null;
      if (boardFilters.current.has(origin) && boardFilters.current.get(origin) !== filter) {
        forgetBoard(incomplete.current, recentPages.current, origin);
        changed.add(origin);
      }
      boardFilters.current.set(origin, filter);
    }
    if (changed.size) {
      const range = loaded.current;
      const removed = [...changed].filter((origin) => range.ranges.has(origin));
      const limit = pruneGallery(range, changed);
      setTotalPages(limit);
      // Remember the destination under the new filters, without carrying over old IDs.
      if (!range.pages.size && range.total && currentPage > limit && removed.length) {
        const gap = incomplete.current.get(currentPage);
        if (gap) for (const origin of removed) gap.failed.add(origin);
        else
          recordIncomplete(
            incomplete.current,
            currentPage,
            null,
            removed.map((origin) => ({ origin })),
            new Map(),
            range.ranges,
          );
      }
      setTotalItems(range.total);
      setRangeOffset(range.offset);
      setCurrentImages((rows) => rows.filter((row) => !changed.has(row.booruUrl)));
      setTrendingImages((rows) => rows.filter((row) => !changed.has(row.booruUrl)));
      setWatchedImages((rows) => rows.filter((row) => !changed.has(row.booruUrl)));
      setRetainedBoards(
        (previous) => new Set([...previous].filter((origin) => !changed.has(origin))),
      );
      setFailedBoards((previous) => previous.filter((failure) => !changed.has(failure.origin)));
      setMissingPage(nextIncomplete(incomplete.current, currentPage));
      if (retryTarget && !failedBoards.some((failure) => !changed.has(failure.origin)))
        setRetryTarget(0);
      if (returnToCard.current && !range.pages.has(returnToCard.current))
        returnToCard.current = null;
    }
    return { filters, changed };
  };
  const hasSynced = useRef(false);

  /**
   * Initial navigation.
   * @type {Ref<boolean>} - Tracks the first page load.
   */
  const isFirstLoad = useRef(true);

  // Refs for Dropdown, Sync control and Infinite Scroll
  const booruDropdownRef = useRef(
    /** Board picker. @type {HTMLDivElement | null} - Dropdown element used for click detection. */ (
      null
    ),
  );
  const lastSyncedBoorus = useRef(visibleBoorus);

  /**
   * Scroll sentinel.
   * @type {Ref<HTMLDivElement|null>} - Element observed to load another page.
   */
  const galleryObserverTarget = useRef(null);

  const lastGalleryFetchTime = useRef(0);

  // Synchronize Infinite Scroll Setting
  useEffect(() => {
    storage.setBool('app_infiniteScroll', isInfiniteScroll);
  }, [isInfiniteScroll]);

  // Synchronizes document <title> with the active view
  useEffect(() => {
    const baseTitle = siteTitle;
    let description = t('siteDescription');
    let img = `${location.origin}/img/repository-open-graph-template.jpg`;

    if (is404 && routeError) {
      document.title = t('apiFetch') + ' · ' + baseTitle;
    } else if (is404) {
      document.title = t('notFoundTitle', { title: baseTitle });
      description = t('missingRoute');
    } else if (showSettings) {
      document.title = t('settingsTitle', { title: baseTitle });
      description = t('settingsDescription');
    } else if (showNotifications) {
      document.title = t('notificationsTitle', { title: baseTitle });
      description = t('notificationsDescription');
    } else if (viewingProfile) {
      document.title = t('profileTitle', { user: viewingProfile.username, title: baseTitle });
      // if (viewingProfile.avatarUrl) img = viewingProfile.avatarUrl;
    } else if (viewingImage) {
      const tagSnippet =
        viewingImage.tags && viewingImage.tags.length > 0
          ? ` - ${viewingImage.tags.join(', ')}`
          : '';
      document.title = t('imageTitle', { id: viewingImage.id, tags: tagSnippet, title: baseTitle });
      description = t('imageDescription', { user: viewingImage.uploader });
      if (viewingImage.representations.thumb) img = viewingImage.representations.thumb;
    } else if (location.pathname === '/search') {
      document.title = routeTitle(location.pathname + location.search);
      description = t('searchDescription');
    } else {
      document.title = shell && location.pathname === '/' ? routeTitle('/') : baseTitle;
    }

    const urlQuery = new URLSearchParams(location.search);
    const currentRoute = location.pathname + (urlQuery.size ? '?' + urlQuery : '');
    if (resolvedPath === currentRoute && shell) {
      const boards = (connectedAccounts || []).map((a) => a.booruUrl);
      const url = address(resolvedPath, boards, is404 ? undefined : viewingProfile?.slug);
      shell.winEmit('page', { path: resolvedPath, title: document.title, address: url });
      if (is404) lastVisit.current = '';
      else if (lastVisit.current !== resolvedPath) {
        const path = boardPath(url, boards, true);
        if (path) {
          lastVisit.current = resolvedPath;
          // Rebuild app links to discard unsupported query parameters.
          const safeUrl =
            new URL(url).origin === location.origin ? new URL(path, location.origin).href : url;
          void addressHistory({ url: safeUrl, title: document.title });
        }
      }
    }
    updateEmbedMetadata({
      url: location.href,
      title: document.title,
      description,
      image: img,
    });
  }, [
    connectedAccounts,
    resolvedPath,
    routeError,
    locale,
    showSettings,
    showNotifications,
    viewingProfile,
    viewingImage,
    isHomepage,
    searchQuery,
    is404,
  ]);

  // Handle Forward/Back button navigation internally
  useEffect(() => {
    if (!isDbReady) return;

    /**
     * Resets shared pagination states for infinite scroll
     */
    const resetSharedPagination = () => {
      setGalleryRateLimited(false);
      lastGalleryFetchTime.current = 0;
    };

    let navigation = 0;
    router.current = new TinyRouter({
      debugMode: import.meta.env.DEV,
      useLogColors: true,
      onRouteChanged: ({ path, query }) => {
        if (path !== location.pathname) return;
        setResolvedPath(path + (query.size ? '?' + query : ''));
        resetSharedPagination();
        if (!returnToCard.current) scrollUp();
      },
      onRouteNotFound: ({ path, query }) => {
        setShowSettings(false);
        setShowNotifications(false);
        navigation++;
        setResolvedPath(path + (query.size ? '?' + query : ''));
        resetSharedPagination();
        setIs404(true);
        scrollUp();
      },
    });

    // ROUTE: HOME
    router.current.add('/', async () => {
      setIsHomepage(true);
      setShowSettings(false);
      setShowNotifications(false);
      setViewingImage(null);
      setViewingProfile(null);
      if (returnToCard.current || returnToEmptyGallery.current) {
        returnToEmptyGallery.current = false;
        return;
      }
      resetIncomplete();
      setSearchQuery('');
      setSortField('created_at');
      setSortDirection('desc');
      setCurrentPage(1);
      setIs404(false);
      setSearchMode('api');
      reloadRoute((v) => v + 1);
      hasSynced.current = false; // Force recharge the main gallery if necessary
    });

    // ROUTE: SETTINGS
    router.current.add('/settings', async (match) => {
      resetIncomplete();
      gallerySession.current.clear();
      setOfflineSearch(offlineKey(match.query.get('opfs')));
      setShowSettings(true);
      setShowNotifications(false);
      setIs404(false);
    });

    // ROUTE: NOTIFICATIONS
    router.current.add('/notifications', async () => {
      resetIncomplete();
      setShowNotifications(true);
      setShowSettings(false);
      setIs404(false);
    });

    // ROUTE: SEARCH
    router.current.add('/search', async (match) => {
      // Keep the loaded pages and ordering intact when closing the viewer.
      if (returnToCard.current || returnToEmptyGallery.current) {
        returnToEmptyGallery.current = false;
        setIsHomepage(false);
        setViewingImage(null);
        return;
      }
      const q = match.query.get('q') || geString;
      const sf = match.query.get('sf') || 'created_at';
      const sd = match.query.get('sd') || 'desc';
      const p = parsePage(match.query.get('page'));
      const m = match.query.get('mode') || 'api';

      setSearchQuery(q);
      setSortField(sf);
      setSortDirection(sd);
      setCurrentPage(p);
      setSearchMode(m);
      setIsHomepage(false);
      setViewingImage(null);
      setViewingProfile(null);
      setShowSettings(false);
      setShowNotifications(false);
      setIs404(false);
      reloadRoute((v) => v + 1);
      hasSynced.current = false; // Force reload the search
    });

    // ROUTE: IMAGE VIEW
    router.current.add('/:host/images/:id', async (match) => {
      const request = navigation;
      const { host, id } = match.params;
      const cacheKey = `${host}_${id}`;

      const disableOldPage = () => {
        setIsHomepage(false);
        setShowSettings(false);
        setShowNotifications(false);
        setIs404(false);
      };

      /**
       * Opens the requested image.
       * @param {ImageResult} imgData - Cached or freshly fetched viewer result.
       */
      const startPage = (imgData) => {
        setViewingProfile(null);
        setViewingImage(imgData);
      };

      // 1. Attempt to retrieve from cache first
      const cachedImg = imageCache.get(cacheKey);
      if (cachedImg) {
        logger.log(`[Cache] [${host}] Image ${id} retrieved from cache.`);
        disableOldPage();
        startPage(cachedImg);
        return; // Stop here to avoid unnecessary fetch
      }

      // 2. If not in cache, fetch from API
      const accounts = await getActiveAccounts();
      if (navigation !== request) return;
      setConnectedAccounts(accounts);
      const acc = accounts.find((a) => new URL(a.booruUrl).hostname === host);

      if (acc) {
        disableOldPage();
        const imgData = await fetchSingleImage(acc.booruUrl, acc.apiKey, id, (message) => {
          if (navigation === request) setRouteError(message);
        });
        if (navigation !== request) return;
        if (imgData) {
          // 3. Save to cache for future use
          imageCache.set(cacheKey, imgData);
          startPage(imgData);
        } else {
          setIs404(true);
        }
      } else {
        setIs404(true);
      }
    });

    // ROUTE: PROFILE
    router.current.add('/:host/profiles/:id', async (match) => {
      const request = navigation;
      const { host } = match.params;
      const accounts = await getActiveAccounts();
      if (navigation !== request || location.pathname !== match.path) return;
      setConnectedAccounts(accounts);
      const acc = accounts.find((account) => new URL(account.booruUrl).hostname === host);
      if (!acc) {
        setIs404(true);
        return;
      }
      const segment = match.path.slice(match.path.lastIndexOf('/') + 1);
      const id = /^\d+$/.test(segment)
        ? Number(segment)
        : await resolveProfileId(acc.booruUrl, segment, (message) => {
            if (navigation === request && location.pathname === match.path) setRouteError(message);
          });
      if (navigation !== request || location.pathname !== match.path) return;
      if (!id || !Number.isSafeInteger(id)) {
        setIs404(true);
        return;
      }

      const cacheKey = `${host}_${id}`;
      let profile = profileCache.get(cacheKey);
      if (!profile) {
        const data = await fetchProfile(acc.booruUrl, id, (message) => {
          if (navigation === request && location.pathname === match.path) setRouteError(message);
        });
        if (navigation !== request || location.pathname !== match.path) return;
        if (!data) {
          setIs404(true);
          return;
        }
        profile = {
          booruUrl: acc.booruUrl,
          username: data.name,
          slug: data.slug || data.name,
          id: data.id,
        };
        profileCache.set(cacheKey, profile);
      }

      const path = `/${host}/profiles/${id}`;
      if (path !== match.path) {
        // Keep the lookup and its numeric destination in a single history entry.
        history.replaceState(history.state, '', path + location.search);
        setResolvedPath(path + (match.query.size ? '?' + match.query : ''));
        resetSharedPagination();
        scrollUp();
      }
      setIsHomepage(false);
      setShowSettings(false);
      setShowNotifications(false);
      setIs404(false);
      setViewingImage(null);
      setViewingProfile(profile);
    });

    router.current.on('BeforeRouteChanged', () => {
      requestedPage.current = 0;
      navigation++;
      if (!isFirstLoad.current) {
        pending.current.abort();
        setIsFetchingMore(false);
        setIsSearching(false);
      }
      setRouteError('');
      shell?.winEmit('routing', { title: routeTitle(location.pathname + location.search) });
    });
    router.current.start();
    if (!shell) return;
    const selectPane = () => shell?.winEmit('select-pane', null);
    const unloading = () => shell?.winEmit('unloading', null);
    window.addEventListener('pagehide', unloading);
    window.addEventListener('pointerdown', selectPane, true);
    window.addEventListener('focusin', selectPane);
    /** Restore a local route selected by the shell.
     * @param {{path:string}} destination - Full local route from the selected pane.
     */
    const navigate = ({ path }) => {
      if (/^\/(?![\/\\])/.test(path)) router.current?.navigate(path);
    };
    shell.on('win:navigate', navigate);
    return () => {
      shell?.off('win:navigate', navigate);
      window.removeEventListener('pagehide', unloading);
      window.removeEventListener('pointerdown', selectPane, true);
      window.removeEventListener('focusin', selectPane);
    };
  }, [isDbReady]);

  // Leave the preference absent until boards are available or the user clears a selection.
  useEffect(() => {
    if (visibleBoorus.length || storage.boards() !== null)
      storage.save('app_visibleBoorus', visibleBoorus);
  }, [visibleBoorus]);

  /** Supersede any pending gallery work in this pane. */
  const beginRequest = () => {
    pending.current.abort();
    pending.current = new AbortController();
    setIsFetchingMore(false);
    setMoreFailed(false);
    return pending.current.signal;
  };

  /** Commit a successful page control once, or update the current automatic page.
   * @param {number} page - Valid one-based page.
   * @param {boolean} push - Whether this navigation came from a page control.
   */
  const commitPage = (page, push) => {
    const fromHome = push && location.pathname === '/';
    if (location.pathname !== '/search' && !fromHome) return;
    if (fromHome && page === 1) return;
    const params = new URLSearchParams(fromHome ? '' : location.search);
    if (page === 1 && !params.has('page')) return;
    const previous = parsePage(params.get('page'));
    params.set('page', String(page));
    const path = '/search?' + params;
    if (push && previous !== page) {
      history.pushState({}, '', path);
      setIsHomepage(false);
      setGalleryRateLimited(false);
      lastGalleryFetchTime.current = 0;
      scrollUp();
    } else history.replaceState(history.state, '', path);
    setResolvedPath(path);
  };

  /** Request a single synchronized page, independent of previous cache contents.
   * @param {number} page - One-based destination.
   * @param {AbortSignal} signal - Current pane request.
   * @param {string[]} [boards] - Selected origins.
   * @param {string} [query] - User expression.
   * @param {string} [sf] - Sort field.
   * @param {string} [sd] - Sort direction.
   * @param {string} [mode] - Local favorites or API.
   * @param {boolean} [restore] - Restore a route that already owns the address bar.
   * @param {import('./services/api/Images.js').RedirectChecks} [checks] - Size probes scoped to this load and its redirects.
   * @param {ReturnType<typeof visibleBoundary>[]} [retryBoundary] - Failed boards only when recovering a partial destination.
   */
  const requestPage = async (
    page,
    signal,
    boards = visibleBoorus,
    query = searchQuery,
    sf = sortField,
    sd = sortDirection,
    mode = searchMode,
    restore = false,
    checks,
    retryBoundary,
  ) => {
    const options = { query: parseQueryResults(query.trim() || geString), page, sf, sd };
    if (mode === 'local_fav') {
      const { images, total } = await searchLocalFaves({
        ...options,
        boorusToUse: boards.length || storage.boards() !== null ? boards : undefined,
        limit: pageLimit,
      });
      return {
        images,
        failedBoards: [],
        ranges: boardRanges([], [], page),
        ...pageBounds([total], page, pageLimit),
      };
    }
    const range = loaded.current;
    return syncUserGalleryPages({
      ...options,
      restore,
      checks,
      boundary:
        retryBoundary ??
        (page === range.last + 1
          ? range.trailing
          : page === range.first - 1
            ? range.leading
            : undefined),
      allowedBoorus: boards,
      signal,
      session: gallerySession.current,
    });
  };

  /** Commit only the latest page and retain both ends of an accumulated range.
   * @param {Awaited<ReturnType<typeof requestPage>>} result - Complete response for one requested page.
   * @param {number} page - Remote page represented by the response.
   * @param {boolean} [append] - Merge with adjacent loaded pages.
   * @param {boolean} [push] - Add a history entry for an accepted page control.
   * @param {ReturnType<typeof pageTransition>} [move] - Source to retain if any destination board fails.
   */
  const displayPage = (result, page, append = false, push = false, move = null) => {
    const { images, failedBoards, totalCount, totalPages, offset } = result;
    const range = loaded.current;
    setRetryTarget(0);
    recoveryPage.current = 0;
    if (!append) {
      range.pages.clear();
      setNeedsRefresh(false);
    }
    const fresh = images.filter((img) => {
      const key = imageKey(img);
      if (range.pages.has(key)) return false;
      range.pages.set(key, page);
      return true;
    });
    const prepend = append && page < range.first;
    if (!append) range.ranges.clear();
    for (const [origin, batch] of result.ranges) {
      const previous = range.ranges.get(origin);
      range.ranges.set(origin, {
        ...batch,
        start: previous && !prepend ? previous.start : batch.start,
        end: previous && prepend ? previous.end : batch.end,
      });
    }
    const boundary = visibleBoundary(gallerySession.current, result.ranges, page);
    const previous = incomplete.current.get(page);
    const retainedOrigins = new Set();
    for (const { origin } of failedBoards) {
      const retained = previous?.shown.get(origin);
      if (
        retained &&
        result.ranges.has(origin) &&
        retained.identity === gallerySession.current.get(origin)?.identity
      ) {
        boundary.set(origin, retained);
        retainedOrigins.add(origin);
      }
    }
    setRetainedBoards(retainedOrigins);
    recordIncomplete(
      incomplete.current,
      page,
      move,
      failedBoards,
      boundary,
      result.ranges,
      recentPages.current,
      gallerySession.current,
    );
    setMissingPage(nextIncomplete(incomplete.current, page));
    if (!append || prepend) {
      range.leading = boundary;
      range.first = page;
      range.offset = offset;
      setFirstLoaded(page);
      setRangeOffset(offset);
    }
    if (!append || !prepend) {
      range.trailing = boundary;
      range.last = page;
      setLastLoaded(page);
    }
    range.total = totalCount;
    setCurrentImages((prev) =>
      !append ? fresh : prepend ? [...fresh, ...prev] : [...prev, ...fresh],
    );
    setFailedBoards(failedBoards);
    setTotalItems(totalCount);
    setTotalPages(totalPages);
    setCurrentPage(page);
    commitPage(page, push);
    return fresh;
  };

  /** Keep every visible interval intact when a returning board would skip earlier rows.
   * @param {Awaited<ReturnType<typeof requestPage>>} batch - Next page before publication.
   * @param {number} page - One-based destination, including explicit jumps.
   * @returns {boolean} - Whether Refresh should restart at the first missing interval.
   */
  const blockedByGap = (batch, page) => {
    const range = loaded.current;
    if (page !== range.last + 1) return false;
    const restart = resumedBoardPage(range.ranges, batch.ranges);
    if (!restart) return false;
    recoveryPage.current = restart;
    setNeedsRefresh(true);
    setFailedBoards([]);
    setRetryTarget(0);
    return true;
  };

  /** Load the gallery and the optional watched feed.
   * @param {string[]} boards - Selected origins.
   * @param {AbortSignal} signal - Canceled when the route changes.
   * @param {number} [page] - Requested page.
   * @param {string} [query] - Search terms.
   * @param {string} [sf] - Sort field.
   * @param {string} [sd] - Sort direction.
   * @param {string} [mode] - Search source.
   * @param {boolean} [home] - Include the watched feed for the default Home query.
   * @param {boolean} [push] - Commit the destination only after verifying the move.
   * @param {import('./services/api/Images.js').RedirectChecks} [checks] - Shared only while clamping this request to the last page.
   */
  const loadGallery = async (
    boards,
    signal,
    page = currentPage,
    query = searchQuery,
    sf = sortField,
    sd = sortDirection,
    mode = searchMode,
    home = isHomepage,
    push = false,
    checks = new Map(),
  ) => {
    const saved = incomplete.current.get(page);
    const retry = saved?.move;
    const boundaries = recoveryBoundaries(incomplete.current, page, gallerySession.current);
    const range = loaded.current;
    const forward = page > range.last;
    const move =
      retry ??
      (push
        ? pageTransition(
            gallerySession.current,
            range.ranges,
            forward ? range.trailing : range.leading,
            forward ? range.last : range.first,
            page,
          )
        : null);
    const returning =
      push &&
      !range.pages.size &&
      range.total > 0 &&
      currentPage > totalPages &&
      page <= totalPages;
    const selected = returning
      ? availableOrigins(range.ranges).filter((origin) => boards.includes(origin))
      : boards;
    const special = home && mode === 'api' && (!query.trim() || query === geString);
    const [main, watched] = await Promise.all([
      requestPage(page, signal, selected, query, sf, sd, mode, !push && !saved, checks, boundaries),
      special
        ? syncUserGalleryPages({
            query: parseQueryResults('my:watched'),
            allowedBoorus: boards,
            signal,
          })
        : null,
    ]);
    if (signal.aborted) return;
    const { filters: latestFilters } = checkFilters(mode === 'api' ? boards : []);
    // A parallel homepage panel may finish after another panel has checked its filters.
    for (const batch of [main, watched]) {
      if (!batch || !('usedFilters' in batch)) continue;
      for (const [origin, id] of batch.usedFilters) {
        if (id === (latestFilters[origin] ?? null) || !batch.ranges.delete(origin)) continue;
        batch.images = batch.images.filter((image) => image.booruUrl !== origin);
        batch.failedBoards.push({
          origin,
          hostname: new URL(origin).hostname,
          message: t('apiFetch'),
        });
        const intervals = [...batch.ranges.values()];
        Object.assign(
          batch,
          pageBounds(
            intervals.map((row) => row.total),
            page,
            intervals.map((row) => row.size),
          ),
        );
      }
    }
    let restart = recoveredGap(incomplete.current, page, main.ranges, gallerySession.current);
    if (push && page === range.last + 1) {
      const gap = resumedBoardPage(range.ranges, main.ranges);
      if (gap) restart = Math.min(restart || gap, gap);
    }
    if (
      saved &&
      changedDestination(
        saved.shown,
        visibleBoundary(gallerySession.current, main.ranges, page),
        main.ranges,
        gallerySession.current,
      )
    ) {
      restart = Math.min(restart || page, page, retry?.source ?? page);
    }
    if (retry) {
      const sources = new Map(retry.ranges);
      for (const [origin, previous] of sources) {
        if (gallerySession.current.get(origin)?.identity !== retry.identities.get(origin)) {
          sources.delete(origin);
          continue;
        }
        const next = main.ranges.get(origin);
        if (next && next.size !== previous.size) restart = 1;
      }
      if (retry.source < page) {
        const gap = resumedBoardPage(sources, main.ranges);
        if (gap) restart = Math.min(restart || gap, gap);
      }
    }
    const failedMove =
      (push || saved) &&
      main.failedBoards.length &&
      !main.images.length &&
      (loaded.current.pages.size || push);
    if (restart || failedMove || main.failedBoards.some((failure) => failure.sourcePage)) {
      // Keep the URL, counters and cards on the same side of an unverified transition.
      const shifted = main.failedBoards.some((failure) => failure.sourcePage && failure.overlap);
      if (shifted && saved) {
        for (const failure of main.failedBoards) {
          if (failure.sourcePage && failure.overlap)
            restart = Math.min(restart || page, page, failure.sourcePage);
        }
      }
      // History already changed the URL. Publish only the destination's available cards.
      if (saved && !push && (range.first !== page || range.last !== page)) {
        displayPage(main, page, false, false, move);
      }
      recoveryPage.current = restart;
      const refresh = shifted || !!restart;
      setNeedsRefresh(refresh);
      setFailedBoards(refresh ? [] : main.failedBoards);
      setRetryTarget(refresh || (!push && saved) ? 0 : page);
      return;
    }
    if (page > main.totalPages && !main.failedBoards.length) {
      return await loadGallery(
        boards,
        signal,
        main.totalPages,
        query,
        sf,
        sd,
        mode,
        home,
        push,
        checks,
      );
    }
    // Retain only cards from this exact destination, never from another page or search.
    if (saved && !push && range.first === page && range.last === page) {
      const retained = new Set();
      for (const { origin } of main.failedBoards) {
        const edge = saved.shown.get(origin);
        const interval = saved.ranges.get(origin);
        if (!edge || !interval || edge.identity !== gallerySession.current.get(origin)?.identity)
          continue;
        retained.add(origin);
        main.ranges.set(origin, interval);
      }
      if (retained.size) {
        main.images.push(...currentImages.filter((image) => retained.has(image.booruUrl)));
        orderImages(main.images, sf, sd);
        const intervals = [...main.ranges.values()];
        Object.assign(
          main,
          pageBounds(
            intervals.map((row) => row.total),
            page,
            intervals.map((row) => row.size),
          ),
        );
      }
    }
    displayPage(main, page, false, push, move);

    setWatchedImages(watched?.images ?? []);
  };

  /**
   * Restart a changed board selection at the first page.
   * @param {string[]} newBoorus - Board URLs chosen in the picker.
   */
  const applyBooruChanges = (newBoorus) => {
    const oldSet = new Set(lastSyncedBoorus.current);
    const newSet = new Set(newBoorus);
    const isSame = oldSet.size === newSet.size && [...oldSet].every((x) => newSet.has(x));

    if (isSame) return;

    resetIncomplete();
    gallerySession.current.clear();
    lastSyncedBoorus.current = newBoorus;
    setFeaturedImage(null);
    setSelectedLinkAccount(connectedAccounts?.find((a) => newBoorus.includes(a.booruUrl)) ?? null);
    if (location.pathname === '/search' && currentPage !== 1) {
      changePage(1);
      return;
    }
    setCurrentPage(1);
    hasSynced.current = false;
    reloadRoute((v) => v + 1);
  };

  // The dropdown mounts after startup and can remount when leaving Settings.
  useEffect(() => {
    const dropdown = booruDropdownRef.current;
    if (!dropdown) return;

    const handleHidden = () => applyBooruChanges(visibleBoorus);
    dropdown.addEventListener('hidden.bs.dropdown', handleHidden);
    return () => dropdown.removeEventListener('hidden.bs.dropdown', handleHidden);
  });

  /** Keep cards, range and totals together when a live result set changes.
   * @param {Awaited<ReturnType<typeof requestPage>>} batch - Incoming page of gallery results.
   * @param {boolean} prepend - Whether the user is browsing backwards.
   * @returns {boolean} - True when the incoming batch can extend this snapshot.
   */
  const canExtend = (batch, prepend) => {
    const { offset, total, pages } = loaded.current;
    const overlaps = batch.images.some((image) => pages.has(imageKey(image)));
    const action =
      overlaps || !continuousBoards(loaded.current.ranges, batch.ranges, prepend)
        ? 'refresh'
        : adjacentAction({ offset, count: pages.size, total }, batch, prepend);
    if (action === 'refresh') setNeedsRefresh(true);
    if (action === 'retry') {
      // Recheck exhausted boards instead of replaying the same empty batch.
      for (const board of gallerySession.current.values()) board.recheck = true;
      setMoreFailed(true);
    }
    return action === 'merge';
  };

  /**
   * Infinite scroll specific function: Appends the next page silently
   */
  const loadNextPage = async () => {
    const page = lastLoaded + 1;
    if (
      needsRefresh ||
      isFetchingMore ||
      isSearching ||
      page > totalPages ||
      location.pathname !== '/search'
    )
      return;
    if (searchMode === 'api' && checkFilters(visibleBoorus).changed.size) {
      setNeedsRefresh(true);
      return;
    }
    const signal = beginRequest();
    setIsFetchingMore(true);
    lastGalleryFetchTime.current = Date.now();
    try {
      const result = await requestPage(page, signal);
      if (signal.aborted) return;
      if (searchMode === 'api' && checkFilters(visibleBoorus).changed.size) {
        setNeedsRefresh(true);
        return;
      }
      if (blockedByGap(result, page)) return;
      if (result.failedBoards.some((board) => board.overlap)) {
        setNeedsRefresh(true);
        setMoreFailed(false);
        setFailedBoards([]);
        return;
      }
      if (result.failedBoards.length) {
        setFailedBoards(result.failedBoards);
        setMoreFailed(true);
        return;
      }
      if (!canExtend(result, false)) return;
      displayPage(result, page, true);
    } catch (error) {
      if (!signal.aborted) {
        logger.error(error);
        setMoreFailed(true);
      }
    } finally {
      if (!signal.aborted) setIsFetchingMore(false);
    }
  };

  const changeScrollMode = (
    /** Select continuous loading. @type {boolean} - New preference. */ enabled,
  ) => {
    setIsInfiniteScroll(enabled);
    if (!enabled) refreshHomepage();
  };

  /** Retry the same search without forgetting the IDs that exposed a conflict. */
  const retryGallery = () => {
    hasSynced.current = false;
    reloadRoute((v) => v + 1);
  };

  /** Rebuild the entire gallery after an explicit refresh or a context change. */
  const refreshHomepage = () => {
    if (recoveryPage.current) {
      requestedPage.current = recoveryPage.current;
      recoveryPage.current = 0;
    }
    resetIncomplete();
    gallerySession.current.clear();
    retryGallery();
  };

  useEffect(() => {
    /**
     * Initializes the application.
     * @returns {Promise<void>} - Resolves after the startup attempt finishes.
     */
    const setupEnvironment = async () => {
      if (!hasInitialized.current) {
        hasInitialized.current = true;
        await initDatabase();

        setIsDbReady(true);
      }

      if (
        !showSettings &&
        (!showNotifications || isFirstLoad.current) &&
        isDbReady &&
        !hasSynced.current
      ) {
        hasSynced.current = true;
        const target = requestedPage.current;
        setRetryingPartial(
          !target && loaded.current.first === currentPage && incomplete.current.has(currentPage),
        );
        requestedPage.current = 0;
        const signal = beginRequest();
        setIsSearching(true);

        try {
          const accounts = await getActiveAccounts();
          if (signal.aborted) return;
          anonymousBoards.current = new Set(
            accounts.filter((a) => !a.apiKey?.trim()).map((a) => a.booruUrl),
          );
          setMediaBoards(accounts.map((account) => account.booruUrl));
          setConnectedAccounts(accounts);

          let activeUrls = visibleBoorus;
          // Only initialize a missing preference or replace a stale, nonempty selection.
          if (
            accounts.length > 0 &&
            (storage.boards() === null || activeUrls.length > 0) &&
            !accounts.some((a) => activeUrls.includes(a.booruUrl))
          ) {
            activeUrls = accounts.map((a) => a.booruUrl);
            setVisibleBoorus(activeUrls);
          }

          // === DEEP LINK PARSING ON INITIAL LOAD ===
          const path = location.pathname;
          const params = new URLSearchParams(location.search);
          let initialQuery = searchQuery.trim() === '' ? geString : searchQuery;
          let isDeepLinkSpecial = false;
          let skipMainSync = false; // Lock to prevent unnecessary API calls at boot

          let initialSf = sortField;
          let initialSd = sortDirection;
          let initialPage = target || currentPage;
          let initialMode = searchMode;

          if (isFirstLoad.current) {
            if (path === '/settings' || path === '/notifications') {
              isDeepLinkSpecial = true;
              skipMainSync = true;
              setIs404(false);
            } else if (path.startsWith('/search')) {
              const q = params.get('q') || geString;
              initialSf = params.get('sf') || 'created_at';
              initialSd = params.get('sd') || 'desc';
              initialPage = parsePage(params.get('page'));
              initialMode = params.get('mode') || 'api';

              setSearchQuery(q);
              setSortField(initialSf);
              setSortDirection(initialSd);
              setCurrentPage(initialPage);
              setSearchMode(initialMode);
              initialQuery = q;
              setIsHomepage(false);
              isDeepLinkSpecial = true;
              setIs404(false);
            } else if (path !== '/' && path !== '') {
              const imgMatch = path.match(/^\/([^/]+)\/images\/(\d+)/);
              const profMatch = path.match(/^\/([^/]+)\/profiles\/([^/]+)/);

              const match = imgMatch ?? profMatch;
              if (match) {
                const host = match[1];
                const acc = accounts.find((a) => new URL(a.booruUrl).hostname === host);

                if (acc) {
                  setIsHomepage(false);
                  isDeepLinkSpecial = true;
                  skipMainSync = true;
                  // The router owns detail requests and their error state, including on reload.
                  if (imgMatch) {
                    // Pre-load memory of search navigation in case user exits image
                    const q = params.get('q') || geString;
                    initialSf = params.get('sf') || 'created_at';
                    initialSd = params.get('sd') || 'desc';
                    initialPage = parsePage(params.get('page'));
                    initialMode = params.get('mode') || 'api';

                    setSearchQuery(q);
                    setSortField(initialSf);
                    setSortDirection(initialSd);
                    setCurrentPage(initialPage);
                    setSearchMode(initialMode);
                    initialQuery = q;

                    setIsHomepage(
                      q === geString &&
                        initialSf === 'created_at' &&
                        initialSd === 'desc' &&
                        initialPage === 1 &&
                        initialMode === 'api',
                    );
                  }
                } else {
                  setIsHomepage(false);
                  setIs404(true);
                  skipMainSync = true;
                  isDeepLinkSpecial = true;
                }
              } else {
                setIsHomepage(false);
                setIs404(true);
                skipMainSync = true;
                isDeepLinkSpecial = true;
              }
            }
          }

          isFirstLoad.current = false;
          if (!skipMainSync) {
            // Page-only history changes keep unresolved intervals in the same pane.
            const identity = JSON.stringify([
              initialQuery,
              initialSf,
              initialSd,
              initialMode,
              pageLimit,
              accounts
                .filter((a) => activeUrls.includes(a.booruUrl))
                .map((a) => [a.booruUrl, a.id])
                .sort(),
            ]);

            if (searchIdentity.current !== identity) resetIncomplete();
            searchIdentity.current = identity;
            if (initialMode === 'api') checkFilters(activeUrls);
            const home = !target && isHomepage && !isDeepLinkSpecial;
            const available = accounts.filter((a) => activeUrls.includes(a.booruUrl));
            setFeaturedImage(null);
            setTrendingImages([]);
            setHighlightErrors({});
            const acc =
              home && available.length ? available[TinySimpleDice.rollArrayIndex(available)] : null;
            if (acc && !selectedLinkAccount) setSelectedLinkAccount(acc);
            await Promise.all([
              loadGallery(
                activeUrls,
                signal,
                initialPage,
                initialQuery,
                initialSf,
                initialSd,
                initialMode,
                home,
                !!target,
              ),
              acc &&
                loadHighlights(
                  acc,
                  available,
                  signal,
                  (featured, trending, onErrorCapture) => {
                    setFeaturedImage(featured ? { account: acc, image: featured } : null);
                    setTrendingImages(trending);
                    setHighlightErrors({ onErrorCapture });
                  },
                  (error) => logger.error(error),
                ),
            ]);
            if (signal.aborted) return;
          }
          lastSyncedBoorus.current = activeUrls;
        } catch (error) {
          if (!signal.aborted) logger.error(error);
        } finally {
          if (!signal.aborted) setIsSearching(false);
        }
      }
    };

    setupEnvironment();
  }, [
    routeVersion,
    isDbReady,
    showSettings,
    showNotifications,
    currentPage,
    searchQuery,
    isHomepage,
    sortField,
    sortDirection,
    is404,
    searchMode,
  ]);

  // Smart Inactive Auto-Refresh detector
  useEffect(() => {
    let hiddenTimestamp = 0;

    const handleVisibility = () => {
      if (document.hidden) {
        hiddenTimestamp = Date.now();
      } else {
        const autoRefreshEnabled = storage.getBool('app_autoRefreshEnabled') === true;

        if (autoRefreshEnabled && hiddenTimestamp && Date.now() - hiddenTimestamp > 60000) {
          // 60s

          // Dispatches a global event that ImageViewer and UserProfile can listen to
          window.dispatchEvent(new CustomEvent('appFocusRefresh'));

          // Dispatches a global event that ImageViewer and UserProfile can listen to
          if (!viewingProfile && !viewingImage && !is404 && !showNotifications) refreshHomepage();
        }
        hiddenTimestamp = 0;
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [
    searchQuery,
    searchMode,
    currentPage,
    pageLimit,
    isHomepage,
    viewingProfile,
    viewingImage,
    visibleBoorus,
    sortField,
    sortDirection,
    is404,
    showNotifications,
  ]);

  // Observer Effect specifically for Infinite Scroll in the Gallery
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries[0].isIntersecting &&
          isInfiniteScroll &&
          lastLoaded < totalPages &&
          !needsRefresh &&
          !moreFailed &&
          !failedBoards.length &&
          !isSearching &&
          !isFetchingMore &&
          !galleryRateLimited
        ) {
          const now = Date.now();
          if (lastGalleryFetchTime.current > 0 && now - lastGalleryFetchTime.current < 2000) {
            setGalleryRateLimited(true);
            return;
          }
          loadNextPage();
        }
      },
      { threshold: 0.1 },
    );

    if (galleryObserverTarget.current) {
      observer.observe(galleryObserverTarget.current);
    }

    return () => observer.disconnect();
  }, [
    isInfiniteScroll,
    currentPage,
    totalPages,
    isSearching,
    isFetchingMore,
    galleryRateLimited,
    needsRefresh,
    moreFailed,
    failedBoards,
    viewingImage,
    currentImages,
    isHomepage,
    lastLoaded,
    visibleBoorus,
    searchMode,
    searchQuery,
    sortDirection,
    sortField,
  ]);
  useEffect(() => {
    if (!galleryRateLimited) return;
    const timer = setTimeout(
      () => setGalleryRateLimited(false),
      Math.max(0, lastGalleryFetchTime.current + 2000 - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [galleryRateLimited]);

  /**
   * Helper function for ImageViewer Quick Navigation.
   * Modifies the viewingImage safely, handling edge pagination cases.
   * @param {'prev'|'next'} direction - Neighbor to open relative to the current image.
   * @returns {Promise<void>} - Resolves after the navigation attempt.
   */
  const handleNavigateImage = async (direction) => {
    if (!viewingImage) return;
    const changed = searchMode === 'api' ? checkFilters(visibleBoorus).changed : new Set();
    if (changed.size) {
      setNeedsRefresh(true);
      if (changed.has(viewingImage.booruUrl)) {
        closeViewer(true);
        return;
      }
    }

    const matchesImage = (
      /** Matches the current image. @type {ImageResult} - Candidate compared by board and image ID. */ img,
    ) => img.id === viewingImage.id && img.booruUrl === viewingImage.booruUrl;
    let sourceArray = changed.size
      ? currentImages.filter((img) => !changed.has(img.booruUrl))
      : currentImages;
    let idx = sourceArray.findIndex(matchesImage);

    // Fallbacks if the user opened an image from the sidebar
    if (idx === -1) {
      sourceArray = trendingImages;
      idx = sourceArray.findIndex(matchesImage);
    }
    if (idx === -1) {
      sourceArray = watchedImages;
      idx = sourceArray.findIndex(matchesImage);
    }

    const next = direction === 'next';
    const signal = beginRequest();
    try {
      let last = totalPages;
      if (idx === -1) {
        const result = await requestPage(currentPage, signal);
        if (signal.aborted || invalidateViewer()) return;
        if (result.failedBoards.length && !result.images.length) {
          setFailedBoards(result.failedBoards);
          alert(t('apiFetch'));
          return;
        }
        sourceArray = displayPage(result, currentPage);
        last = result.totalPages;
        idx = sourceArray.findIndex(matchesImage);
        if (idx === -1) {
          if (sourceArray[0]) handleOpenImage(sourceArray[0]);
          else alert(t('emptyQuery'));
          return;
        }
      }
      const neighbor = sourceArray[idx + (next ? 1 : -1)];
      if (neighbor && !changed.has(neighbor.booruUrl)) {
        handleOpenImage(neighbor);
        return;
      }
      if (needsRefresh || changed.size) {
        alert([t('backGallery'), t('refresh')].join(' → '));
        return;
      }
      if (sourceArray === trendingImages || sourceArray === watchedImages) {
        alert(t('noMoreImages'));
        return;
      }
      const range = loaded.current;
      let page = next ? range.last + 1 : range.first - 1;
      while (page >= 1 && page <= last) {
        const result = await requestPage(page, signal);
        if (signal.aborted || invalidateViewer()) return;
        if (blockedByGap(result, page) || result.failedBoards.some((board) => board.overlap)) {
          setNeedsRefresh(true);
          alert([t('backGallery'), t('refresh')].join(' → '));
          return;
        }
        if (result.failedBoards.length) {
          setFailedBoards(result.failedBoards);
          alert(t('apiFetch'));
          return;
        }
        if (!canExtend(result, !next)) {
          setNeedsRefresh(true);
          alert([t('backGallery'), t('refresh')].join(' → '));
          return;
        }
        if (!result.images.length) break;
        const images = displayPage(result, page, isInfiniteScroll);
        const target = images[next ? 0 : images.length - 1];
        if (target) {
          handleOpenImage(target);
          return;
        }
        page += next ? 1 : -1;
      }
      alert(t('noMoreImages'));
    } catch (error) {
      if (!signal.aborted) logger.error(error);
    }
  };

  /**
   * Submits the search query.
   *
   * @param {string} newQuery - Submitted tag expression.
   * @param {string} newMode - Selected search source.
   */
  const handleSearchSubmit = (newQuery, newMode = 'api') => {
    const params = new URLSearchParams();
    const route = boardPath(
      newQuery,
      (connectedAccounts || []).map((a) => a.booruUrl),
    );
    if (route) {
      router.current?.navigate(route);
      return;
    }
    params.set('q', newQuery);
    params.set('mode', newMode);
    params.set('page', '1');

    router.current?.navigate(`/search?${params.toString()}`);
  };

  /**
   * Navigates to a result page.
   * @param {number} newPage - Requested one-based page number.
   */
  const changePage = (newPage) => {
    if (
      !Number.isSafeInteger(newPage) ||
      newPage < 1 ||
      (newPage > totalPages && newPage !== retryTarget)
    )
      return;
    requestedPage.current = newPage;
    retryGallery();
  };

  /**
   * Updates result ordering.
   * @param {string} newSf - New sort field.
   * @param {string} newSd - New sort direction.
   */
  const handleSortChange = (newSf, newSd) => {
    const params = new URLSearchParams(location.search);
    params.set('sf', newSf);
    params.set('sd', newSd);
    params.set('page', '1');
    router.current?.navigate('/search?' + params);
  };

  /**
   * Opens the link search query inside the application, unless it's a middle/ctrl click.
   * @param {MouseEvent} e - Click on the preset link.
   * @param {string} query - Preset search expression.
   * @param {string} sf - Preset sort field.
   * @param {string} sd - Preset sort direction.
   */
  const handleQuickLinkClick = (e, query, sf, sd) => {
    if (e.ctrlKey || e.metaKey || e.button === 1) return;
    e.preventDefault();

    const params = new URLSearchParams();
    params.set('q', query);
    params.set('sf', sf);
    params.set('sd', sd);
    params.set('page', '1');
    params.set('mode', 'api');

    router.current?.navigate(`/search?${params.toString()}`);
  };

  /**
   * Returns to the landing page.
   * @returns {void} - Updates navigation in place.
   */
  const goToHome = () => {
    router.current?.navigate('/');
  };

  /**
   * Opens a gallery card.
   * @param {ImageResult} img - Result to display in the viewer.
   */
  const handleOpenImage = (img) => {
    if (invalidateViewer()) return;
    if (!viewingImage) {
      galleryPath.current = viewingProfile ? null : location.pathname + location.search;
    }
    const host = new URL(img.booruUrl).hostname;
    imageCache.set(`${host}_${img.id}`, img);
    router.current?.navigate(`/${host}/images/${img.id}`);
  };

  /**
   * Opens a board profile.
   * @param {string} booruUrl - Source board URL.
   * @param {string} username - Display name of the user.
   * @param {number} id - Board-specific user ID.
   */
  const handleOpenProfile = (booruUrl, username, id) => {
    const host = new URL(booruUrl).hostname;
    profileCache.set(`${host}_${id}`, { booruUrl, username, id, slug: username });
    router.current?.navigate(`/${host}/profiles/${id}`);
  };

  /**
   * Picks a random result.
   * @returns {Promise<void>} - Resolves after the selection attempt.
   */
  const handleRandomImageClick = async () => {
    if (is404 || !connectedAccounts || connectedAccounts.length === 0) return;

    setIsRandomizing(true);
    try {
      const queryToUse = searchQuery.trim() === '' ? geString : searchQuery;
      const activeAccounts = connectedAccounts.filter((a) => visibleBoorus.includes(a.booruUrl));

      if (activeAccounts.length > 0) {
        const img = await randomImage(activeAccounts, queryToUse);
        if (img) {
          handleOpenImage(img);
        }
      }
    } catch (error) {
      logger.error('Error fetching random image:', error);
    } finally {
      setIsRandomizing(false);
    }
  };

  /**
   * Home sections.
   * @type {boolean} - Whether to show additional feeds.
   */
  const showSpecialContent =
    (searchQuery.trim() === '' || searchQuery.trim() === geString) &&
    isHomepage &&
    searchMode === 'api';

  const infinityScrollMode = isInfiniteScroll && !isHomepage;

  /**
   * Range start.
   * @type {number} - First result number displayed.
   */
  const startItem = currentImages.length ? rangeOffset + 1 : 0;
  const endItem = currentImages.length ? rangeOffset + currentImages.length : 0;
  const previousPage = previousDestination(firstLoaded, totalPages);
  const earlierPage =
    !currentImages.length && totalItems > 0 && currentPage > totalPages ? totalPages : 0;
  const retryAction = retryTarget
    ? () => changePage(retryTarget)
    : moreFailed
      ? loadNextPage
      : retryGallery;

  // Wait page load
  useEffect(() => {
    waitForTrue(() => getDbConnStatus() >= 2 && swManager.isReady).then(() => setIsReady(true));
  }, []);

  // Center the current image after the gallery remounts.
  useEffect(() => {
    if (viewingImage || !returnToCard.current) return;
    const frame = requestAnimationFrame(() => {
      if (!returnToCard.current) return;
      const selector = `[data-gallery-image="${CSS.escape(returnToCard.current)}"]`;
      returnToCard.current = null;
      const card =
        document.querySelector(`.gallery-grid ${selector}`) ?? document.querySelector(selector);
      if (card) card.scrollIntoView({ block: 'center', behavior: 'instant' });
      else scrollUp();
    });
    return () => cancelAnimationFrame(frame);
  }, [viewingImage]);

  /** Leave an invalidated gallery snapshot without navigating to another stale card.
   * @returns {boolean} - Whether navigation must stop until the gallery is refreshed.
   */
  const invalidateViewer = () => {
    if (searchMode !== 'api') return false;
    const { changed } = checkFilters(visibleBoorus);
    if (!changed.size) return false;
    setNeedsRefresh(true);
    if (viewingImage && changed.has(viewingImage.booruUrl)) closeViewer(true);
    return true;
  };

  useEffect(() => {
    /** Handle preferences changed by another tab.
     * @param {StorageEvent} event - Local preference update or storage clear.
     */
    const onStorage = (event) => {
      if (
        storage.isLocal(event) &&
        (event.key === 'app_anonymousTags' ||
          event.key === 'app_booruFilters' ||
          event.key === null)
      )
        invalidateViewer();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  });

  /** Restore only a card that survived the most recent filter check.
   * @param {boolean} [invalidated] - True if the caller already removed incompatible rows.
   */
  const closeViewer = (invalidated = false) => {
    if (!viewingImage) return;
    if (invalidated || (searchMode === 'api' && checkFilters(visibleBoorus).changed.size)) {
      setNeedsRefresh(true);
      const first = loaded.current.pages.keys().next();
      if (!first.done) returnToCard.current = first.value;
      else if (galleryPath.current) returnToEmptyGallery.current = true;
    }
    const origin = galleryPath.current;
    if (!origin && !currentImages.length) {
      goToHome();
      return;
    }

    const active = loaded.current.pages.get(imageKey(viewingImage)) ?? currentPage;
    const home = origin === '/' && active === 1;
    const params = new URLSearchParams(origin?.split('?')[1]);
    if (searchQuery) params.set('q', searchQuery);
    if (sortField !== 'created_at') params.set('sf', sortField);
    if (sortDirection !== 'desc') params.set('sd', sortDirection);
    if (searchMode !== 'api') params.set('mode', searchMode);
    if (active !== 1 || params.has('page')) params.set('page', String(active));
    setCurrentPage(active);

    if (
      !returnToEmptyGallery.current &&
      (loaded.current.pages.has(imageKey(viewingImage)) ||
        (home && !returnToCard.current && !needsRefresh && !invalidated))
    )
      returnToCard.current = imageKey(viewingImage);
    router.current?.navigate(home ? '/' : `/search?${params}`);
  };

  if (!isReady)
    return (
      <div
        className="d-flex justify-content-center align-items-center min-vh-100"
        style={{ backgroundColor: 'var(--app-bg)' }}
      >
        <div className="text-center">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">{t('loadingPage')}</span>
          </div>
          <p className="mt-3 text-muted fw-semibold">{t('initializing')}</p>
        </div>
      </div>
    );

  /** Use only history entries belonging to this app or the current PWA pane. */
  const backPage = () => {
    if (shell) shell.winEmit('tab-back', null);
    else if (history.state?.appReturn === true) history.back();
    else goToHome();
  };

  /** Register the previous page for both navbar and first-run navigation.
   * @param {'/settings'|'/notifications'} path - Requested utility page.
   */
  const openPanel = (path) => {
    hasSynced.current = false;
    void router.current?.navigate(path, { appReturn: true });
  };

  const galleryFailures =
    searchMode === 'api' && failedBoards.length
      ? failedBoards.map(({ origin, hostname, message }, index) => (
          <div key={`${hostname}-${index}`} className="mb-1">
            <strong>{hostname}</strong>
            {retainedBoards.has(origin) && (
              <span className="ms-2 fw-semibold">{t('retainedResults')}</span>
            )}
            <RequestFailure message={message} />
          </div>
        ))
      : null;
  // Page loaded
  return (
    <div className="min-vh-100 pb-5" style={{ backgroundColor: 'var(--app-bg)' }}>
      <LinkContextMenu boards={(connectedAccounts ?? []).map((account) => account.booruUrl)} />
      {/* Custom styles to allow a flexible and adaptable Grid on large screens */}
      <style>{`
        @media (min-width: 992px) {
          .gallery-grid {
            display: grid !important;
            grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)) !important;
            gap: 0.5rem !important;
            margin-right: 0 !important;
            margin-left: 0 !important;
          }
          .gallery-grid > * {
            padding-right: 0 !important;
            padding-left: 0 !important;
            margin-top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
          }
        }
      `}</style>

      <nav className="navbar navbar-expand-lg custom-navbar sticky-top shadow-sm">
        <div className="container-fluid px-4 d-flex align-items-center">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              if (is404) {
                window.location.href = '/';
              } else {
                goToHome();
              }
            }}
            className="navbar-brand mb-0 fw-bold d-flex align-items-center text-decoration-none"
            style={{ color: 'var(--app-navbar-text)' }}
          >
            <ManagedImage src="/icon/512.png" alt={t('logo')} className="app-logo" />
            Philomena Multi-Booru
          </a>

          <button
            className="navbar-toggler border-0 ms-auto"
            type="button"
            data-bs-toggle="offcanvas"
            data-bs-target="#mobileMenu"
            aria-controls="mobileMenu"
          >
            <span className="navbar-toggler-icon"></span>
          </button>

          <div
            className="offcanvas offcanvas-end"
            tabIndex={-1}
            id="mobileMenu"
            style={{ backgroundColor: 'var(--app-navbar-bg)' }}
          >
            <div
              className="offcanvas-header border-bottom"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <h5 className="offcanvas-title fw-bold" style={{ color: 'var(--app-navbar-text)' }}>
                {t('menu')}
              </h5>
              <button
                type="button"
                className="btn-close"
                style={{ filter: 'invert(1)' }}
                data-bs-dismiss="offcanvas"
                aria-label={t('close')}
              ></button>
            </div>

            <div className="offcanvas-body align-items-lg-center">
              {!showSettings && !showNotifications && !is404 && (
                <div className="mx-lg-3 my-3 my-lg-0 flex-grow-1" style={{ maxWidth: '600px' }}>
                  <SearchBar
                    onSearchSubmit={(q, m) => {
                      handleSearchSubmit(q, m);
                      // Trigger visual close for manual DOM if you need it, but Bootstrap already manages well
                      const offcanvasElement = document.getElementById('mobileMenu');
                      if (offcanvasElement && offcanvasElement.classList.contains('show')) {
                        /**
                         * Drawer dismissal.
                         * @type {HTMLButtonElement | null} - Button used to close the navigation panel.
                         */
                        const closeBtn = offcanvasElement.querySelector('.btn-close');
                        if (closeBtn) closeBtn.click();
                      }
                    }}
                    initialQuery={searchQuery}
                    initialMode={searchMode}
                    isLoading={isSearching}
                  />
                </div>
              )}

              <div className="ms-lg-auto d-flex flex-column flex-lg-row align-items-start align-items-lg-center gap-3 gap-lg-0 mt-2 mt-lg-0">
                {/* Random Button */}
                <button
                  className="btn btn-sm btn-outline-info text-nowrap w-100 w-lg-auto me-lg-2 mb-2 mb-lg-0 fw-bold"
                  onClick={handleRandomImageClick}
                  disabled={isRandomizing || isSearching}
                >
                  {isRandomizing ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm me-2"
                        role="status"
                        aria-hidden="true"
                      ></span>
                      {t('rolling')}
                    </>
                  ) : (
                    t('random')
                  )}
                </button>

                {/* Booru Instance Filter Dropdown */}
                <div className="dropdown me-lg-3 w-100 w-lg-auto" ref={booruDropdownRef}>
                  <button
                    className="btn btn-sm text-nowrap w-100 d-flex justify-content-between align-items-center gap-2"
                    style={{
                      backgroundColor: 'var(--app-surface)',
                      color: 'var(--app-text)',
                      border: '1px solid var(--app-border)',
                    }}
                    type="button"
                    data-bs-toggle={!is404 ? 'dropdown' : null}
                    aria-expanded={!is404 ? 'false' : undefined}
                    data-bs-auto-close={!is404 ? 'outside' : null}
                  >
                    <span className="fw-bold">
                      {t('boorus')} ({visibleBoorus.length}/{connectedAccounts?.length || 0})
                    </span>
                    <i className="bi bi-chevron-down"></i>
                  </button>
                  {!is404 && (
                    <ul
                      className="dropdown-menu dropdown-menu-end shadow-sm"
                      style={{
                        backgroundColor: 'var(--app-surface)',
                        borderColor: 'var(--app-border)',
                      }}
                    >
                      <li>
                        <button
                          className="dropdown-item fw-bold text-success"
                          onClick={() => {
                            const allAccounts = (connectedAccounts ?? []).map((a) => a.booruUrl);
                            setVisibleBoorus(allAccounts);
                            applyBooruChanges(allAccounts);
                          }}
                        >
                          {t('selectAll')}
                        </button>
                      </li>
                      <li>
                        <button
                          className="dropdown-item fw-bold text-danger"
                          onClick={() => {
                            setVisibleBoorus([]);
                            applyBooruChanges([]);
                          }}
                        >
                          {t('deselectAll')}
                        </button>
                      </li>
                      <li>
                        <hr
                          className="dropdown-divider"
                          style={{ borderColor: 'var(--app-border)' }}
                        />
                      </li>
                      {connectedAccounts?.map((acc) => {
                        const isVisible = visibleBoorus.includes(acc.booruUrl);
                        const booruHostname = new URL(acc.booruUrl).hostname;

                        return (
                          <li
                            key={acc.id}
                            className="dropdown-item d-flex align-items-center justify-content-between gap-2 px-3"
                          >
                            {/* Main toggle area for the Booru selection */}
                            <label
                              className="d-flex align-items-center gap-2 flex-grow-1"
                              style={{ cursor: 'pointer' }}
                            >
                              <input
                                type="checkbox"
                                className="form-check-input m-0"
                                style={{ cursor: 'pointer' }}
                                checked={isVisible}
                                onChange={(event) => {
                                  const checked = event.currentTarget.checked;
                                  setVisibleBoorus((current) =>
                                    checked
                                      ? [...current, acc.booruUrl]
                                      : current.filter((url) => url !== acc.booruUrl),
                                  );
                                }}
                              />
                              <span className="text-truncate">{booruHostname}</span>
                            </label>

                            {/* Direct external link to the Booru instance */}
                            <a
                              href={acc.booruUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-decoration-none d-flex align-items-center px-1"
                              title={t('visit', { host: booruHostname })}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <i
                                className="fa-solid fa-up-right-from-square"
                                style={{ fontSize: '0.85rem' }}
                              ></i>
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <button
                  disabled={showSettings}
                  data-bs-dismiss="offcanvas"
                  className={`btn btn-sm text-nowrap w-100 w-lg-auto me-lg-2 mb-2 mb-lg-0 fw-bold ${showNotifications ? 'btn-warning' : 'btn-outline-warning'}`}
                  onClick={() => (showNotifications ? backPage() : openPanel('/notifications'))}
                >
                  {showNotifications ? (
                    t('backToPage')
                  ) : (
                    <>
                      <i className="fa-solid fa-bell"></i> <span> {t('notifications')}</span>
                    </>
                  )}
                </button>

                <button
                  disabled={showNotifications}
                  className="btn btn-sm btn-outline-light text-nowrap w-100 w-lg-auto"
                  data-bs-dismiss="offcanvas"
                  style={{ borderColor: 'var(--app-navbar-text)', color: 'var(--app-navbar-text)' }}
                  onClick={() => (showSettings ? backPage() : openPanel('/settings'))}
                >
                  {showSettings ? t('backToPage') : t('settings')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {is404 && routeError ? (
        <ErrorPage title={t('apiFetch')} action={t('retry')} onAction={() => location.reload()}>
          <RequestFailure message={routeError} />
        </ErrorPage>
      ) : is404 ? (
        <Error404 />
      ) : showNotifications ? (
        <NotificationsMode
          accounts={connectedAccounts || []}
          visibleBoorus={visibleBoorus}
          onClose={backPage}
          onGoHome={goToHome}
        />
      ) : showSettings ? (
        <SettingsPanel key={offlineSearch} offlineSearch={offlineSearch} isDark={isDark} />
      ) : viewingProfile ? (
        <UserProfile
          booruUrl={viewingProfile.booruUrl}
          userId={viewingProfile.id}
          username={viewingProfile.username}
          onProfileSlug={(slug) => {
            if (viewingProfile.slug === slug) return;
            const profile = { ...viewingProfile, slug };
            profileCache.set(`${new URL(profile.booruUrl).hostname}_${profile.id}`, profile);
            setViewingProfile((current) => (current === viewingProfile ? profile : current));
          }}
          onClose={() => setViewingProfile(null)}
          onOpenImage={handleOpenImage}
          onOpenProfile={handleOpenProfile}
          handleQuickLinkClick={handleQuickLinkClick}
        />
      ) : viewingImage ? (
        <ImageViewer
          image={viewingImage}
          onClose={() => closeViewer()}
          onSearch={handleSearchSubmit}
          onOpenProfile={handleOpenProfile}
          onOpenImage={handleOpenImage}
          onNavigateImage={handleNavigateImage}
        />
      ) : (
        <div className="container-fluid px-4 mt-4">
          {!isDbReady ? (
            <div className="text-center mt-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">{t('loadingDatabase')}</span>
              </div>
            </div>
          ) : connectedAccounts && connectedAccounts.length === 0 ? (
            <Welcome onClick={() => openPanel('/settings')} />
          ) : (
            <>
              <div className="row g-4">
                {/* Left Sidebar - Hidden during active searches or pagination */}
                {showSpecialContent && (
                  <div className="col-12 col-lg-auto sidebar-container">
                    {/* Featured Images */}
                    {featuredImage && visibleBoorus.includes(featuredImage.account.booruUrl) && (
                      <div
                        {...highlightErrors}
                        className="card shadow-sm border-0 mb-4 featured-images"
                      >
                        <div
                          className="card-header fw-bold d-flex justify-content-between"
                          style={{ borderColor: 'var(--app-border)' }}
                        >
                          <span>{t('featured')}</span>
                        </div>
                        <Image
                          className="rounded-0"
                          img={fixImageObj(featuredImage.image)}
                          onOpenImage={handleOpenImage}
                        />
                      </div>
                    )}

                    {/* Trending Images */}
                    <div {...highlightErrors} className="card shadow-sm border-0 mb-4">
                      <div className="card-header fw-bold d-flex justify-content-between align-items-center">
                        <span>{t('trending')}</span>
                        <a
                          href={`/search?q=first_seen_at.gt%3A3+days+ago&sf=wilson_score`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) =>
                            handleQuickLinkClick(
                              e,
                              'first_seen_at.gt:3 days ago',
                              'wilson_score',
                              'desc',
                            )
                          }
                          className="btn btn-link text-white text-decoration-none small p-0 align-baseline"
                        >
                          {t('viewAll')}
                        </a>
                      </div>
                      <div className="card-body p-3">
                        <ImageGallery
                          imagesList={trendingImages}
                          gridClass="row-cols-2 g-2"
                          onOpenImage={handleOpenImage}
                        />
                      </div>
                    </div>

                    {/* Quick Links with Configurable Account */}
                    {selectedLinkAccount && visibleBoorus.length > 0 && (
                      <div className="list-group shadow-sm mb-4">
                        <div
                          className="list-group-item fw-bold small d-flex flex-column flex-sm-row justify-content-between align-items-sm-center py-2"
                          style={{
                            backgroundColor: 'var(--app-surface)',
                            borderColor: 'var(--app-border)',
                            borderBottomWidth: '2px',
                          }}
                        >
                          <span className="mb-2 mb-sm-0">{t('links')}</span>
                          <select
                            className="form-select form-select-sm w-auto py-0"
                            style={{
                              fontSize: '0.8rem',
                              backgroundColor: 'var(--app-bg)',
                              color: 'var(--app-text)',
                              borderColor: 'var(--app-border)',
                            }}
                            value={selectedLinkAccount.booruUrl}
                            onChange={(e) =>
                              setSelectedLinkAccount(
                                connectedAccounts?.find((a) => a.booruUrl === e.target.value) ??
                                  null,
                              )
                            }
                          >
                            {connectedAccounts
                              ?.filter((a) => visibleBoorus.includes(a.booruUrl))
                              .map((acc) => (
                                <option key={acc.id} value={acc.booruUrl}>
                                  {new URL(acc.booruUrl).hostname}
                                </option>
                              ))}
                          </select>
                        </div>
                        <a
                          href={`/search?sf=score&sd=desc`}
                          onClick={(e) => handleQuickLinkClick(e, geString, 'score', 'desc')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="list-group-item list-group-item-action fw-semibold"
                        >
                          {t('topRated')}
                        </a>
                        <a
                          href={`${selectedLinkAccount.booruUrl}/comments`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="list-group-item list-group-item-action fw-semibold"
                        >
                          {t('recentLink')}
                        </a>
                        <a
                          href={`/search?q=first_seen_at.gt%3A3+days+ago&sf=comments&sd=desc`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) =>
                            handleQuickLinkClick(
                              e,
                              'first_seen_at.gt:3 days ago',
                              'comments',
                              'desc',
                            )
                          }
                          className="list-group-item list-group-item-action fw-semibold"
                        >
                          {t('mostDiscussed')}
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* Main Content Area */}
                <div className="col-12 col-lg" style={{ minWidth: 0, minHeight: '80vh' }}>
                  {!isHomepage && (
                    <SearchControls
                      sf={sortField}
                      sd={sortDirection}
                      onSortChange={handleSortChange}
                      isInfiniteScroll={isInfiniteScroll}
                      onInfiniteScrollChange={changeScrollMode}
                    />
                  )}

                  {isSearching && (!retryingPartial || !currentImages.length) ? (
                    <div className="text-center mt-5">
                      <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">{t('fetching')}</span>
                      </div>
                      <p className="mt-2 text-muted fw-semibold">{t('fetchingLatest')}</p>
                    </div>
                  ) : galleryFailures && !currentImages.length && !earlierPage ? (
                    <ErrorPage
                      title={t('apiFetch')}
                      action={t('retry')}
                      onAction={retryTarget ? () => changePage(retryTarget) : retryGallery}
                    >
                      {galleryFailures}
                    </ErrorPage>
                  ) : (
                    <>
                      {earlierPage > 0 && (
                        <div className="text-center mb-3">
                          <p role="status">{t('earlierResults')}</p>
                          <button
                            type="button"
                            className="btn btn-outline-primary"
                            disabled={isSearching}
                            onClick={() => changePage(earlierPage)}
                          >
                            {t('previous')} · {t('page')} {earlierPage}
                          </button>
                        </div>
                      )}
                      {!earlierPage && infinityScrollMode && previousPage > 0 && (
                        <div className="text-center mb-3">
                          <button
                            className="btn btn-outline-secondary"
                            type="button"
                            onClick={() => changePage(previousPage)}
                          >
                            {t('previous')}
                          </button>
                        </div>
                      )}
                      {(!infinityScrollMode || !currentImages.length) && needsRefresh && (
                        <div className="text-center mb-3">
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={refreshHomepage}
                          >
                            {t('refresh')}
                          </button>
                        </div>
                      )}
                      {/* Top Pagination and Info */}
                      {!earlierPage &&
                        !infinityScrollMode &&
                        (currentImages.length > 0 || totalPages > 1) && (
                          <PaginationBar
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={changePage}
                            className="mt-4"
                          />
                        )}
                      <center className="text-muted small fw-bold  mb-4">
                        {currentImages.length > 0 &&
                          totalItems > 0 &&
                          t('resultRange', { start: startItem, end: endItem, total: totalItems })}
                      </center>

                      {missingPage > 0 && missingPage !== retryTarget && (
                        <div className="alert alert-warning" role="alert">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            disabled={isSearching}
                            onClick={() => {
                              checkFilters(visibleBoorus);
                              const pendingPage = nextIncomplete(incomplete.current, currentPage);
                              if (!pendingPage || pendingPage !== missingPage) {
                                setMissingPage(pendingPage);
                                setNeedsRefresh(true);
                                return;
                              }
                              requestedPage.current = pendingPage;
                              retryGallery();
                            }}
                          >
                            {t('retry')} · {t('page')} {missingPage}
                          </button>
                        </div>
                      )}
                      {galleryFailures && (
                        <div className="alert alert-warning" role="alert">
                          {galleryFailures}
                          {!(
                            infinityScrollMode &&
                            currentImages.length &&
                            lastLoaded < totalPages &&
                            !needsRefresh
                          ) && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary mt-2"
                              disabled={isSearching || isFetchingMore}
                              onClick={retryAction}
                            >
                              {t('retry')}
                            </button>
                          )}
                        </div>
                      )}
                      <ImageGallery
                        gridClass={`row-cols-2 row-cols-md-4 gallery-grid g-2`}
                        imagesList={currentImages}
                        onOpenImage={handleOpenImage}
                      />

                      {/* Infinite Scroll Trigger Element */}
                      {infinityScrollMode && currentImages.length > 0 && (
                        <div ref={galleryObserverTarget} className="text-center py-4 w-100 mt-2">
                          {isFetchingMore ? (
                            <div className="spinner-border text-primary" role="status"></div>
                          ) : needsRefresh ? (
                            <button
                              type="button"
                              className="btn btn-outline-secondary"
                              onClick={refreshHomepage}
                            >
                              {t('refresh')}
                            </button>
                          ) : lastLoaded < totalPages ? (
                            <button
                              type="button"
                              className="btn btn-outline-secondary"
                              disabled={isSearching}
                              onClick={
                                moreFailed || failedBoards.length ? retryAction : loadNextPage
                              }
                            >
                              {t(moreFailed || failedBoards.length ? 'retry' : 'next')}
                            </button>
                          ) : (
                            <span className="text-muted small fw-semibold">{t('resultsEnd')}</span>
                          )}
                        </div>
                      )}

                      {/* Top Pagination and Info */}
                      <center className="text-muted small fw-bold  mt-4">
                        {currentImages.length > 0 &&
                          totalItems > 0 &&
                          t('resultRange', { start: startItem, end: endItem, total: totalItems })}
                      </center>
                      {!infinityScrollMode && currentImages.length > 0 && (
                        <PaginationBar
                          currentPage={currentPage}
                          totalPages={totalPages}
                          onPageChange={changePage}
                          className="mb-4"
                        />
                      )}

                      {!isHomepage && (
                        <SearchControls
                          sf={sortField}
                          sd={sortDirection}
                          onSortChange={handleSortChange}
                          isInfiniteScroll={isInfiniteScroll}
                          onInfiniteScrollChange={changeScrollMode}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Watched Images Bottom Section */}
              {
                <WatchedImages
                  showSpecialContent={showSpecialContent}
                  watchedImages={watchedImages}
                  handleOpenImage={handleOpenImage}
                  handleQuickLinkClick={handleQuickLinkClick}
                />
              }
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default App;

/** Show the user-facing board error with selectable technical details.
 * @param {{message:string}} props - Summary and optional multiline request report.
 */
function RequestFailure({ message }) {
  const { t } = useLanguage();
  const split = message.indexOf('\n\n');
  return (
    <div className="fw-normal text-break mb-2">
      {split < 0 ? message : message.slice(0, split)}
      {split >= 0 && (
        <details className="mt-2">
          <summary>{t('requestDetails')}</summary>
          <pre
            dir="ltr"
            className="text-start mt-2 mb-0 user-select-text overflow-auto"
            style={{ maxHeight: '35vh', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
          >
            {message.slice(split + 2)}
          </pre>
        </details>
      )}
    </div>
  );
}
