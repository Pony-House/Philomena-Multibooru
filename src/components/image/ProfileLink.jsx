import { t } from '../../i18n.js';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { logger } from '../../Console.mjs';

/**
 * Link activation.
 * @typedef {import('react').MouseEvent} MouseEvent - React mouse event from a clickable element.
 */
/**
 * Link handler.
 * @typedef {import('react').MouseEventHandler} MouseEventHandler - React callback for mouse interactions.
 */

/**
 * Renders a menu section.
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
    if (type === 'tab') open(url, '_blank', 'noopener,noreferrer');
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
 * Profile navigation.
 * @typedef {(booruUrl: string, username: string, id: number) => void} OpenProfile - Callback receiving the board and user identity.
 */

/**
 * Builds the profile menu.
 * @param {{ x: number, y: number, booruUrl: string, username: string, userId?: number | null, onClose: () => void, openProfile: OpenProfile }} props - Pointer coordinates, user identity and actions.
 */
const ProfileContextMenu = ({ x, y, booruUrl, username, userId, onClose, openProfile }) => {
  /**
   * Board identity.
   * @type {string} - Hostname used in the profile route.
   */
  const booruHostname = new URL(booruUrl).hostname;
  /**
   * Internal profile.
   * @type {string} - User route in this app.
   */
  const appProfileUrl = `${location.origin}/${booruHostname}/profiles/${userId}`;
  /**
   * External profile.
   * @type {string} - User page on the original board.
   */
  const booruProfileUrl = `${booruUrl}/profiles/${encodeURIComponent(username.replace(/ /g, '+'))}`;

  /**
   * Menu structure.
   * @type {Array<{ id: string, icon: string, label: string, url: string }>} - Related actions grouped by destination.
   */
  const groups = [
    { id: 'appProfile', icon: 'fa-solid fa-id-badge', label: t('appProfile'), url: appProfileUrl },
    {
      id: 'booruProfile',
      icon: 'fa-solid fa-user-circle',
      label: t('boardProfile'),
      url: booruProfileUrl,
    },
  ];

  /**
   * Profile preference.
   * @type {boolean} - Whether to display users inside the app.
   */
  const openProfilesInApp = localStorage.getItem('app_inAppProfileViewer') === 'true';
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
   * Preference key.
   * @type {string} - Storage entry for the last menu command.
   */
  const ACTION_KEY = 'app_lastProfileMenuAction';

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
      // Safely ignore parsing issues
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

  /**
   * Menu height estimate.
   * @type {number} - Number of entries used for positioning.
   */
  const totalItemsCount = (!openProfilesInApp ? 1 : 0) + groups.length + (lastAction ? 1 : 0);
  /**
   * Vertical offset.
   * @type {number} - Menu position adjusted to the viewport.
   */
  const safeY = Math.min(y, window.innerHeight - totalItemsCount * 40);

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
                if (type === 'tab') open(url, '_blank', 'noopener,noreferrer');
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

        {!openProfilesInApp && (
          <>
            <button
              className="dropdown-item d-flex justify-content-start align-items-center fw-semibold rounded"
              style={{
                fontSize: '0.85rem',
                padding: '0.4rem 1rem',
                color: 'var(--app-text)',
              }}
              onClick={(e) => {
                e.preventDefault();
                openProfile(booruUrl, String(userId), userId ?? 0);
                onClose();
              }}
            >
              <i
                className="fa-solid fa-id-badge me-2 text-primary"
                style={{ width: '16px', textAlign: 'center' }}
              ></i>
              {t('openProfile')}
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
 * Links to a board user.
 * @param {{ booruUrl: string, username: string, userId?: number | null, className?: string, children: import('react').ReactNode, openProfile: OpenProfile, onClick: MouseEventHandler }} props - Account identity and profile navigation options.
 */
export const ProfileLink = ({
  booruUrl,
  username,
  userId,
  className,
  children,
  onClick,
  openProfile,
}) => {
  const [contextMenu, setContextMenu] = useState(
    /**
     * Profile commands.
     * @type {{ visible: boolean, x: number, y: number }} - Menu state for the selected user.
     */ ({ visible: false, x: 0, y: 0 }),
  );

  /**
   * Profile preference.
   * @type {boolean} - Whether to display users inside the app.
   */
  const openProfilesInApp = localStorage.getItem('app_inAppProfileViewer') === 'true';
  /**
   * Board identity.
   * @type {string} - Hostname used in the profile route.
   */
  const booruHostname = new URL(booruUrl).hostname;

  /**
   * Internal profile.
   * @type {string} - User route in this app.
   */
  const appProfileUrl = `/${booruHostname}/profiles/${userId}`;
  /**
   * External profile.
   * @type {string} - User page on the original board.
   */
  const booruProfileUrl = `${booruUrl}/profiles/${encodeURIComponent(username.replace(/ /g, '+'))}`;

  /**
   * Profile destination.
   * @type {string} - URL chosen by the navigation preference.
   */
  const targetUrl = openProfilesInApp ? appProfileUrl : booruProfileUrl;

  useEffect(() => {
    if (!contextMenu.visible) return;

    const handleClickOutside = () => setContextMenu({ visible: false, x: 0, y: 0 });
    document.addEventListener('click', handleClickOutside);

    return () => document.removeEventListener('click', handleClickOutside);
  }, [contextMenu.visible]);

  /**
   * Opens profile commands.
   * @param {MouseEvent} e - Secondary click on the user link.
   */
  const handleContextMenu = (e) => {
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

  return (
    <>
      <a
        href={targetUrl}
        target={openProfilesInApp ? undefined : '_blank'}
        rel={openProfilesInApp ? '' : 'noopener noreferrer'}
        className={className || 'text-decoration-none fw-bold text-primary cursor-pointer'}
        onContextMenu={handleContextMenu}
        onClick={onClick}
      >
        {children}
      </a>

      {contextMenu.visible && (
        <ProfileContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          booruUrl={booruUrl}
          username={username}
          userId={userId}
          openProfile={openProfile}
          onClose={closeContextMenu}
        />
      )}
    </>
  );
};
