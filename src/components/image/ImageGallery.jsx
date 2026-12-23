import { useSyncExternalStore } from 'react';
import { staticVideo, subscribeImageMemory } from '../../services/imageMemory.js';
import { useVote, publish } from '../../services/imageUpdates.js';
import { openTab } from '../../PwaTabs.jsx';
import { t } from '../../i18n.js';
import { ManagedImage } from '../utils/ManagedImage.jsx';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

import { getHoverDelay, isHoverEnabled } from '../../services/galleryHover.js';
import { logger } from '../../Console.mjs';
import { checkLocalFave, toggleLocalFave } from '../../services/api/LocalFaves.js';

/**
 * Gallery data types.
 * @typedef {import('../../services/api/Images.js').ImageResult} ImageResult - Result displayed on a card.
 * @typedef {import('../../services/api/Images.js').ImageObj} ImageObj - Underlying board image record.
 */

/**
 * Helper component to render a grouped submenu for URLs.
 * @param {{ id: string, icon: string, label: string, url: string, openLeft: boolean, onActionRecord: (id: string, actionType: string) => void, onClose: () => void }} props - Group identity, presentation and actions.
 */
const ContextMenuGroup = ({ id, icon, label, url, openLeft, onActionRecord, onClose }) => {
  /**
   * Submenu visibility.
   * @type {UseStateTemplate<boolean>} - Whether this group is expanded.
   */
  const [isOpen, setIsOpen] = useState(false);

  /**
   * Runs a menu command.
   * @param {string} type - Action selected in this group.
   */
  const handleAction = (type) => {
    if (type === 'copy') navigator.clipboard.writeText(url);
    if (type === 'tab') openTab(url);
    if (type === 'window') open(url, '_blank', 'width=900,height=600,noopener,noreferrer');

    if (onActionRecord) onActionRecord(id, type);
    if (onClose) onClose();
  };

  return (
    <div
      className="position-relative"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        className="dropdown-item d-flex justify-content-between align-items-center fw-semibold rounded"
        style={{
          fontSize: '0.85rem',
          padding: '0.4rem 1rem',
          cursor: 'default',
        }}
        onClick={(e) => e.preventDefault()}
      >
        <span>
          <i
            className={`${icon} me-2 text-primary`}
            style={{ width: '16px', textAlign: 'center' }}
          ></i>
          {label}
        </span>
        <i className="fa-solid fa-chevron-right ms-4 text-muted" style={{ fontSize: '0.7rem' }}></i>
      </button>

      {isOpen && (
        <div
          className="dropdown-menu context-menu show shadow position-absolute border p-1"
          style={{
            top: '-5px',
            ...(openLeft
              ? { right: '100%', left: 'auto', marginRight: '2px' }
              : { left: '100%', right: 'auto', marginLeft: '2px' }),
            margin: 0,
            backgroundColor: 'var(--app-surface)',
            minWidth: '170px',
          }}
        >
          <button
            className="dropdown-item fw-semibold rounded py-1"
            style={{ fontSize: '0.85rem' }}
            onClick={() => handleAction('copy')}
          >
            <i className="fa-solid fa-copy me-2" style={{ width: '16px', textAlign: 'center' }}></i>{' '}
            {t('copyUrl')}
          </button>
          <button
            className="dropdown-item fw-semibold rounded py-1"
            style={{ fontSize: '0.85rem' }}
            onClick={() => handleAction('tab')}
          >
            <i
              className="fa-solid fa-arrow-up-right-from-square me-2"
              style={{ width: '16px', textAlign: 'center' }}
            ></i>{' '}
            {t('newTab')}
          </button>
          <button
            className="dropdown-item fw-semibold rounded py-1"
            style={{ fontSize: '0.85rem' }}
            onClick={() => handleAction('window')}
          >
            <i
              className="fa-solid fa-window-restore me-2"
              style={{ width: '16px', textAlign: 'center' }}
            ></i>{' '}
            {t('newWindow')}
          </button>
        </div>
      )}
    </div>
  );
};

/**
 * Builds the image context menu.
 * @param {{ x: number, y: number, img: ImageResult, onClose: () => void, onOpenImage?: (img: ImageResult) => void, hostname: string }} props - Pointer position, image and menu callbacks.
 */
const ContextMenu = ({ x, y, img, onClose, onOpenImage, hostname }) => {
  /**
   * Internal permalink.
   * @type {string} - Image route in this app.
   */
  const appImageUrl = `${location.origin}/${hostname}/images/${img.id}`;
  /**
   * Original permalink.
   * @type {string} - Image page on the source board.
   */
  const booruImageUrl = `${img.booruUrl}/images/${img.id}`;
  /**
   * Media link.
   * @type {string | undefined} - Direct URL of the full representation.
   */
  const fullImageUrl = img.representations?.full;
  /**
   * Attribution link.
   * @type {string | undefined} - Original source associated with the image.
   */
  const sourceUrl = img.sourceUrl;
  /**
   * Profile availability.
   * @type {boolean} - Whether the uploader can be linked.
   */
  const hasProfile = img.uploaderId ? true : false;

  /**
   * Internal profile.
   * @type {string} - User route in this app.
   */
  const appProfileUrl = hasProfile
    ? `${location.origin}/${hostname}/profiles/${img.uploaderId || img.uploader}`
    : '';

  /**
   * External profile.
   * @type {string} - User page on the original board.
   */
  const booruProfileUrl = hasProfile
    ? `${img.booruUrl}/profiles/${encodeURIComponent((img.uploader ?? '').replace(/ /g, '+'))}`
    : '';

  /**
   * Menu structure.
   * @type {Array<{ id: string, icon: string, label: string, url: string }>} - Related actions grouped by destination.
   */
  const groups = [
    { id: 'appImage', icon: 'fa-solid fa-image', label: t('imagePage'), url: appImageUrl },
    {
      id: 'booruImage',
      icon: 'fa-solid fa-globe',
      label: t('boardImage'),
      url: booruImageUrl,
    },
    {
      id: 'fullImage',
      icon: 'fa-solid fa-expand',
      label: t('original'),
      url: fullImageUrl,
    },
  ];

  if (sourceUrl) {
    groups.push({
      id: 'sourceLink',
      icon: 'fa-solid fa-link',
      label: t('sourceLink'),
      url: sourceUrl,
    });
  }

  if (hasProfile) {
    groups.push({
      id: 'appAuthor',
      icon: 'fa-solid fa-id-badge',
      label: t('authorProfile'),
      url: appProfileUrl,
    });
    groups.push({
      id: 'booruAuthor',
      icon: 'fa-solid fa-user-circle',
      label: t('boardAuthor'),
      url: booruProfileUrl,
    });
  }

  /**
   * Horizontal placement.
   * @type {boolean} - Whether to expand toward the left.
   */
  const openLeft = x > window.innerWidth - 380;
  /**
   * Horizontal offset.
   * @type {number} - Menu position adjusted to the viewport.
   */
  const safeX = Math.min(x, window.innerWidth - 220);

  /**
   * Menu height estimate.
   * @type {number} - Number of entries used for positioning.
   */
  const totalItemsCount = (onOpenImage ? 1 : 0) + groups.length + 2;
  /**
   * Vertical offset.
   * @type {number} - Menu position adjusted to the viewport.
   */
  const safeY = Math.min(y, window.innerHeight - totalItemsCount * 40);
  /**
   * Image navigation preference.
   * @type {boolean} - Whether to open results in the viewer.
   */
  const openImagesInApp = localStorage.getItem('app_inAppViewer') === 'true';

  /**
   * Preference key.
   * @type {string} - Storage entry for the last menu command.
   */
  const ACTION_KEY = 'app_lastImageMenuAction';

  /**
   * Remembers a menu choice.
   * @param {string} groupId - Group containing the chosen command.
   * @param {string} actionType - Command to reuse.
   */
  const handleActionRecord = (groupId, actionType) => {
    localStorage.setItem(ACTION_KEY, JSON.stringify({ groupId, actionType }));
  };

  /**
   * Saved command.
   * @type {string | null} - Serialized menu preference.
   */
  const lastActionStr = localStorage.getItem(ACTION_KEY);
  /**
   * Previous choice.
   * @type {{ groupId: string, actionType: string, group: { id: string, icon: string, label: string, url: string } } | null} - Last action available for reuse.
   */
  let lastAction = null;

  if (lastActionStr) {
    try {
      /**
       * Decoded preference.
       * @type {{ groupId: string, actionType: string }} - Group and command read from storage.
       */
      const parsed = JSON.parse(lastActionStr);
      /**
       * Matching section.
       * @type {{ id: string, icon: string, label: string, url: string } | undefined} - Menu group containing the saved action.
       */
      const targetGroup = groups.find((g) => g.id === parsed.groupId);
      if (targetGroup && targetGroup.url) {
        lastAction = { ...parsed, group: targetGroup };
      }
    } catch (e) {
      logger.error(e);
      // Storage parsing failed, safely ignore
    }
  }

  /**
   * Looks up command presentation.
   * @param {string} type - Action identifier.
   * @returns {{ label: string, icon: string }} - Label and icon for the menu entry.
   */
  const getActionDetails = (type) => {
    if (type === 'copy') return { label: t('copy'), icon: 'fa-solid fa-copy' };
    if (type === 'tab')
      return { label: t('newTab'), icon: 'fa-solid fa-arrow-up-right-from-square' };
    if (type === 'window') return { label: t('newWindow'), icon: 'fa-solid fa-window-restore' };
    return { label: '', icon: '' };
  };

  return createPortal(
    <>
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          zIndex: 1040,
        }}
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        className="dropdown-menu context-menu show shadow p-1"
        style={{
          position: 'fixed',
          top: Math.max(0, safeY),
          left: Math.max(0, safeX),
          zIndex: 1050,
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
          minWidth: '220px',
        }}
      >
        {lastAction && (
          <>
            <button
              className="dropdown-item d-flex justify-content-start align-items-center fw-bold rounded mb-1"
              style={{
                fontSize: '0.85rem',
                padding: '0.4rem 1rem',
                backgroundColor: 'rgba(13, 110, 253, 0.1)',
                color: 'var(--app-text)',
              }}
              onClick={(e) => {
                e.preventDefault();
                /**
                 * Menu command.
                 * @type {string} - Action associated with this entry.
                 */
                const type = lastAction.actionType;
                /**
                 * Command destination.
                 * @type {string} - Link used by the selected action.
                 */
                const url = lastAction.group.url;

                if (type === 'copy') navigator.clipboard.writeText(url);
                if (type === 'tab') openTab(url);
                if (type === 'window')
                  open(url, '_blank', 'width=900,height=600,noopener,noreferrer');

                handleActionRecord(lastAction.groupId, type);
                onClose();
              }}
            >
              <i
                className={`${getActionDetails(lastAction.actionType).icon} me-2 text-primary`}
                style={{ width: '16px', textAlign: 'center' }}
              ></i>
              <span className="text-truncate">
                {t('quick')} {getActionDetails(lastAction.actionType).label}:{' '}
                {lastAction.group.label}
              </span>
            </button>
            <hr className="dropdown-divider my-1" style={{ borderColor: 'var(--app-border)' }} />
          </>
        )}

        {!openImagesInApp && (
          <>
            <button
              className="dropdown-item d-flex justify-content-start align-items-center fw-semibold rounded"
              style={{
                fontSize: '0.85rem',
                padding: '0.4rem 1rem',
              }}
              onClick={(e) => {
                e.preventDefault();
                if (onOpenImage) onOpenImage(img);
                onClose();
              }}
            >
              <i
                className="fa-solid fa-eye me-2 text-primary"
                style={{ width: '16px', textAlign: 'center' }}
              ></i>
              {t('openViewer')}
            </button>
            <hr className="dropdown-divider my-1" style={{ borderColor: 'var(--app-border)' }} />
          </>
        )}

        {groups.map((group) => (
          <ContextMenuGroup
            key={group.id}
            id={group.id}
            icon={group.icon}
            label={group.label}
            url={group.url}
            openLeft={openLeft}
            onActionRecord={handleActionRecord}
            onClose={onClose}
          />
        ))}
      </div>
    </>,
    document.body,
  );
};

/**
 * Renders an individual gallery card.
 * @param {{ img: ImageResult; className?: string; onOpenImage?: (img: ImageResult) => void }} props - Image, display options and interaction callbacks.
 */
export const Image = ({ img, className, onOpenImage }) => {
  const [unspoileredIds, setUnspoileredIds] = useState(
    /** Spoiler exceptions. @type {Set<number>} - IDs revealed during this session. */ (new Set()),
  );

  const [contextMenu, setContextMenu] = useState(
    /**
     * Card menu.
     * @type {{ visible: boolean, x: number, y: number }} - Active context menu state.
     */ ({ visible: false, x: 0, y: 0 }),
  );

  /**
   * Image navigation preference.
   * @type {boolean} - Whether to open results in the viewer.
   */
  const openImagesInApp = localStorage.getItem('app_inAppViewer') === 'true';

  /**
   * Favorites preference.
   * @type {boolean} - Whether browser favorites are enabled.
   */
  const localFavesEnabled = localStorage.getItem('app_localFavesEnabled') === 'true';

  /**
   * Saved status.
   * @type {UseStateTemplate<boolean>} - Whether this card is a local favorite.
   */
  const [isLocal, setIsLocal] = useState(false);
  const interaction = useVote(img, setIsLocal);

  useEffect(() => {
    let isMounted = true;
    /**
     * Reads the local favorite flag.
     * @returns {Promise<void>} - Resolves after checking browser storage.
     */
    const fetchLocalState = async () => {
      /**
       * Favorite lookup.
       * @type {boolean} - Whether the image was found locally.
       */
      const status = await checkLocalFave(img.id, img.booruUrl);
      if (!isMounted) return;
      setIsLocal(status);
    };
    fetchLocalState();
    return () => {
      isMounted = false;
    };
  }, [img.id, img.booruUrl]);

  useEffect(() => {
    if (!contextMenu.visible) return;

    const handleClickOutside = () => setContextMenu({ visible: false, x: 0, y: 0 });
    document.addEventListener('click', handleClickOutside);

    return () => document.removeEventListener('click', handleClickOutside);
  }, [contextMenu.visible]);

  /**
   * Opens the card menu.
   * @param {import('react').MouseEvent} e - Secondary click on the card.
   */
  const handleContextMenu = (e) => {
    setHoverCard(null);
    e.preventDefault();
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
    });
  };

  const closeContextMenu = () => {
    setContextMenu({ visible: false, x: 0, y: 0 });
  };

  /**
   * Handles card activation.
   * @param {import('react').MouseEvent<HTMLAnchorElement>} event - Click on the image link.
   * @param {number} imageId - Board image identifier.
   * @param {boolean} isSpoilered - Whether the preview requires revealing.
   */
  const handleImageClick = (event, imageId, isSpoilered) => {
    if (isSpoilered && !unspoileredIds.has(imageId)) {
      event.preventDefault();
      /**
       * Updated exceptions.
       * @type {Set<number>} - Revealed IDs including the selected card.
       */
      const newSet = new Set(unspoileredIds);
      newSet.add(imageId);
      setUnspoileredIds(newSet);
      return;
    }

    if (openImagesInApp) {
      event.preventDefault();
      onOpenImage && onOpenImage(img);
    }
  };

  /**
   * Toggles the local favorite state without triggering the image link.
   * @param {import('react').MouseEvent} e - Click on the favorite control.
   */
  const handleToggleLocalFave = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!localFavesEnabled) return;

    /**
     * Updated favorite state.
     * @type {boolean} - Whether the image remains saved.
     */
    const newStatus = await toggleLocalFave(img);
    setIsLocal(newStatus);
    publish([{ booruUrl: img.booruUrl, imageId: img.id, local: newStatus }]);
  };

  const hostname = new URL(img.booruUrl).hostname;

  /**
   * Card destination.
   * @type {string} - Image link selected by navigation preferences.
   */
  const targetUrl = `${img.booruUrl}/images/${img.id}`;
  /**
   * Media format.
   * @type {boolean} - Whether the card represents a video.
   */
  const isVideo = img.mimeType && img.mimeType.startsWith('video/') ? true : false;
  const thumbnail =
    img.representations.thumb ||
    img.representations.thumb_small ||
    img.representations.thumb_tiny ||
    (isVideo ? undefined : img.representations.small || img.sourceUrl);
  const png = useSyncExternalStore(subscribeImageMemory, staticVideo);
  const thumbnailUrl = isVideo
    ? thumbnail?.replace(/\.(?:webm|mp4|gif|png)(?=[?#]|$)/i, png ? '.png' : '.gif')
    : thumbnail;
  /**
   * Vote balance.
   * @type {number} - Score displayed on the card.
   */
  const score = img.upvotes - img.downvotes;
  /**
   * Board favorite.
   * @type {boolean} - Whether the account favorited the image.
   */
  const isFav = interaction === 'faved';
  /**
   * Positive vote.
   * @type {boolean} - Whether the account upvoted or favorited the image.
   */
  const isUp = isFav || interaction === 'upVote';
  /**
   * Negative vote.
   * @type {boolean} - Whether the account downvoted the image.
   */
  const isDown = !isFav && interaction === 'downVote';
  /**
   * Processing state.
   * @type {boolean} - Whether board processing is incomplete.
   */
  const isProcessing = !img.processed || !img.thumbnailsGenerated ? true : false;
  /**
   * Preview protection.
   * @type {boolean} - Whether to blur the thumbnail.
   */
  const isBlurry = img.spoilered && !unspoileredIds.has(img.id) ? true : false;
  const [hoverCard, setHoverCard] = useState(
    /** Hover details. @type {HTMLDivElement | null} - Preview element for the active card. */ (
      null
    ),
  );
  const [panelStyle, setPanelStyle] = useState(
    /**
     * Overlay layout.
     * @type {import('react').CSSProperties | null} - Styles applied to the hover panel.
     */ (null),
  );

  useEffect(() => {
    if (!hoverCard) return;

    const dismiss = () => setHoverCard(null);
    /**
     * Handles preview shortcuts.
     * @param {KeyboardEvent} event - Key pressed while the preview is active.
     */
    const handleKey = (event) => {
      if (event.key === 'Escape') dismiss();
    };

    const timer = window.setTimeout(() => {
      const rect = hoverCard.getBoundingClientRect();
      const margin = 8;
      const width = Math.min(300, window.innerWidth - margin * 2);
      const above = rect.top > window.innerHeight - rect.bottom;
      const space = above ? rect.top : window.innerHeight - rect.bottom;
      const right = window.innerWidth - rect.right;
      const side = Math.max(right, rect.left) >= width + margin;
      const height = window.innerHeight - margin * 2;
      const maxHeight = Math.min(180, height / 3, side ? height : Math.max(100, space - margin));
      setPanelStyle({
        width,
        maxHeight,
        left: side
          ? right >= rect.left
            ? rect.right
            : rect.left - width
          : Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin)),
        ...(side
          ? { top: Math.max(margin, Math.min(rect.top, window.innerHeight - margin - maxHeight)) }
          : above
            ? { bottom: Math.min(window.innerHeight - rect.top, height - 100) }
            : { top: Math.min(rect.bottom, height - 100) }),
      });
    }, getHoverDelay());

    window.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', dismiss);
    window.addEventListener('resize', dismiss);
    return () => {
      window.clearTimeout(timer);
      setPanelStyle(null);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', dismiss);
      window.removeEventListener('resize', dismiss);
    };
  }, [hoverCard]);

  return (
    <>
      <div
        data-gallery-image={`${img.booruUrl}_${img.id}`}
        className="card h-100 shadow-sm border-0 interaction-card"
        style={{ backgroundColor: 'var(--app-surface)' }}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse' && !contextMenu.visible && isHoverEnabled())
            setHoverCard(event.currentTarget);
        }}
        onPointerLeave={() => setHoverCard(null)}
        onContextMenu={handleContextMenu}
      >
        <a
          href={openImagesInApp ? `/${hostname}/images/${img.id}` : targetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-decoration-none d-block h-100"
          onPointerDown={() => setHoverCard(null)}
          onClick={(e) => handleImageClick(e, img.id, img.spoilered ? true : false)}
        >
          <div
            className={`${className ? className : ''}`}
            style={{
              position: 'relative',
              aspectRatio: '1 / 1',
              backgroundColor: '#000',
              overflow: 'hidden',
            }}
          >
            {isProcessing && (
              <div
                className="position-absolute top-0 start-0 w-100 h-100 d-flex flex-column justify-content-center align-items-center bg-dark bg-opacity-75"
                style={{ zIndex: 10 }}
              >
                <div className="spinner-border text-light mb-2" role="status"></div>
                <span
                  className="badge bg-warning text-dark text-wrap px-3 py-2 text-center"
                  style={{ fontSize: '0.75rem' }}
                >
                  {t('working')}
                </span>
              </div>
            )}

            {!isProcessing && isBlurry && (
              <div
                className="position-absolute top-0 start-0 w-100 h-100 d-flex flex-column justify-content-center align-items-center p-2"
                style={{ zIndex: 5, pointerEvents: 'none' }}
              >
                <div className="badge bg-danger fs-6 opacity-75 text-wrap p-2 text-center shadow mb-2">
                  {t('hidden')}
                  <br />
                  <small>{t('reveal')}</small>
                </div>
              </div>
            )}

            <div
              style={{
                filter: isBlurry && !isProcessing ? 'blur(20px)' : 'none',
                transition: 'filter 0.3s ease',
                width: '100%',
                height: '100%',
              }}
            >
              {thumbnailUrl && (
                <ManagedImage
                  booruUrl={img.booruUrl}
                  key={thumbnailUrl}
                  src={thumbnailUrl}
                  loading="lazy"
                  onError={(event) => {
                    if (isVideo) event.currentTarget.hidden = true;
                  }}
                  className="w-100 h-100"
                  alt={img.tags?.join(', ') || ''}
                  style={{ objectFit: isVideo ? 'contain' : 'cover' }}
                />
              )}
            </div>

            {isVideo && (
              <span className="badge position-absolute bottom-0 end-0 m-2 bg-black bg-opacity-75 text-white pe-none">
                <i className="fa-solid fa-play me-1" aria-hidden="true"></i>
                {t('video')}
              </span>
            )}

            <div
              className="position-absolute top-0 w-100 text-white d-flex justify-content-between align-items-end"
              style={{ zIndex: 6 }}
            >
              <table className="interaction-container w-100 shadow-sm text-center">
                <tbody>
                  <tr>
                    <td
                      className={`badge-interaction text-end ${isFav ? 'active-fave' : isLocal ? 'active-local-fav' : 'badge-inactive'}`}
                      onClick={localFavesEnabled ? handleToggleLocalFave : undefined}
                      style={{ cursor: localFavesEnabled ? 'pointer' : 'inherit' }}
                      title={localFavesEnabled ? t('toggleFavorite') : undefined}
                    >
                      {isFav && isLocal ? '★ [B]' : isLocal ? '★ [L]' : '★'} {img.faves}
                    </td>
                    <td
                      className={`badge-interaction text-end ${isUp ? 'active-up' : 'badge-inactive'}`}
                    >
                      ▲
                    </td>
                    <td
                      className={`badge-interaction ${isUp ? 'active-up' : isDown ? 'active-down' : 'badge-inactive'}`}
                    >
                      {score}
                    </td>
                    <td
                      className={`badge-interaction text-start ${isDown ? 'active-down' : 'badge-inactive'}`}
                    >
                      ▼
                    </td>
                    <td className="badge-interaction text-start badge-inactive">
                      💬 {img.commentCount || 0}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="card-body py-2 px-3" style={{ zIndex: 6, position: 'relative' }}>
            <small
              className="text-muted d-block text-truncate fw-semibold"
              style={{ fontSize: '0.75rem' }}
            >
              {img.tags?.join(', ') || ''}
            </small>
          </div>
        </a>
        {hoverCard &&
          panelStyle &&
          createPortal(
            <aside
              className="gallery-details position-fixed rounded-3 shadow border small"
              style={panelStyle}
              onContextMenu={(event) => event.stopPropagation()}
            >
              <small className="text-muted d-block mb-1">{hostname}</small>
              <div className="fw-semibold mb-2">
                {t('uploadedBy')} {img.uploader?.trim() || t('anonymous')}
              </div>
              <strong className="d-block border-top pt-2">
                {t('tagCount')}
                {img.tags.length})
              </strong>
              <div className="gallery-details-tags d-flex flex-wrap">
                {img.tags.map((tag) => (
                  <span className="gallery-details-tag rounded px-2" key={tag}>
                    {tag}
                  </span>
                ))}
                {!img.tags.length && t('noTags')}
              </div>
            </aside>,
            document.body,
          )}
      </div>

      {contextMenu.visible && (
        <ContextMenu
          hostname={hostname}
          x={contextMenu.x}
          y={contextMenu.y}
          img={img}
          onClose={closeContextMenu}
          onOpenImage={onOpenImage}
        />
      )}
    </>
  );
};

/**
 * Renders the gallery grid.
 * @param {{ imagesList: ImageResult[], gridClass?: string, onOpenImage?: (img: ImageResult) => void }} props - Results, layout and card callbacks.
 */
export const ImageGallery = ({
  imagesList,
  gridClass = 'row-cols-1 row-cols-sm-2 row-cols-md-4 row-cols-lg-4 row-cols-xl-4 row-cols-xxl-6 g-2',
  onOpenImage,
}) => {
  /**
   * Empty state check.
   * @type {boolean} - Whether any cards can be displayed.
   */
  const hasImages = imagesList.length > 0;

  if (!hasImages) {
    return (
      <div className="text-center mt-4 w-100">
        <h5 className="text-muted">{t('noImages')}</h5>
      </div>
    );
  }

  return (
    <div className="w-100">
      <div className={`row ${gridClass}`}>
        {imagesList.map((img) => (
          <div className="col" key={`${img.booruUrl}-${img.id}`}>
            <Image img={img} onOpenImage={onOpenImage} />
          </div>
        ))}
      </div>
    </div>
  );
};
