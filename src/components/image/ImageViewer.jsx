import { useVote, publish } from '../../services/imageUpdates.js';
import { OfflineButton } from '../settings/Offline.jsx';
import { t, timeSince, playerTranslations } from '../../i18n.js';
import { ManagedImage } from '../utils/ManagedImage.jsx';
import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { shuffleArray } from 'tiny-essentials/basics/array';

import { MediaPlayer, MediaPlayerInstance, MediaProvider } from '@vidstack/react';
import {
  defaultLayoutIcons,
  DefaultVideoLayout,
  DefaultAudioLayout,
} from '@vidstack/react/player/layouts/default';

import { alert } from '../../dialogs.js';

import { logger } from '../../Console.mjs';
import { fetchComments, searchImages, syncUserGalleryPages } from '../../services/api/Images.js';
import { getAccountBooruApi } from '../../services/api/System.js';
import { checkLocalFave, toggleLocalFave, updateLocalFave } from '../../services/api/LocalFaves.js';

import { CommentBody } from '../utils/CommentBody.jsx';
import { Loading } from '../utils/Loading.jsx';
import { ProfileLink } from './ProfileLink.jsx';
import { Image } from './ImageGallery.jsx';

import CORE_TAGS from '../../queries/core.js';
import BLACKLIST_TAGS from '../../queries/blacklistTags.js';
import BLACKLIST_PREFIXES from '../../queries/blacklistPrefixes.js';
import tagsPrefixCssList from '../../queries/tagsPrefixCssList.js';
import { parseQueryResults } from '../../queries/globalTags.js';

/**
 * Viewer records.
 * @typedef {import('../../services/api/Images.js').ImageResult} ImageResult - Image and interaction data.
 * @typedef {import('../../services/api/Images.js').CommentData} CommentData - Individual board comment.
 */

/**
 * Formats media size.
 * @param {number} bytes - File length in bytes.
 * @returns {string} - Size with a readable unit.
 */
const formatBytes = (bytes) => {
  const units = /** Binary units in increasing order. @type {const} Ordered catalog keys. */ ([
    'byteUnit',
    'kibUnit',
    'mibUnit',
    'gibUnit',
    'tibUnit',
  ]);
  const size = Math.max(0, bytes || 0);
  const index = Math.min(units.length - 1, Math.floor(Math.log2(size || 1) / 10));
  const amount = new Intl.NumberFormat(document.documentElement.lang, {
    maximumFractionDigits: 0,
  }).format(size / 1024 ** index);
  return amount + ' ' + t(units[index]);
};

/**
 * Displays media and related activity.
 * @param {object} props - Viewer data and navigation callbacks.
 * @param {ImageResult|null} props.image - Selected result or null while closed.
 * @param {() => void} props.onClose - Dismisses the viewer.
 * @param {(query: string) => void} props.onSearch - Starts a tag search.
 * @param {(img: ImageResult) => void} props.onOpenImage - Opens another result.
 * @param {(booruUrl: string, username: string, id: number) => void} props.onOpenProfile - Shows a board user.
 * @param {(direction: 'prev'|'next') => Promise<void>} props.onNavigateImage - Moves to a neighboring result.
 */
export const ImageViewer = ({
  image,
  onClose,
  onSearch,
  onOpenProfile,
  onOpenImage,
  onNavigateImage,
}) => {
  /**
   * Viewer progress.
   * @type {UseStateTemplate<boolean>} - Whether content is still loading.
   */
  const [isLoading, setIsLoading] = useState(false);

  /**
   * Navigation guard.
   * @type {UseStateTemplate<boolean>} - Whether an image transition is underway.
   */
  const [isNavigating, setIsNavigating] = useState(false);

  /**
   * Input readiness.
   * @type {UseStateTemplate<boolean>} - Whether viewer interactions can begin.
   */
  const [isInteractionReady, setIsInteractionReady] = useState(true);

  /**
   * Zoom state.
   * @type {UseStateTemplate<boolean>} - Whether the media is enlarged.
   */
  const [isZoomed, setIsZoomed] = useState(false);

  const [zoomPlaceholder, setZoomPlaceholder] = useState(
    /**
     * Zoom layout.
     * @type {{width: number, height: number} | null} - Placeholder geometry while changing scale.
     */ (null),
  );

  const [comments, setComments] = useState(
    /** Discussion. @type {CommentData[]} - Comments retrieved for this image. */ ([]),
  );

  /**
   * Discussion progress.
   * @type {UseStateTemplate<boolean>} - Whether comments are being fetched.
   */
  const [isLoadingComments, setIsLoadingComments] = useState(true);

  /**
   * Sharing controls.
   * @type {UseStateTemplate<boolean>} - Whether the share menu is visible.
   */
  const [showShare, setShowShare] = useState(false);

  /**
   * Reload counter.
   * @type {UseStateTemplate<number>} - Change that triggers another fetch.
   */
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // State to control the loading visual of the main image/video
  /**
   * Media readiness.
   * @type {UseStateTemplate<boolean>} - Whether the preview can be replaced.
   */
  const [isMediaLoaded, setIsMediaLoaded] = useState(false);

  const [useOriginal, setUseOriginal] = useState(false);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Recommendations States
  const [recommendations, setRecommendations] = useState(
    /** Related images. @type {ImageResult[]} - Results collected for the recommendation feed. */ ([]),
  );
  /**
   * Recommendation progress.
   * @type {UseStateTemplate<boolean>} - Whether another page is loading.
   */
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  /**
   * Recommendation position.
   * @type {UseStateTemplate<number>} - Page requested for related images.
   */
  const [recPage, setRecPage] = useState(1);
  /**
   * Feed continuation.
   * @type {UseStateTemplate<boolean>} - Whether more recommendations may exist.
   */
  const [hasMoreRecs, setHasMoreRecs] = useState(true);
  /**
   * Request gate.
   * @type {UseStateTemplate<boolean>} - Whether recommendation fetching can proceed.
   */
  const [isAllowedToFetch, setIsAllowedToFetch] = useState(false);
  /**
   * Retry counter.
   * @type {UseStateTemplate<number>} - Attempts to reload recommendations.
   */
  const [retryRecsCount, setRetryRecsCount] = useState(0);

  // Security Anti-Spam State
  /**
   * Board throttle.
   * @type {UseStateTemplate<boolean>} - Whether rate limiting blocks recommendations.
   */
  const [isRateLimited, setIsRateLimited] = useState(false);

  /**
   * Playback target.
   * @type {Ref<MediaPlayerInstance>} - Mounted video element when available.
   */
  const videoRef = useRef(null);

  /**
   * Recommendation filter.
   * @type {Ref<string>} - Query associated with the current feed.
   */
  const currentRecQuery = useRef('');
  /**
   * Feed sentinel.
   * @type {Ref<HTMLDivElement|null>} - Observed element near the end of recommendations.
   */
  const observerTarget = useRef(null);
  /**
   * Request timing.
   * @type {Ref<number>} - Timestamp used to space fetches.
   */
  const lastFetchTime = useRef(0); // Tracks the timestamp of the last fetch start
  /**
   * Navigation tracking.
   * @type {Ref<boolean>} - Whether a viewer transition awaits completion.
   */
  const pendingNavigation = useRef(false);
  /**
   * Input timing.
   * @type {Ref<number>} - Last navigation action used for throttling.
   */
  const lastNavActionTime = useRef(0); // Security cooldown for keyboard events

  /**
   * Saved status.
   * @type {UseStateTemplate<boolean>} - Whether this card is a local favorite.
   */
  const [isLocalFaved, setIsLocalFaved] = useState(false);
  const interaction = useVote(image, setIsLocalFaved);

  /**
   * Favorites preference.
   * @type {boolean} - Whether browser favorites are enabled.
   */
  const localFavesEnabled = localStorage.getItem('app_localFavesEnabled') === 'true';

  useEffect(() => {
    if (!image) return;
    let isMounted = true;

    /**
     * Reads the local favorite flag.
     * @returns {Promise<void>} - Resolves after checking browser storage.
     */
    const verifyLocalFave = async () => {
      /**
       * Favorite lookup.
       * @type {boolean} - Whether the image was found locally.
       */
      const status = await checkLocalFave(image.id, image.booruUrl);
      if (!isMounted) return;
      setIsLocalFaved(status);
    };

    verifyLocalFave();
    return () => {
      isMounted = false;
    };
  }, [image]);

  useEffect(() => {
    if (!image) return;
    let isMounted = true;

    /**
     * Refreshes local favorite data.
     * @returns {Promise<void>} - Resolves after checking and updating the saved record.
     */
    const verifyAndUpdateLocalFave = async () => {
      /**
       * Favorite lookup.
       * @type {boolean} - Whether the image was found locally.
       */
      const status = await checkLocalFave(image.id, image.booruUrl);
      if (!isMounted) return;
      setIsLocalFaved(status);

      if (status) {
        await updateLocalFave(image);
      }
    };

    verifyAndUpdateLocalFave();
    return () => {
      isMounted = false;
    };
  }, [image]);

  /**
   * Toggles the viewer favorite.
   * @returns {Promise<void>} - Resolves after the local update attempt.
   */
  const handleToggleFave = async () => {
    if (!image || !localFavesEnabled) return;
    /**
     * Updated favorite state.
     * @type {boolean} - Whether the image remains saved.
     */
    const newStatus = await toggleLocalFave(image);
    setIsLocalFaved(newStatus);
    publish([{ booruUrl: image.booruUrl, imageId: image.id, local: newStatus }]);
  };

  // Initial Spoiler check
  const isImageSpoiler = image?.spoilered;

  /**
   * Spoiler visibility.
   * @type {UseStateTemplate<boolean>} - Whether the original media can be shown.
   */
  const [revealed, setRevealed] = useState(!isImageSpoiler);

  const enableRecs = localStorage.getItem('app_enableRecs') === 'true';
  const recVideoMode = localStorage.getItem('app_recVideoMode') === 'true';
  const recTagLimit = parseInt(localStorage.getItem('app_recTagLimit') || '5', 10);

  const isVideo = image && image.mimeType && image.mimeType.startsWith('video/');
  const imageSrc = image
    ? isZoomed || useOriginal
      ? image.representations.full
      : image.representations.large || image.representations.full
    : '';
  const fileExtension = image
    ? image.format || (image.mimeType ? image.mimeType.split('/')[1] : 'file')
    : '';
  const fileName = image
    ? `${image.id}__${
        image.tags
          ? image.tags
              .slice(0, 3)
              .join('_')
              .replace(/[^a-z0-9_]/gi, '')
          : 'image'
      }.${fileExtension}`
    : '';
  const uploadDate = image ? image.createdAt : new Date();
  const uploaderName = image ? (image.uploader ?? t('unknownUploader')) : '';

  const plyrAutoplay = localStorage.getItem('app_plyrAutoplay') !== 'false';
  const plyrMuted = localStorage.getItem('app_plyrMuted') !== 'false';
  const plyrLoop = localStorage.getItem('app_plyrLoop') !== 'false';
  const plyrHideControls = localStorage.getItem('app_plyrHideControls') !== 'false';
  const plyrStorage = localStorage.getItem('app_plyrStorage') === 'true';

  // Smart Auto Refresh Listener
  useEffect(() => {
    const onRefresh = () => setRefreshTrigger((prev) => prev + 1);
    window.addEventListener('appFocusRefresh', onRefresh);
    return () => window.removeEventListener('appFocusRefresh', onRefresh);
  }, []);

  // Quick Navigation Handler
  /**
   * Requests a neighboring image.
   * @param {'prev'|'next'} dir - Direction through the gallery.
   */
  const handleNavigation = async (dir) => {
    if (isNavigating) return;
    setIsNavigating(true);
    pendingNavigation.current = true;
    await onNavigateImage(dir);
    setIsNavigating(false);
  };

  // Setup Keyboard Shortcuts for Fast Navigation
  useEffect(() => {
    /**
     * Handles viewer shortcuts.
     * @param {KeyboardEvent} e - Keyboard input received by the viewer.
     */
    const handleKeyDown = (e) => {
      // Ignore key events originating from form elements like <input> or <textarea>
      if (
        e.target instanceof HTMLElement &&
        (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')
      )
        return;

      // Listen for the ESC key to close the viewer
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      const now = Date.now();
      // Security: 800ms debounce for navigation keys to prevent glitches
      if (now - (lastNavActionTime.current ?? 0) < 500) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        lastNavActionTime.current = now;
        handleNavigation('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        lastNavActionTime.current = now;
        handleNavigation('next');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [image?.id, isNavigating, onClose]);

  // Reset before cached media can fire load or canplay for the new route.
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMediaLoaded(false);
    setMediaFailed(false);
    setAttempt(0);
    setUseOriginal(false);
    setIsZoomed(false);
    setZoomPlaceholder(null);
  }, [image?.booruUrl, image?.id, image?.spoilered]);

  useEffect(() => {
    setRecommendations([]);
    setRecPage(1);
    setHasMoreRecs(true);
    setIsAllowedToFetch(false);
    setIsRateLimited(false);
    setIsLoadingRecs(false);
    currentRecQuery.current = '';
    lastFetchTime.current = 0;

    // Fix 1: Re-evaluate the spoiler state for the new image safely
    const isImgSpoiler = image?.spoilered;
    setRevealed(!isImgSpoiler);

    // Checks if we got here via quick navigation to engage the Lazy Load lock
    if (pendingNavigation.current) {
      setIsInteractionReady(false);
      pendingNavigation.current = false;
    } else {
      setIsInteractionReady(true);
    }
  }, [image?.booruUrl, image?.id, image?.spoilered]);

  useEffect(() => {
    if (videoRef.current && !isMediaLoaded) {
      const player = videoRef.current;
      const checkMediaStatus = () => {
        // Exists video
        if (!videoRef.current) return;

        // Exists provider
        const provider = videoRef.current?.provider;
        if (!provider || !('media' in provider)) return;

        // Exists media
        const media = provider?.media;
        if (!(media instanceof HTMLMediaElement)) return;

        // Player is ready
        if (media.readyState >= 3) setIsMediaLoaded(true);
        player.removeEventListener('provider-change', checkMediaStatus);
      };

      // Video event checker
      player.addEventListener('provider-change', checkMediaStatus);
      return () => {
        player.removeEventListener('provider-change', checkMediaStatus);
      };
    }
  }, [image?.booruUrl, image?.id, image?.spoilered]);

  // Interaction Unlocker for Lazy Loading network-heavy tasks
  useEffect(() => {
    if (isInteractionReady) return;

    const unlock = () => {
      const now = Date.now();
      // Security: 800ms debounce for navigation keys to prevent glitches
      if (now - (lastNavActionTime.current ?? 0) < 500) return;
      setIsInteractionReady(true);
    };

    const options = { capture: true, passive: true };
    window.addEventListener('scroll', unlock, options);
    window.addEventListener('wheel', unlock, options);

    return () => {
      window.removeEventListener('scroll', unlock, options);
      window.removeEventListener('wheel', unlock, options);
    };
  }, [isInteractionReady]);

  // Fetch Comments (Lazy Loaded via isInteractionReady)
  useEffect(() => {
    if (!isInteractionReady || !image) return;

    const controller = new AbortController();
    let isMounted = true;

    const getComments = async () => {
      setIsLoadingComments(true);
      try {
        const data = await fetchComments(
          image.booruUrl,
          (await getAccountBooruApi(image.booruUrl)) ?? '',
          `image_id:${image.id}`,
          1,
          controller.signal,
        );
        if (isMounted) setComments(data.comments || []);
      } catch (err) {
        if (!(err instanceof Error) || err.name !== 'AbortError') {
          logger.error('Failed to fetch comments:', err);
        }
      } finally {
        if (isMounted) setIsLoadingComments(false);
      }
    };

    getComments();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [image, refreshTrigger, isInteractionReady]);

  // Focus and visibility trigger check
  useEffect(() => {
    if (!enableRecs || !image) return;

    const checkFocus = () => {
      if (!document.hidden && document.hasFocus()) {
        setIsAllowedToFetch(true);
      }
    };

    if (!document.hidden && document.hasFocus()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsAllowedToFetch(true);
    } else {
      window.addEventListener('focus', checkFocus);
      document.addEventListener('visibilitychange', checkFocus);
    }

    return () => {
      window.removeEventListener('focus', checkFocus);
      document.removeEventListener('visibilitychange', checkFocus);
    };
  }, [image?.id, enableRecs]);

  // Retry Mechanism for Recommendations
  const handleRetryRecs = () => {
    setHasMoreRecs(true);
    setRecPage(1);
    currentRecQuery.current = ''; // Clear query forces useEffect to draw new tags!
    setRecommendations([]);
    setIsRateLimited(false);
    setRetryRecsCount((prev) => prev + 1);
  };

  // Fetch Recommendations using Multi-Booru Search
  useEffect(() => {
    if (!isInteractionReady) return;

    let isMounted = true;
    const controller = new AbortController();

    /**
     * Internal function to load image recommendations with smart filtering
     */
    const loadRecommendations = async () => {
      if (!image || !enableRecs || !hasMoreRecs || !isAllowedToFetch || isRateLimited) return;
      setIsLoadingRecs(true);
      lastFetchTime.current = Date.now(); // Record the exact moment the API request starts

      try {
        // Generate query ONLY on the first page to keep pagination stable
        if (recPage === 1 && !currentRecQuery.current) {
          /**
           * Recommendation inputs.
           * @type {string[]} - All tags attached to the current image.
           */
          const allTags = image.tags || [];

          // 1. Extract rating tags (Static)
          /**
           * Rating vocabulary.
           * @type {string[]} - Tags that classify content ratings.
           */
          const staticRatings = allTags.filter((tag) =>
            CORE_TAGS.includes(tag.toLowerCase().trim()),
          );

          // 2. Filter out blacklisted metadata tags and ratings to get pure content
          /**
           * Candidate topics.
           * @type {string[]} - Tags eligible for recommendation sampling.
           */
          const contentTags = allTags.filter((tag) => {
            /**
             * Comparison key.
             * @type {string} - Lowercase form of the candidate tag.
             */
            const lowerTag = tag.toLowerCase().trim();
            /**
             * Rating test.
             * @type {boolean} - Whether this tag describes a rating.
             */
            const isRating = CORE_TAGS.includes(lowerTag);
            /**
             * Exclusion test.
             * @type {boolean} - Whether recommendation rules reject this tag.
             */
            const isBlacklisted =
              BLACKLIST_PREFIXES.some((prefix) => lowerTag.startsWith(prefix)) ||
              BLACKLIST_TAGS.some((tag) => lowerTag === tag);

            return !isRating && !isBlacklisted;
          });

          // 3. Shuffle and pick content tags for the "OR" group
          /**
           * Sampled topics.
           * @type {string[]} - Content tags selected for the query.
           */
          const selectedContent = shuffleArray(contentTags).slice(0, recTagLimit);

          /**
           * Recommendation clauses.
           * @type {string[]} - Parts combined into a search expression.
           */
          let queryParts = [];

          // Add ratings (AND)
          if (staticRatings.length > 0) queryParts.push(staticRatings.join(', '));

          // Add content group (OR)
          if (selectedContent.length > 0) queryParts.push(`(${selectedContent.join(' OR ')})`);

          // Global filters
          queryParts.push(
            `first_seen_at.gt:${parseInt(localStorage.getItem('app_recDaysLimit') || '3')} days ago`,
          );
          if (recVideoMode) queryParts.push('video');

          // The comma between static ratings and the OR group acts as AND
          currentRecQuery.current = queryParts.join(', ');
        }

        // Fetching from all active boorus selected by the user
        const activeBoorus = JSON.parse(localStorage.getItem('app_visibleBoorus') || '[]');
        if (activeBoorus.length === 0) activeBoorus.push(image.booruUrl);

        await syncUserGalleryPages({
          query: parseQueryResults(currentRecQuery.current ?? ''),
          limit: 20,
          page: recPage,
          allowedBoorus: activeBoorus,
          sd: 'desc',
          sf: 'wilson_score',
        });

        const data = await searchImages({
          query: parseQueryResults(currentRecQuery.current ?? ''),
          limit: 20,
          page: recPage,
          allowedBoorus: activeBoorus,
          sd: 'desc',
          sf: 'wilson_score',
        });

        if (isMounted && data) {
          // If the API returns less than requested, we reached the end
          if (data.length < 20) setHasMoreRecs(false);

          // Filter out the exact image being viewed to avoid self-recommendation
          let formatted = data.filter(
            (img) => !(img.id === image.id && img.booruUrl === image.booruUrl),
          );

          // Shuffle the newly fetched batch so the grid looks organic
          formatted = shuffleArray(formatted);

          setRecommendations((prev) => {
            // Using composite key (booruUrl + id) to prevent dupes across platforms
            /**
             * Duplicate detection.
             * @type {Set<string>} - Identifiers already present in the feed.
             */
            const prevIds = new Set(prev.map((p) => `${p.booruUrl}_${p.id}`));
            /**
             * Feed additions.
             * @type {ImageResult[]} - New recommendations after removing duplicates.
             */
            const uniqueNew = formatted.filter((f) => !prevIds.has(`${f.booruUrl}_${f.id}`));
            return [...prev, ...uniqueNew];
          });
        }
      } catch (err) {
        if (!(err instanceof Error) || err.name !== 'AbortError') {
          logger.error('Failed to fetch recommendations:', err);
          if (isMounted) setHasMoreRecs(false); // Stop trying if the API fails
        }
      } finally {
        if (isMounted) setIsLoadingRecs(false);
      }
    };

    loadRecommendations();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [image, enableRecs, isAllowedToFetch, recPage, isInteractionReady, retryRecsCount]);

  // Infinite Scroll Observer for Recommendations with Anti-Spam protection
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries[0].isIntersecting &&
          hasMoreRecs &&
          !isLoadingRecs &&
          isAllowedToFetch &&
          !isRateLimited
        ) {
          const now = Date.now();

          // Anti-Spam Protection: If this trigger happens less than 2000ms after the last fetch started, lock it.
          if ((lastFetchTime.current ?? 0) > 0 && now - (lastFetchTime.current ?? 0) < 2000) {
            logger.warn(t('recommendationLock'));
            setIsRateLimited(true);
            setHasMoreRecs(false);
            return;
          }

          setRecPage((prev) => prev + 1);
        }
      },
      { threshold: 0.1 },
    );
    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => observer.disconnect();
  }, [hasMoreRecs, isLoadingRecs, isAllowedToFetch, isRateLimited]);

  if (!image) {
    return (
      <div className="container mt-5 fade-in">
        <button onClick={onClose} className="btn btn-secondary mb-4">
          {t('goBack')}
        </button>
        <div className="alert alert-danger text-center shadow-sm">
          <h4 className="alert-heading">{t('imageMissing')}</h4>
          <p>{t('imageUnavailable')}</p>
        </div>
      </div>
    );
  }

  /**
   * Formats tags according to Philomena's URL standards.
   * @param {string[]} tags - Image tags to encode.
   * @returns {string} - Tag slug for the download path.
   */
  const formatPhilomenaTags = (tags) => {
    return tags
      .map((tag) => tag.toLowerCase().trim().replace(/\s+/g, '+').replace(/:/g, '-colon-'))
      .join('_');
  };

  /**
   * Builds a direct download link.
   * @param {string} url - Original media URL.
   * @returns {string} - URL targeting the download endpoint.
   */
  const getDownloadUrl = (url) => {
    return url.replace('/img/view/', '/img/download/');
  };

  /**
   * Generates a full download URL with ID and tags.
   * @param {string} url - Original media URL.
   * @param {string[]} tags - Tags to include in the filename.
   * @returns {string} - Download URL with the image ID and tag slug.
   */
  const getFullDownloadUrl = (url, tags) => {
    /**
     * Download endpoint.
     * @type {string} - Media path after replacing the URL prefix.
     */
    const baseSwapped = getDownloadUrl(url);

    // Separate the extension from the path
    /**
     * Extension boundary.
     * @type {number} - Position of the last period in the path.
     */
    const lastDotIndex = baseSwapped.lastIndexOf('.');
    /**
     * File suffix.
     * @type {string} - Extension preserved in the download name.
     */
    const extension = baseSwapped.substring(lastDotIndex);
    /**
     * Filename stem.
     * @type {string} - Media path without its extension.
     */
    const pathWithoutExt = baseSwapped.substring(0, lastDotIndex);

    // Isolate the ID
    /**
     * URL segments.
     * @type {string[]} - Path components used to isolate the image ID.
     */
    const pathParts = pathWithoutExt.split('/');
    /**
     * Filename identifier.
     * @type {string} - Image number extracted from the media URL.
     */
    const id = pathParts.pop() ?? '';
    /**
     * Parent path.
     * @type {string} - Download URL without the filename.
     */
    const baseUrl = pathParts.join('/');

    /**
     * Filename tags.
     * @type {string} - Formatted text appended to the image number.
     */
    const slug = formatPhilomenaTags(tags);

    // Pattern: {base}/{id}__{tags}.{ext}
    return `${baseUrl}/${id}__${slug}${extension}`;
  };

  /**
   * Starts a browser download.
   * @param {string} downloadUrl - Media link to activate.
   * @returns {void} - Triggers the link without waiting for transfer.
   */
  const handleDownloadTemplate = (downloadUrl) => {
    /**
     * Download control.
     * @type {HTMLAnchorElement} - Temporary anchor used to start the transfer.
     */
    const link = document.createElement('a');

    link.href = downloadUrl;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  /**
   * Downloads with tags.
   * @returns {void} - Starts a transfer with a descriptive filename.
   */
  const handleDownloadWithTags = () =>
    handleDownloadTemplate(getFullDownloadUrl(image.representations.full, image.tags));

  /**
   * Downloads by image ID.
   * @returns {void} - Activates the direct download link.
   */
  const handleDownload = () => handleDownloadTemplate(getDownloadUrl(image.representations.full));

  /**
   * Copies viewer text.
   * @param {string} text - Content to place on the clipboard.
   * @returns {void} - Starts the copy operation without awaiting it.
   */
  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert(t('copied'));
  };

  /**
   * Selects tag styling.
   * @param {string} tag - Tag name including any namespace.
   * @returns {string} - CSS class for the tag category.
   */
  const getTagClass = (tag) => {
    const extraTag = tagsPrefixCssList.find((i) => tag.startsWith(i.prefix));
    return `tag-${tag
      .replace(/[^a-zA-Z\s:]/g, '')
      .replace(/:/g, '-')
      .replace(/\s+/g, '-')
      .toLowerCase()
      .trim()}${extraTag ? ` tag-${extraTag.className}` : ''}`;
  };

  /**
   * Routes a profile click.
   * @param {import('react').MouseEvent} e - Click on the author link.
   * @param {string} booruUrl - Board hosting the account.
   * @param {string} username - Author display name.
   * @param {number} id - Board-specific author ID.
   */
  const handleProfileClick = (e, booruUrl, username, id) => {
    if (localStorage.getItem('app_inAppProfileViewer') === 'true') {
      e.preventDefault();
      onOpenProfile(booruUrl, username, id);
    }
  };

  const sources = image.sourceUrls ? image.sourceUrls : image.sourceUrl ? [image.sourceUrl] : [];

  const bbcodeFull = `[img]${image.representations.full}[/img]\n[url=${image.booruUrl}/images/${image.id}]${t('viewOnBoard')}[/url] - [url=${sources[0] || ''}]${t('originalSource')}[/url]`;
  const bbcodeThumb = `[url=${image.booruUrl}/images/${image.id}][img]${image.representations.thumb}[/img][/url]\n[url=${image.booruUrl}/images/${image.id}]${t('viewOnBoard')}[/url] - [url=${sources[0] || ''}]${t('originalSource')}[/url]`;

  const isFav = interaction === 'faved';
  const isUp = isFav || interaction === 'upVote';
  const isDown = !isFav && interaction === 'downVote';

  const faveBackground =
    isFav && isLocalFaved
      ? 'var(--fave-color)'
      : isFav
        ? 'var(--fave-color)'
        : isLocalFaved
          ? 'var(--local-fave-color)'
          : null;

  const faveText = `${isFav && isLocalFaved ? '★ [B]' : isLocalFaved ? '★ [L]' : '★'} ${image.faves}`;

  return (
    <div className="fade-in position-relative">
      {/* Global Loading Overlay for general application state */}
      {(isLoading || isNavigating) && <Loading />}

      {/* Top Toolbar */}
      <div className="viewer-toolbar d-flex flex-wrap align-items-center px-3 py-1 gap-3">
        {/* Quick Navigation and Back controls */}
        <div className="ms-auto d-flex gap-1 align-items-center">
          <button
            onClick={() => handleNavigation('prev')}
            className="btn-tool fw-bold px-3 py-1"
            disabled={isNavigating}
            title={t('previousArrow')}
          >
            &lt;
          </button>
          <button onClick={onClose} className="btn-tool px-3 py-1 fw-bold" title={t('backGallery')}>
            {t('back')}
          </button>
          <button
            onClick={() => handleNavigation('next')}
            className="btn-tool fw-bold px-3 py-1"
            disabled={isNavigating}
            title={t('nextArrow')}
          >
            &gt;
          </button>
        </div>

        <div className="d-flex align-items-center gap-3 ms-1 fw-bold">
          {localFavesEnabled ? (
            <button
              className={`active-fave btn-tool fw-bold border-0 p-0 m-0 px-2${isFav || isLocalFaved ? ' rounded' : ''}`}
              style={{
                backgroundColor: faveBackground ?? undefined,
                color: '#fff',
              }}
              onClick={handleToggleFave}
              title={localFavesEnabled ? t('toggleFavorite') : t('favorites')}
            >
              {faveText}
            </button>
          ) : (
            <span
              className={`active-fave${isFav || isLocalFaved ? ' px-2 rounded' : ''}`}
              style={
                isFav || isLocalFaved
                  ? { backgroundColor: faveBackground ?? undefined, color: '#fff' }
                  : {}
              }
            >
              {faveText}
            </span>
          )}
          <span
            className={`active-up${isUp ? ' px-2 rounded' : ''}`}
            style={isUp ? { backgroundColor: 'var(--upvote-color)', color: '#fff' } : {}}
          >
            ↑ {image.upvotes}
          </span>
          <span>{image.upvotes - image.downvotes}</span>
          <span
            className={`active-down${isDown ? ' px-2 rounded' : ''}`}
            style={isDown ? { backgroundColor: 'var(--downvote-color)', color: '#fff' } : {}}
          >
            ↓ {image.downvotes}
          </span>
          <span>💬 {image.commentCount || comments.length}</span>
        </div>

        <div className="me-auto d-flex flex-wrap gap-1">
          <OfflineButton key={image.booruUrl + image.id} image={image} />
          <a
            href={`${image.booruUrl}/${image.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-tool"
          >
            {t('viewBoard')}
          </a>
          <button
            onClick={handleDownloadWithTags}
            rel="nofollow"
            title={t('downloadTags')}
            className="btn-tool"
          >
            {t('download')}
          </button>
          <button
            onClick={handleDownload}
            rel="nofollow"
            title={t('viewNoTags')}
            className="btn-tool"
          >
            {t('downloadShort')}
          </button>
        </div>
      </div>

      {/* Sub-info bar */}
      <div className="viewer-subinfo border-bottom" style={{ borderColor: 'var(--app-border)' }}>
        {t('uploaded')} {timeSince(uploadDate)} {t('by')}{' '}
        <strong>
          {image.uploaderId ? (
            <ProfileLink
              booruUrl={image.booruUrl}
              username={image.uploader ?? ''}
              userId={image.uploaderId}
              className="btn-tool"
              onClick={(e) =>
                handleProfileClick(e, image.booruUrl, image.uploader ?? '', image.uploaderId ?? 0)
              }
              openProfile={(booruUrl, username, id) => onOpenProfile(booruUrl, username, id)}
            >
              {uploaderName}
            </ProfileLink>
          ) : (
            <span className="px-2">{uploaderName}</span>
          )}
        </strong>{' '}
        {image.width}x{image.height} {fileExtension.toUpperCase()} {formatBytes(image.size)}{' '}
        {t('in')} {new URL(image.booruUrl).hostname}
      </div>

      {/* Image Area */}
      <div
        key={image.id}
        className="position-relative d-flex justify-content-center align-items-center bg-black mb-4 mx-auto shadow-sm"
        style={{
          filter: revealed ? 'none' : 'blur(100px)',
          transition: 'filter 0.3s ease',
          minHeight: '400px',
          cursor: isVideo ? 'default' : isZoomed ? 'zoom-out' : 'zoom-in',
          borderBottom: '1px solid #111',
        }}
        onClick={(e) => {
          if (!revealed) {
            e.preventDefault();
            e.stopPropagation();
            setRevealed(true);
          } else if (!isVideo && isMediaLoaded) {
            const { large, full } = image.representations;
            const current = e.currentTarget.querySelector('img');
            if (current && !useOriginal && large && large !== full) {
              const { width, height } = current.getBoundingClientRect();
              setZoomPlaceholder({ width, height });
            }
            setIsZoomed(!isZoomed);
          }
        }}
      >
        {/* Visual Loading State overlay for the media box */}
        {mediaFailed ? (
          <div
            className="position-absolute w-100 h-100 top-0 start-0 d-flex align-items-center justify-content-center gap-2 bg-black text-white"
            style={{ zIndex: 5 }}
            role="alert"
          >
            {t('imageLinkFailed')}
            <button
              className="btn btn-outline-light"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setMediaFailed(false);
                setUseOriginal(false);
                setAttempt((previous) => previous + 1);
              }}
            >
              {t('retry')}
            </button>
          </div>
        ) : (
          (!isMediaLoaded || zoomPlaceholder) && (
            <div
              className="position-absolute top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center bg-black"
              style={{ zIndex: 5 }}
            >
              <div role="status" className="d-flex align-items-center gap-2 text-white">
                <span className="spinner-border text-primary" aria-hidden="true" />
                {zoomPlaceholder ? (
                  t('loadingSize')
                ) : (
                  <span className="visually-hidden">{t('loadingMedia')}</span>
                )}
              </div>
            </div>
          )
        )}

        {isVideo ? (
          <MediaPlayer
            ref={videoRef}
            className="booru-video-player"
            src={image.representations.full}
            onCanPlay={() => setIsMediaLoaded(true)}
            onCanPlayThrough={() => setIsMediaLoaded(true)}
            style={{ opacity: isMediaLoaded ? 1 : 0, transition: 'opacity 0.2s ease-in' }}
            autoPlay={plyrAutoplay}
            loop={plyrLoop}
            muted={plyrMuted}
            storage={plyrStorage ? 'media-player' : null}
            hideControlsOnMouseLeave={plyrHideControls}
          >
            <MediaProvider />
            {/* Layouts */}
            <DefaultAudioLayout icons={defaultLayoutIcons} translations={playerTranslations()} />
            <DefaultVideoLayout icons={defaultLayoutIcons} translations={playerTranslations()} />
          </MediaPlayer>
        ) : (
          <ManagedImage
            booruUrl={image.booruUrl}
            key={`${image.booruUrl}:${image.id}:${image.spoilered}:${imageSrc}:${attempt}`}
            blankWhileLoading
            src={imageSrc}
            alt={image.tags?.join(', ')}
            onLoad={() => {
              setZoomPlaceholder(null);
              setIsMediaLoaded(true);
            }}
            onError={() => {
              setZoomPlaceholder(null);
              setIsMediaLoaded(false);
              if (image.representations.full && imageSrc !== image.representations.full)
                setUseOriginal(true);
              else setMediaFailed(true);
            }}
            style={{
              maxWidth: '100%',
              ...zoomPlaceholder,
              maxHeight: zoomPlaceholder || isZoomed ? 'none' : '85vh',
              objectFit: 'contain',
              transition: 'max-height 0.2s ease-in-out, opacity 0.2s ease-in',
              opacity: isMediaLoaded ? 1 : 0,
            }}
          />
        )}
        {!revealed && (
          <div
            className="position-absolute top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
            style={{ backgroundColor: 'rgba(0,0,0,0.4)', cursor: 'pointer', zIndex: 10 }}
            onClick={() => setRevealed(true)}
            title={t('revealSpoiler')}
          >
            <span className="badge bg-danger fs-6 fw-bold shadow-sm">
              <i className="bi bi-eye-slash me-1"></i>
              {t('spoiler')}
            </span>
          </div>
        )}
      </div>

      {/* Content Area */}
      <div
        className="container-fluid"
        style={{ maxWidth: enableRecs ? '1600px' : '980px', transition: 'max-width 0.3s ease' }}
      >
        <div className={`row justify-content-center ${enableRecs ? 'g-4' : ''}`}>
          {/* Main Left Content */}
          <div className={enableRecs ? 'col-12 col-md-9' : 'col-12'}>
            {/* Lazy Load Block Visual (shows if the user fast-navigated and hasn't interacted yet) */}
            {!isInteractionReady && (
              <div
                className="alert text-center fw-bold shadow-sm border-0 d-flex flex-column justify-content-center"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  color: 'var(--app-text-muted)',
                  minHeight: '200px',
                  borderLeft: '4px solid var(--app-primary) !important',
                }}
              >
                <div className="mb-2 fs-3">
                  <i className="bi bi-mouse3"></i>
                </div>
                <div>{t('paused')}</div>
                <div className="small fw-normal mt-1">{t('scrollDetails')}</div>
              </div>
            )}

            {isInteractionReady && (
              <>
                {/* Description Panel */}
                <div className="philo-panel">
                  <div className="philo-panel-header">{t('description')}</div>
                  <div className="philo-panel-body text-muted p-2">
                    {image.description ? (
                      <CommentBody
                        body={image.description}
                        booruUrl={image.booruUrl}
                        imageId={image.id}
                        imageReps={image.representations}
                        onOpenProfileLink={onOpenProfile}
                        onOpenImageLink={onOpenImage}
                        setIsLoading={setIsLoading}
                      />
                    ) : (
                      <i>{t('noDescription')}</i>
                    )}
                  </div>
                </div>

                {/* Tags Panel */}
                <div className="philo-panel">
                  <div className="philo-panel-header">
                    {t('tags')}{' '}
                    <a
                      className="text-muted ms-auto fw-normal text-sm"
                      href={`${image.booruUrl}/images/${image.id}/tag_changes`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t('history')}
                      {image.tags?.length || 0} {t('tagsSuffix')}
                    </a>
                  </div>
                  <div className="philo-panel-body p-2">
                    <div className="philo-tag-container">
                      {image.tags?.map((tag, idx) => (
                        <div
                          key={idx}
                          className={`philo-tag ${getTagClass(tag)}`}
                          style={{ cursor: 'pointer' }}
                          onClick={() => onSearch(tag)}
                          title={t('searchTag', { tag: tag })}
                        >
                          <span className={'philo-tag-name'}>{tag}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Source Panel */}
                <div className="philo-panel">
                  <div className="philo-panel-header">{t('sources')}</div>
                  <div className="philo-panel-body p-2">
                    {sources.length > 0 ? (
                      sources.map((sourceUrl, i) => (
                        <a
                          key={i}
                          href={sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="d-block text-truncate"
                        >
                          {sourceUrl}
                        </a>
                      ))
                    ) : (
                      <i className="text-muted">{t('noSource')}</i>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="d-flex gap-2 mb-4">
                  <a
                    className="btn btn-sm btn-secondary fw-bold px-3"
                    href={`${image.booruUrl}/images/${image.id}/reports/new`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t('report')}
                  </a>
                  <button
                    className={`btn btn-sm fw-bold px-3 ${showShare ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setShowShare(!showShare)}
                  >
                    {t('share')}
                  </button>
                </div>

                {/* Share Panel */}
                {showShare && (
                  <div className="philo-panel mb-4 shadow-sm">
                    <div className="philo-panel-body p-2">
                      <div className="mb-3 d-flex align-items-center">
                        <label className="fw-bold me-2" style={{ width: '120px' }}>
                          {t('smallThumb')}
                        </label>
                        <input
                          type="text"
                          className="form-control form-control-sm me-2 bg-dark text-light border-secondary"
                          value={`>>${image.id}s`}
                          readOnly
                        />
                        <button
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => copyToClipboard(`>>${image.id}s`)}
                        >
                          {t('copyButton')}
                        </button>
                      </div>
                      <div className="mb-3 d-flex align-items-center">
                        <label className="fw-bold me-2" style={{ width: '120px' }}>
                          {t('thumbnail')}
                        </label>
                        <input
                          type="text"
                          className="form-control form-control-sm me-2 bg-dark text-light border-secondary"
                          value={`>>${image.id}t`}
                          readOnly
                        />
                        <button
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => copyToClipboard(`>>${image.id}t`)}
                        >
                          {t('copyButton')}
                        </button>
                      </div>
                      <div
                        className="mb-4 d-flex align-items-center border-bottom pb-4"
                        style={{ borderColor: '#333' }}
                      >
                        <label className="fw-bold me-2" style={{ width: '120px' }}>
                          {t('preview')}
                        </label>
                        <input
                          type="text"
                          className="form-control form-control-sm me-2 bg-dark text-light border-secondary"
                          value={`>>${image.id}p`}
                          readOnly
                        />
                        <button
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => copyToClipboard(`>>${image.id}p`)}
                        >
                          {t('copyButton')}
                        </button>
                      </div>

                      <h6 className="fw-normal mb-3">{t('bbCode')}</h6>
                      <div className="mb-3">
                        <div className="d-flex justify-content-between mb-1">
                          <label className="fw-bold fs-6">{t('fullCode')}</label>
                          <button
                            className="btn btn-sm btn-link text-decoration-none text-muted p-0"
                            onClick={() => copyToClipboard(bbcodeFull)}
                          >
                            {t('copyButton')}
                          </button>
                        </div>
                        <textarea
                          className="form-control form-control-sm bg-dark text-light border-secondary"
                          rows={3}
                          readOnly
                          value={bbcodeFull}
                        ></textarea>
                      </div>
                      <div className="mb-2">
                        <div className="d-flex justify-content-between mb-1">
                          <label className="fw-bold fs-6">{t('thumbCode')}</label>
                          <button
                            className="btn btn-sm btn-link text-decoration-none text-muted p-0"
                            onClick={() => copyToClipboard(bbcodeThumb)}
                          >
                            {t('copyButton')}
                          </button>
                        </div>
                        <textarea
                          className="form-control form-control-sm bg-dark text-light border-secondary"
                          rows={3}
                          readOnly
                          value={bbcodeThumb}
                        ></textarea>
                      </div>
                    </div>
                  </div>
                )}

                {/* Comments Section */}
                <div
                  className="d-flex align-items-center mb-3 border-bottom pb-2"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <h5 className="fw-bold mb-0 me-3">
                    {comments.length} {t('postedComments')}
                  </h5>
                  <button
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => setRefreshTrigger((prev) => prev + 1)}
                  >
                    {t('refresh')}
                  </button>
                </div>

                {isLoadingComments ? (
                  <div className="text-center py-4">
                    <div className="spinner-border text-primary" role="status"></div>
                  </div>
                ) : comments.length === 0 ? (
                  <div className="text-center">{t('emptyComments')}</div>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {comments.map((comment) => (
                      <div
                        key={comment.id}
                        className="philo-panel mb-0 d-flex flex-column flex-sm-row p-3"
                      >
                        {/* Avatar Left Box */}
                        <div
                          className="me-3 mb-2 mb-sm-0 text-center"
                          style={{ width: '80px', flexShrink: 0 }}
                        >
                          <ManagedImage
                            booruUrl={image.booruUrl}
                            loading="lazy"
                            alt=""
                            src={comment.avatar || undefined}
                            className="bg-secondary rounded mb-1"
                            style={{
                              width: '80px',
                              height: '80px',
                              objectFit: 'cover',
                            }}
                          />
                        </div>

                        {/* Comment Content */}
                        <div className="flex-grow-1">
                          <div className="d-flex justify-content-between border-bottom pb-1 mb-2">
                            <span className="fw-bold fs-5" style={{ color: 'var(--app-text)' }}>
                              {comment.userId ? (
                                <ProfileLink
                                  booruUrl={image.booruUrl}
                                  username={comment.author}
                                  userId={comment.userId}
                                  onClick={(e) =>
                                    handleProfileClick(
                                      e,
                                      image.booruUrl,
                                      comment.author,
                                      comment.userId ?? 0,
                                    )
                                  }
                                  openProfile={(booruUrl, username, id) =>
                                    onOpenProfile(booruUrl, username, id)
                                  }
                                >
                                  {comment.author}
                                </ProfileLink>
                              ) : (
                                (comment.author ?? t('anonymous'))
                              )}
                            </span>
                          </div>
                          <div className="mb-3" style={{ fontSize: '0.95rem' }}>
                            <CommentBody
                              body={comment.body}
                              booruUrl={image.booruUrl}
                              imageId={image.id}
                              imageReps={image.representations}
                              onOpenProfileLink={onOpenProfile}
                              onOpenImageLink={onOpenImage}
                              setIsLoading={setIsLoading}
                            />
                          </div>
                          <div
                            className="d-flex justify-content-between text-muted"
                            style={{ fontSize: '0.75rem' }}
                          >
                            <div>
                              {t('posted')} {timeSince(comment.createdAt)}
                              <br />
                              <a
                                href={`${image.booruUrl}/images/${image.id}/comments/${comment.id}/reports/new`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-muted text-decoration-none"
                              >
                                {t('reportComment')}
                              </a>
                            </div>
                            <div className="d-flex align-items-end gap-2">
                              <a
                                href={`${image.booruUrl}/images/${image.id}#comment_${comment.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-muted text-decoration-none"
                              >
                                {t('link')}
                              </a>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right Sidebar: Recommendations */}
          {enableRecs && (
            <div className="col-12 col-md-2 d-flex flex-column gap-3">
              <h5
                className="fw-bold mb-0 border-bottom pb-2"
                style={{ borderColor: 'var(--app-border)' }}
              >
                {t('similar')}
              </h5>

              {!isInteractionReady ? (
                <div
                  className="text-muted text-center p-3 border rounded border-dashed"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  {t('waitingAction')}
                </div>
              ) : isLoadingRecs && recommendations.length === 0 ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status"></div>
                </div>
              ) : recommendations.length === 0 ? (
                <div className="d-flex flex-column gap-2">
                  <div
                    className="text-muted text-center p-3 border rounded border-dashed"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    {t('noRecommendations')}
                  </div>
                  {/* Fix 2: Button to try to search again by image new tags from the original image */}
                  <button
                    className="btn btn-sm btn-outline-primary fw-bold"
                    onClick={handleRetryRecs}
                  >
                    {t('retryRecommendations')}
                  </button>
                </div>
              ) : (
                <div className="row row-cols-2 row-cols-lg-1 g-3">
                  {recommendations.map((recImg) => (
                    <div key={`${recImg.booruUrl}_${recImg.id}`}>
                      <Image img={recImg} onOpenImage={onOpenImage} />
                    </div>
                  ))}
                </div>
              )}

              {/* Security Alert if Rate Limited */}
              {isRateLimited && isInteractionReady && (
                <div
                  className="alert p-3 mb-0 rounded shadow-sm border-0 mt-3"
                  style={{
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
                    <span className="small fw-semibold text-muted">{t('autoLoadDisabled')}</span>
                  </div>
                </div>
              )}

              {/* Infinite Scroll Trigger Element */}
              {hasMoreRecs &&
                !isRateLimited &&
                recommendations.length > 0 &&
                isInteractionReady && (
                  <div ref={observerTarget} className="text-center py-3 w-100 mt-2">
                    {isLoadingRecs ? (
                      <div
                        className="spinner-border text-primary spinner-border-sm"
                        role="status"
                      ></div>
                    ) : (
                      <span className="text-muted small fw-semibold">{t('scrollMore')}</span>
                    )}
                  </div>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
