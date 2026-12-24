import { routeTitle, siteTitle } from './pageTitle.js';
import { shell } from './tabEvents.js';
import { boardPath, address } from './boardLinks.js';
import { useLanguage } from './i18n.js';
import { ManagedImage } from './components/utils/ManagedImage.jsx';
import { useEffect, useState, useRef } from 'react';
import TinySimpleDice from 'tiny-essentials/libs/math/TinySimpleDice';
import { shuffleArray } from 'tiny-essentials/basics/array';
import { alert } from 'tiny-essentials/webTemplates/bootstrap/5.3/html/BootstrapDialogs';
import TinyRouter from 'tiny-essentials/libs/router/TinyRouter';
import TinyMapCache from 'tiny-essentials/libs/storage/TinyMapCache';
import { waitForTrue } from 'tiny-essentials/basics/promiseUtils';

import { logger } from './Console.mjs';
import { getDbConnStatus, initDatabase } from './db/connection.js';
import { useTheme } from './services/theme.js';

import {
  clearImageCache,
  fetchSingleImage,
  fixImageObj,
  getFeaturedImage,
  randomImage,
  searchImages,
  syncUserGalleryPages,
} from './services/api/Images.js';
import { setMediaBoards } from './services/imageMemory.js';
import { getActiveAccounts } from './services/api/System.js';
import { fetchProfile } from './services/api/Profile.js';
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
 * @type {TinyMapCache<{ booruUrl: string; username: string; id: number; }>} - Board identities for previously opened users.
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
   * Page size.
   * @type {UseStateTemplate<number>} - Maximum results per request.
   */
  const [pageLimit, setPageLimit] = useState(50);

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
     * @type {{ booruUrl: string, username: string, id: number }|null} - User to display or null when closed.
     */ (null),
  );

  /**
   * Board selection.
   * @type {UseStateTemplate<string[]>} - Board URLs included in searches.
   */
  const [visibleBoorus, setVisibleBoorus] = useState(() => {
    const saved = localStorage.getItem('app_visibleBoorus');
    return saved ? JSON.parse(saved) : [];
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
    return localStorage.getItem('app_infiniteScroll') === 'true';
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
    localStorage.setItem('app_infiniteScroll', isInfiniteScroll.toString());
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
    if (resolvedPath === currentRoute && shell)
      shell?.winEmit('page', {
        fromGallery: history.state?.fromGallery === true,
        path: resolvedPath,
        title: document.title,
        address: address(
          resolvedPath,
          (connectedAccounts || []).map((a) => a.booruUrl),
        ),
      });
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

    router.current = new TinyRouter({
      debugMode: import.meta.env.DEV,
      useLogColors: true,
      onRouteChanged: ({ path, query }) => {
        setResolvedPath(path + (query.size ? '?' + query : ''));
        resetSharedPagination();
        if (!returnToCard.current) scrollUp();
      },
      onRouteNotFound: ({ path, query }) => {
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
      if (returnToCard.current) return;
      setSearchQuery('');
      setSortField('created_at');
      setSortDirection('desc');
      setCurrentPage(1);
      setIs404(false);
      setSearchMode('api');
      hasSynced.current = false; // Force recharge the main gallery if necessary
    });

    // ROUTE: SETTINGS
    router.current.add('/settings', async () => {
      setShowSettings(true);
      setShowNotifications(false);
      setIs404(false);
    });

    // ROUTE: NOTIFICATIONS
    router.current.add('/notifications', async () => {
      setShowNotifications(true);
      setShowSettings(false);
      setIs404(false);
    });

    // ROUTE: SEARCH
    router.current.add('/search', async (match) => {
      // Keep the loaded pages and ordering intact when closing the viewer.
      if (returnToCard.current) {
        setIsHomepage(false);
        setViewingImage(null);
        return;
      }
      const q = match.query.get('q') || geString;
      const sf = match.query.get('sf') || 'created_at';
      const sd = match.query.get('sd') || 'desc';
      const p = parseInt(match.query.get('page') || '1', 10);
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
      hasSynced.current = false; // Force reload the search
    });

    // ROUTE: IMAGE VIEW
    router.current.add('/:host/images/:id', async (match) => {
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
      setConnectedAccounts(accounts);
      const acc = accounts.find((a) => new URL(a.booruUrl).hostname === host);

      if (acc) {
        disableOldPage();
        const imgData = await fetchSingleImage(acc.booruUrl, acc.apiKey, id, setRouteError);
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
      const { host, id } = match.params;
      const cacheKey = `${host}_${id}`;

      const disableOldPage = () => {
        setIsHomepage(false);
        setShowSettings(false);
        setShowNotifications(false);
      };

      // 1. Attempt to retrieve from cache
      const cachedProfile = profileCache.get(cacheKey);
      if (cachedProfile) {
        logger.log(`[Cache] [${host}] Profile ${id} retrieved from cache.`);
        disableOldPage();
        setIs404(false);
        setViewingImage(null);
        setViewingProfile(cachedProfile);
        return;
      }

      // 2. If not in cache, fetch from API
      const accounts = await getActiveAccounts();
      setConnectedAccounts(accounts);
      const acc = accounts.find((na) => new URL(na.booruUrl).hostname === host);

      if (acc) {
        const profileData = await fetchProfile(acc.booruUrl, id, setRouteError);
        if (profileData) {
          const profileObj = {
            booruUrl: acc.booruUrl,
            username: profileData.name,
            id: profileData.id,
          };
          // 3. Save to cache
          profileCache.set(cacheKey, profileObj);
          disableOldPage();
          setIs404(false);
          setViewingImage(null);
          setViewingProfile(profileObj);
        } else {
          setIs404(true);
        }
      } else {
        setIs404(true);
      }
    });

    router.current.on('BeforeRouteChanged', () => {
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
     * @param {{path:string,fromGallery?:boolean}} destination - Full local route and optional gallery return flag.
     */
    const navigate = ({ path, fromGallery }) => {
      if (/^\/(?![\/\\])/.test(path))
        router.current?.navigate(path, { fromGallery: fromGallery === true });
    };
    shell.on('win:navigate', navigate);
    return () => {
      shell?.off('win:navigate', navigate);
      window.removeEventListener('pagehide', unloading);
      window.removeEventListener('pointerdown', selectPane, true);
      window.removeEventListener('focusin', selectPane);
    };
  }, [isDbReady]);

  // Updates references and localStorage visual without causing immediate side-effects
  useEffect(() => {
    localStorage.setItem('app_visibleBoorus', JSON.stringify(visibleBoorus));
  }, [visibleBoorus]);

  /**
   * Loads a page from browser storage.
   * @param {number} limitToUse - Images per page.
   * @param {number} pageToUse - One-based page number.
   * @param {string} queryToUse - Tag expression to match.
   * @param {string[]} boorusToUse - Board URLs to include.
   * @param {string} sd - Sort direction.
   * @param {string} sf - Field used for ordering.
   * @param {string} modeToUse - Search source to read.
   * @returns {Promise<void>} - Resolves after loading the gallery data.
   */
  const loadLocalData = async (
    limitToUse,
    pageToUse,
    queryToUse,
    boorusToUse,
    sd,
    sf,
    modeToUse,
  ) => {
    if (modeToUse === 'local_fav') {
      try {
        const localResults = await searchLocalFaves({
          boorusToUse,
          query: parseQueryResults(queryToUse),
          limit: limitToUse,
          page: pageToUse,
          sd,
          sf,
        });

        setTotalItems(localResults.total);
        setCurrentImages(localResults.images);
        setTrendingImages([]);
        setWatchedImages([]);
        setTotalPages(Math.max(1, Math.ceil(localResults.total / limitToUse)));
      } catch (e) {
        logger.error('Error loading local data:', e);
      }
      return;
    }

    /**
     * Primary search.
     * @type {ImageResult[]} - Page returned for the active query.
     */
    const mainResults = await searchImages({
      query: parseQueryResults(queryToUse),
      limit: limitToUse,
      page: pageToUse,
      allowedBoorus: boorusToUse,
      sd,
      sf,
    });
    setCurrentImages(mainResults);

    /**
     * Custom search detection.
     * @type {boolean} - Whether the query differs from the home feed.
     */
    const isSpecialSearch = queryToUse.trim() !== '' && queryToUse.trim() !== geString;

    // Only load special content if on Page 1 and no search query
    if (!isSpecialSearch && isHomepage) {
      /**
       * Trending response.
       * @type {ImageResult[]} - Results for the popular images section.
       */
      const trendingResults = await searchImages({
        query: parseQueryResults('first_seen_at.gt:3 days ago'),
        limit: 20,
        allowedBoorus: boorusToUse,
        sf: 'wilson_score',
        sd: 'desc',
      });

      setTrendingImages(shuffleArray(trendingResults).slice(0, 4));

      /**
       * Watch response.
       * @type {ImageResult[]} - Results for the watched tags section.
       */
      const watchedResults = await searchImages({
        query: parseQueryResults('my:watched'),
        limit: limitToUse,
        allowedBoorus: boorusToUse,
      });
      setWatchedImages(watchedResults);
    }
  };

  /**
   * Refreshes gallery data in the background.
   * @param {string[]} boorusToUse - Board URLs to synchronize.
   * @returns {Promise<void>} - Resolves when the refresh attempt finishes.
   */
  const executeBackgroundSync = async (boorusToUse) => {
    try {
      /**
       * Sync expression.
       * @type {string} - Query used to update cached results.
       */
      const queryToUse = searchQuery.trim() === '' ? geString : searchQuery;

      if (searchMode === 'local_fav') {
        await loadLocalData(
          pageLimit,
          currentPage,
          queryToUse,
          boorusToUse,
          sortDirection,
          sortField,
          searchMode,
        );
        return;
      }

      /**
       * Custom search detection.
       * @type {boolean} - Whether the query differs from the home feed.
       */
      const isSpecialSearch = queryToUse !== geString;

      // await clearImageCache();
      const syncPromises = [
        syncUserGalleryPages({
          query: parseQueryResults(queryToUse),
          page: currentPage,
          allowedBoorus: boorusToUse,
          sd: sortDirection,
          sf: sortField,
        }),
      ];

      if (!isSpecialSearch && isHomepage) {
        syncPromises.push(
          syncUserGalleryPages({
            query: parseQueryResults('first_seen_at.gt:3 days ago'),
            allowedBoorus: boorusToUse,
            perPage: 20,
            sf: 'wilson_score',
            sd: 'desc',
          }),
        );
        syncPromises.push(
          syncUserGalleryPages({
            query: parseQueryResults('my:watched'),
            allowedBoorus: boorusToUse,
          }),
        );
      }

      const results = await Promise.all(syncPromises);
      const mainSync = results[0];

      if (mainSync) {
        setFailedBoards(mainSync.failedBoards);
        setPageLimit(mainSync.syncLimit);
        setTotalItems(mainSync.totalCount);
        setTotalPages(Math.max(1, Math.ceil(mainSync.totalCount / mainSync.syncLimit)));
      }

      await loadLocalData(
        mainSync ? mainSync.syncLimit : 50,
        currentPage,
        queryToUse,
        boorusToUse,
        sortDirection,
        sortField,
        searchMode,
      );
    } catch (err) {
      logger.error('Error on background sync:', err);
    }
  };

  /**
   * Shoot refresh of the boorus if there was a real change
   * @param {string[]} newBoorus - Board URLs chosen in the picker.
   */
  const applyBooruChanges = async (newBoorus) => {
    const oldSet = new Set(lastSyncedBoorus.current);
    const newSet = new Set(newBoorus);
    const isSame = oldSet.size === newSet.size && [...oldSet].every((x) => newSet.has(x));

    if (isSame) return; // Just gives refresh if you really changed something

    setIsSearching(true);
    setGalleryRateLimited(false);
    lastGalleryFetchTime.current = 0;
    setCurrentPage(1);
    await clearImageCache(); // Cleans old images
    lastSyncedBoorus.current = newBoorus;

    // Selects a new Featured Image and fixes Link Account if the current one was hidden
    if (connectedAccounts && connectedAccounts.length > 0) {
      const activeAccounts = connectedAccounts.filter((a) => newBoorus.includes(a.booruUrl));

      if (activeAccounts.length > 0) {
        const randomAcc = activeAccounts[TinySimpleDice.rollArrayIndex(activeAccounts)];
        const feat = await getFeaturedImage(randomAcc.booruUrl, randomAcc.apiKey);
        setFeaturedImage(feat ? { account: randomAcc, image: feat } : null);

        if (!selectedLinkAccount || !newBoorus.includes(selectedLinkAccount.booruUrl)) {
          setSelectedLinkAccount(randomAcc);
        }
      } else {
        setFeaturedImage(null);
        setSelectedLinkAccount(null);
      }
    }

    await executeBackgroundSync(newBoorus);
    setIsSearching(false);
  };

  // The dropdown mounts after startup and can remount when leaving Settings.
  useEffect(() => {
    const dropdown = booruDropdownRef.current;
    if (!dropdown) return;

    const handleHidden = () => applyBooruChanges(visibleBoorus);
    dropdown.addEventListener('hidden.bs.dropdown', handleHidden);
    return () => dropdown.removeEventListener('hidden.bs.dropdown', handleHidden);
  });

  /**
   * Infinite scroll specific function: Appends the next page silently
   */
  const loadNextPage = async () => {
    setIsFetchingMore(true);
    lastGalleryFetchTime.current = Date.now();
    const nextPage = currentPage + 1;
    const queryToUse = searchQuery.trim() === '' ? geString : searchQuery;

    try {
      if (searchMode === 'local_fav') {
        const localResults = await searchLocalFaves({
          boorusToUse: visibleBoorus,
          query: parseQueryResults(queryToUse),
          limit: pageLimit,
          page: nextPage,
          sd: sortDirection,
          sf: sortField,
        });

        setTotalItems(localResults.total);
        setCurrentImages((prev) => {
          const prevIds = new Set(prev.map((p) => p.id));
          const uniqueNew = localResults.images.filter((f) => !prevIds.has(f.id));
          return [...prev, ...uniqueNew];
        });

        setTotalPages(Math.max(1, Math.ceil(localResults.total / pageLimit)));
        setCurrentPage(nextPage);
        return;
      }

      await syncUserGalleryPages({
        query: parseQueryResults(queryToUse),
        page: nextPage,
        allowedBoorus: visibleBoorus,
        sd: sortDirection,
        sf: sortField,
      });

      const newImages = await searchImages({
        query: parseQueryResults(queryToUse),
        limit: pageLimit,
        page: nextPage,
        allowedBoorus: visibleBoorus,
        sd: sortDirection,
        sf: sortField,
      });

      setCurrentImages((prev) => {
        const prevIds = new Set(prev.map((p) => p.id));
        const uniqueNew = newImages.filter((f) => !prevIds.has(f.id));
        return [...prev, ...uniqueNew];
      });

      setCurrentPage(nextPage);
    } catch (err) {
      logger.error('Error fetching next page via Infinite Scroll:', err);
    } finally {
      setIsFetchingMore(false);
    }
  };

  const refreshHomepage = () => {
    setIsSearching(true);

    // Failsafe: Ensures we fetch a Featured Image if missing during a soft refresh
    if (!featuredImage && connectedAccounts && connectedAccounts.length > 0) {
      const activeAccounts = connectedAccounts.filter((a) => visibleBoorus.includes(a.booruUrl));
      if (activeAccounts.length > 0) {
        const acc = activeAccounts[TinySimpleDice.rollArrayIndex(activeAccounts)];
        getFeaturedImage(acc.booruUrl, acc.apiKey).then((feat) => {
          setFeaturedImage(feat ? { account: acc, image: feat } : null);
          if (!selectedLinkAccount) setSelectedLinkAccount(acc);
        });
      }
    }

    executeBackgroundSync(visibleBoorus).finally(() => setIsSearching(false));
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
        if (!shell) await clearImageCache();
        setIsDbReady(true);
      }

      if (
        !showSettings &&
        (!showNotifications || isFirstLoad.current) &&
        isDbReady &&
        !hasSynced.current
      ) {
        hasSynced.current = true;
        setIsSearching(true);

        try {
          const accounts = await getActiveAccounts();
          setMediaBoards(accounts.map((account) => account.booruUrl));
          setConnectedAccounts(accounts);

          let activeUrls = visibleBoorus;
          // Automatically check all boorus if none are saved or available
          if (accounts.length > 0 && !accounts.some((a) => activeUrls.includes(a.booruUrl))) {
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
          let initialPage = currentPage;
          let initialMode = searchMode;

          if (isFirstLoad.current) {
            if (path.startsWith('/settings')) {
              setShowSettings(true);
              isDeepLinkSpecial = true;
              skipMainSync = true;
              setIs404(false);
            } else if (path.startsWith('/notifications')) {
              setShowNotifications(true);
              isDeepLinkSpecial = true;
              skipMainSync = true;
              setIs404(false);
            } else if (path.startsWith('/search')) {
              const q = params.get('q') || geString;
              initialSf = params.get('sf') || 'created_at';
              initialSd = params.get('sd') || 'desc';
              initialPage = parseInt(params.get('page') || '1', 10);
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
                  setIs404(false);

                  if (imgMatch) {
                    // Pre-load memory of search navigation in case user exits image
                    const q = params.get('q') || geString;
                    initialSf = params.get('sf') || 'created_at';
                    initialSd = params.get('sd') || 'desc';
                    initialPage = parseInt(params.get('page') || '1', 10);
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

                    const imgData = await fetchSingleImage(
                      acc.booruUrl,
                      acc.apiKey,
                      imgMatch[2],
                      setRouteError,
                    );
                    if (imgData) setViewingImage(imgData);
                    else {
                      setIs404(true);
                    }
                  } else if (profMatch) {
                    const profileData = await fetchProfile(
                      acc.booruUrl,
                      profMatch[2],
                      setRouteError,
                    );
                    if (profileData) {
                      setViewingProfile({
                        booruUrl: acc.booruUrl,
                        username: profileData.name,
                        id: profileData.id,
                      });
                    } else {
                      setIs404(true);
                    }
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

          // If we have an active deep link, we skip the massive fetch of the Homepage here!
          if (!skipMainSync) {
            // await clearImageCache();
            const isSpecialSearch = initialQuery !== geString;

            if (initialMode === 'local_fav') {
              await loadLocalData(
                pageLimit,
                initialPage,
                initialQuery,
                activeUrls,
                initialSd,
                initialSf,
                initialMode,
              );
            } else {
              const syncPromises = [
                syncUserGalleryPages({
                  query: parseQueryResults(initialQuery),
                  page: initialPage,
                  allowedBoorus: activeUrls,
                  sd: initialSd,
                  sf: initialSf,
                }),
              ];

              if (!isSpecialSearch && isHomepage && !isDeepLinkSpecial) {
                syncPromises.push(
                  syncUserGalleryPages({
                    query: parseQueryResults('first_seen_at.gt:3 days ago'),
                    allowedBoorus: activeUrls,
                    perPage: 20,
                    sf: 'wilson_score',
                    sd: 'desc',
                  }),
                );
                syncPromises.push(
                  syncUserGalleryPages({
                    query: parseQueryResults('my:watched'),
                    allowedBoorus: activeUrls,
                  }),
                );
              }

              const results = await Promise.all(syncPromises);
              const mainSync = results[0];

              if (mainSync) {
                setFailedBoards(mainSync.failedBoards);
                setPageLimit(mainSync.syncLimit);
                setTotalItems(mainSync.totalCount);
                setTotalPages(Math.max(1, Math.ceil(mainSync.totalCount / mainSync.syncLimit)));
              }

              if (!isSpecialSearch && isHomepage && !isDeepLinkSpecial && activeUrls.length > 0) {
                /**
                 * Eligible accounts.
                 * @type {Account[]} - Connections matching the board selection.
                 */
                const filteredAccounts = accounts.filter((a) => activeUrls.includes(a.booruUrl));
                if (filteredAccounts.length > 0) {
                  const acc = filteredAccounts[TinySimpleDice.rollArrayIndex(filteredAccounts)];
                  const feat = await getFeaturedImage(acc.booruUrl, acc.apiKey);
                  setFeaturedImage(feat ? { account: acc, image: feat } : null);

                  if (!selectedLinkAccount) setSelectedLinkAccount(acc);
                }
              }

              await loadLocalData(
                mainSync ? mainSync.syncLimit : 50,
                initialPage,
                initialQuery,
                activeUrls,
                initialSd,
                initialSf,
                initialMode,
              );
            }
          }

          lastSyncedBoorus.current = activeUrls;
          isFirstLoad.current = false;
        } finally {
          setIsSearching(false);
        }
      }
    };

    setupEnvironment();
  }, [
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
        const autoRefreshEnabled = localStorage.getItem('app_autoRefreshEnabled') === 'true';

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
          currentPage < totalPages &&
          !isSearching &&
          !isFetchingMore &&
          !galleryRateLimited
        ) {
          const now = Date.now();
          if (lastGalleryFetchTime.current > 0 && now - lastGalleryFetchTime.current < 2000) {
            logger.warn(t('galleryLock'));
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
  }, [isInfiniteScroll, currentPage, totalPages, isSearching, isFetchingMore, galleryRateLimited]);

  /**
   * Helper function for ImageViewer Quick Navigation.
   * Modifies the viewingImage safely, handling edge pagination cases.
   * @param {'prev'|'next'} direction - Neighbor to open relative to the current image.
   * @returns {Promise<void>} - Resolves after the navigation attempt.
   */
  const handleNavigateImage = async (direction) => {
    if (!viewingImage) return;

    const matchesImage = (
      /** Matches the current image. @type {ImageResult} - Candidate compared by board and image ID. */ img,
    ) => img.id === viewingImage.id && img.booruUrl === viewingImage.booruUrl;
    let sourceArray = currentImages;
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

    // New smart fallback: Fetch the background context and continue the pagination flow!
    if (idx === -1) {
      const queryToUse = searchQuery.trim() === '' ? geString : searchQuery;
      try {
        // Ensure we know the limit and pages if they were lost during direct deep link entry
        /**
         * Navigation batch.
         * @type {ImageResult[]} - Additional results for navigation across page boundaries.
         */
        let newImages = [];

        if (searchMode === 'local_fav') {
          const localResults = await searchLocalFaves({
            boorusToUse: visibleBoorus,
            query: parseQueryResults(queryToUse),
            limit: pageLimit,
            page: currentPage,
            sd: sortDirection,
            sf: sortField,
          });
          setTotalItems(localResults.total);
          newImages = localResults.images;
          setTotalPages(Math.max(1, Math.ceil(localResults.total / pageLimit)));
        } else {
          const syncData = await syncUserGalleryPages({
            query: parseQueryResults(queryToUse),
            limit: pageLimit,
            page: currentPage,
            allowedBoorus: visibleBoorus,
            sd: sortDirection,
            sf: sortField,
          });

          if (syncData) {
            setPageLimit(syncData.syncLimit);
            setTotalItems(syncData.totalCount);
            setTotalPages(Math.max(1, Math.ceil(syncData.totalCount / syncData.syncLimit)));
          }

          newImages = await searchImages({
            query: parseQueryResults(queryToUse),
            limit: pageLimit,
            page: currentPage,
            allowedBoorus: visibleBoorus,
            sd: sortDirection,
            sf: sortField,
          });
        }

        if (newImages.length > 0) {
          setCurrentImages(newImages);
          sourceArray = newImages;
          idx = sourceArray.findIndex(matchesImage);

          // If the image shifted pages dynamically on the server, just start at 0
          if (idx === -1) {
            handleOpenImage(newImages[0]);
            return;
          }
        } else {
          alert(t('emptyQuery'));
          return;
        }
      } catch (e) {
        logger.error(e);
        return;
      }
    }

    // Now that sourceArray and idx are cleanly restored, we run the normal robust logic!
    if (direction === 'next') {
      if (idx < sourceArray.length - 1) {
        handleOpenImage(sourceArray[idx + 1]);
      } else if (sourceArray === currentImages && currentPage < totalPages) {
        const nextPage = currentPage + 1;
        const queryToUse = searchQuery.trim() === '' ? geString : searchQuery;
        /**
         * Navigation batch.
         * @type {ImageResult[]} - Additional results for navigation across page boundaries.
         */
        let newImages = [];

        try {
          if (searchMode === 'local_fav') {
            const localResults = await searchLocalFaves({
              boorusToUse: visibleBoorus,
              query: parseQueryResults(queryToUse),
              limit: pageLimit,
              page: nextPage,
              sd: sortDirection,
              sf: sortField,
            });
            setTotalItems(localResults.total);
            newImages = localResults.images;
            setTotalPages(Math.max(1, Math.ceil(localResults.total / pageLimit)));
          } else {
            await syncUserGalleryPages({
              query: parseQueryResults(queryToUse),
              limit: pageLimit,
              page: nextPage,
              allowedBoorus: visibleBoorus,
              sd: sortDirection,
              sf: sortField,
            });

            newImages = await searchImages({
              query: parseQueryResults(queryToUse),
              limit: pageLimit,
              page: nextPage,
              allowedBoorus: visibleBoorus,
              sd: sortDirection,
              sf: sortField,
            });
          }

          if (isInfiniteScroll) {
            setCurrentImages((prev) => {
              const prevIds = new Set(prev.map((p) => p.id));
              const uniqueNew = newImages.filter((f) => !prevIds.has(f.id));
              return [...prev, ...uniqueNew];
            });
          } else {
            setCurrentImages(newImages);
          }
          setCurrentPage(nextPage);
          if (newImages.length > 0) {
            handleOpenImage(newImages[0]);
          }
        } catch (e) {
          logger.error(e);
        }
      } else {
        alert(t('noMoreImages'));
      }
    } else if (direction === 'prev') {
      if (idx > 0) {
        handleOpenImage(sourceArray[idx - 1]);
      } else if (sourceArray === currentImages && currentPage > 1) {
        const prevPage = currentPage - 1;
        const queryToUse = searchQuery.trim() === '' ? geString : searchQuery;
        /**
         * Navigation batch.
         * @type {ImageResult[]} - Additional results for navigation across page boundaries.
         */
        let newImages = [];

        try {
          if (searchMode === 'local_fav') {
            const localResults = await searchLocalFaves({
              boorusToUse: visibleBoorus,
              query: parseQueryResults(queryToUse),
              limit: pageLimit,
              page: prevPage,
              sd: sortDirection,
              sf: sortField,
            });
            setTotalItems(localResults.total);
            newImages = localResults.images;
            setTotalPages(Math.max(1, Math.ceil(localResults.total / pageLimit)));
          } else {
            await syncUserGalleryPages({
              query: parseQueryResults(queryToUse),
              limit: pageLimit,
              page: prevPage,
              allowedBoorus: visibleBoorus,
              sd: sortDirection,
              sf: sortField,
            });

            newImages = await searchImages({
              query: parseQueryResults(queryToUse),
              limit: pageLimit,
              page: prevPage,
              allowedBoorus: visibleBoorus,
              sd: sortDirection,
              sf: sortField,
            });
          }

          if (isInfiniteScroll) {
            // If using infinite scroll, scrolling upwards essentially pre-pends to the master list
            setCurrentImages((prev) => {
              const prevIds = new Set(prev.map((p) => p.id));
              const uniqueNew = newImages.filter((f) => !prevIds.has(f.id));
              return [...uniqueNew, ...prev];
            });
          } else {
            setCurrentImages(newImages);
          }
          setCurrentPage(prevPage);
          if (newImages.length > 0) {
            handleOpenImage(newImages[newImages.length - 1]);
          }
        } catch (e) {
          logger.error(e);
        }
      } else {
        alert(t('noMoreImages'));
      }
    }
  };

  const handleCloseSettings = () => {
    setShowSettings(false);
    hasSynced.current = false;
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
    const params = new URLSearchParams(location.search);
    params.set('page', newPage.toString());

    router.current?.navigate(`/search?${params.toString()}`);
  };

  /**
   * Updates result ordering.
   * @param {string} newSf - New sort field.
   * @param {string} newSd - New sort direction.
   */
  const handleSortChange = (newSf, newSd) => {
    setSortField(newSf);
    setSortDirection(newSd);
    setCurrentPage(1);
    setIs404(false);
    hasSynced.current = false;
    setGalleryRateLimited(false);
    lastGalleryFetchTime.current = 0;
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
    profileCache.set(`${host}_${id}`, { booruUrl, username, id });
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
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageLimit + 1;
  /**
   * Range end.
   * @type {number} - Last result number displayed.
   */
  const endItem = infinityScrollMode
    ? startItem - 1 + currentImages.length
    : Math.min(currentPage * pageLimit, totalItems);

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

  const closeViewer = () => {
    if (!viewingImage) return;
    const origin = galleryPath.current;
    if (!origin && !currentImages.length) {
      goToHome();
      return;
    }

    const home = origin === '/' && currentPage === 1;
    const params = new URLSearchParams(origin?.split('?')[1]);
    if (searchQuery) params.set('q', searchQuery);
    if (sortField !== 'created_at') params.set('sf', sortField);
    if (sortDirection !== 'desc') params.set('sd', sortDirection);
    if (searchMode !== 'api') params.set('mode', searchMode);
    if (currentPage !== 1 || params.has('page')) params.set('page', String(currentPage));

    returnToCard.current = `${viewingImage.booruUrl}_${viewingImage.id}`;
    router.current?.navigate(home ? '/' : `/search?${params}`);
  };

  /**
   * Back page function
   * @param {() => void} [alternativeCallback] - Fallback when history cannot restore the view.
   */
  const backPage = async (alternativeCallback = () => goToHome()) => {
    if (shell) {
      shell?.winEmit('tab-back', null);
      return;
    }
    const result = router.current ? await router.current.back() : false;
    if (!result) alternativeCallback();
  };

  const closeNotifications = () => {
    if (window.history.state?.fromGallery) backPage();
    else goToHome();
  };

  const galleryFailures =
    searchMode === 'api' && failedBoards.length
      ? failedBoards.map(({ hostname, message }, index) => (
          <div key={`${hostname}-${index}`} className="mb-1">
            <strong>{hostname}</strong>
            <RequestFailure message={message} />
          </div>
        ))
      : null;
  // Page loaded
  return (
    <div className="min-vh-100 pb-5" style={{ backgroundColor: 'var(--app-bg)' }}>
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
                  onClick={() => {
                    if (is404) return open('/notifications', '_self');
                    hasSynced.current = false; // Make sure the gallery forces a refetch!
                    if (!showNotifications) {
                      setShowSettings(false);
                    }
                    if (!showNotifications)
                      router.current?.navigate('/notifications', { fromGallery: true });
                    else closeNotifications();
                  }}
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
                  onClick={() => {
                    if (is404) return open('/settings', '_self');
                    hasSynced.current = false; // Make sure the gallery forces a refetch!
                    if (!showSettings) {
                      setShowNotifications(false);
                    }
                    if (!showSettings) router.current?.navigate('/settings');
                    else backPage();
                  }}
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
          onClose={closeNotifications}
          onGoHome={goToHome}
        />
      ) : showSettings ? (
        <SettingsPanel isDark={isDark} onClose={handleCloseSettings} />
      ) : viewingProfile ? (
        <UserProfile
          booruUrl={viewingProfile.booruUrl}
          userId={viewingProfile.id}
          username={viewingProfile.username}
          onClose={() => setViewingProfile(null)}
          onOpenImage={handleOpenImage}
          onOpenProfile={handleOpenProfile}
          handleQuickLinkClick={handleQuickLinkClick}
        />
      ) : viewingImage ? (
        <ImageViewer
          image={viewingImage}
          onClose={closeViewer}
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
            <Welcome
              onClick={() => {
                if (!showSettings) hasSynced.current = false;
                setShowSettings(!showSettings);
                scrollUp();
              }}
            />
          ) : (
            <>
              <div className="row g-4">
                {/* Left Sidebar - Hidden during active searches or pagination */}
                {showSpecialContent && (
                  <div className="col-12 col-lg-auto sidebar-container">
                    {/* Featured Images */}
                    {featuredImage && visibleBoorus.includes(featuredImage.account.booruUrl) && (
                      <div className="card shadow-sm border-0 mb-4 featured-images">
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
                    <div className="card shadow-sm border-0 mb-4">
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
                      onInfiniteScrollChange={setIsInfiniteScroll}
                    />
                  )}

                  {isSearching ? (
                    <div className="text-center mt-5">
                      <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">{t('fetching')}</span>
                      </div>
                      <p className="mt-2 text-muted fw-semibold">{t('fetchingLatest')}</p>
                    </div>
                  ) : galleryFailures && !currentImages.length ? (
                    <ErrorPage title={t('apiFetch')} action={t('retry')} onAction={refreshHomepage}>
                      {galleryFailures}
                    </ErrorPage>
                  ) : (
                    <>
                      {/* Top Pagination and Info */}
                      {!infinityScrollMode && (currentImages.length > 0 || totalPages > 1) && (
                        <PaginationBar
                          currentPage={currentPage}
                          totalPages={totalPages}
                          isHomepage={isHomepage}
                          onPageChange={changePage}
                          className="mt-4"
                        />
                      )}
                      <center className="text-muted small fw-bold  mb-4">
                        {totalItems > 0 &&
                          t('resultRange', { start: startItem, end: endItem, total: totalItems })}
                      </center>

                      {galleryFailures && (
                        <div className="alert alert-warning" role="alert">
                          {galleryFailures}
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary mt-2"
                            onClick={refreshHomepage}
                          >
                            {t('retry')}
                          </button>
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
                          ) : galleryRateLimited ? (
                            <div
                              className="alert p-3 mb-0 rounded shadow-sm border-0 mx-auto"
                              style={{
                                maxWidth: '500px',
                                backgroundColor: 'var(--app-surface)',
                                color: 'var(--app-text)',
                                borderLeft: '4px solid #dc3545 !important',
                              }}
                            >
                              <div className="d-flex flex-column text-center">
                                <h6 className="fw-bold text-danger mb-2">
                                  <i className="fa-solid fa-shield-halved me-2"></i>
                                  {t('securityLock')}
                                </h6>
                                <span className="small fw-semibold text-muted">
                                  {t('autoLoadDisabled')}
                                </span>
                              </div>
                            </div>
                          ) : currentPage < totalPages ? (
                            <span className="text-muted small fw-semibold">{t('scrollMore')}</span>
                          ) : (
                            <span className="text-muted small fw-semibold">{t('resultsEnd')}</span>
                          )}
                        </div>
                      )}

                      {/* Top Pagination and Info */}
                      <center className="text-muted small fw-bold  mt-4">
                        {totalItems > 0 &&
                          t('resultRange', { start: startItem, end: endItem, total: totalItems })}
                      </center>
                      {!infinityScrollMode && currentImages.length > 0 && (
                        <PaginationBar
                          currentPage={currentPage}
                          isHomepage={isHomepage}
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
                          onInfiniteScrollChange={setIsInfiniteScroll}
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
