import { useState } from 'react';
import { t } from '../../i18n.js';
import { openTab } from '../../PwaTabs.jsx';
/**
 * Helper component to render a grouped submenu for URLs.
 * @param {{ copyOnly:boolean, id: string, icon: string, label: string, url: string, board:string, tabUrl?: string, openLeft: boolean, onActionRecord: (id: string, actionType: string) => void, onClose: () => void }} props - Group identity, presentation and actions.
 */
export const ContextMenuGroup = ({
  copyOnly,
  id,
  icon,
  label,
  url,
  board,
  tabUrl,
  openLeft,
  onActionRecord,
  onClose,
}) => {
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
    if (type === 'tab') openTab(url, board, tabUrl);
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
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsOpen(true);
        }}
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
            ...(window.innerWidth < 410
              ? { left: 0, top: '100%' }
              : openLeft
                ? { right: '100%', left: 'auto' }
                : { left: '100%', right: 'auto' }),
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
          {!copyOnly && (
            <>
              {' '}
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
            </>
          )}{' '}
        </div>
      )}
    </div>
  );
};
