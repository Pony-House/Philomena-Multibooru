import { t } from '../../i18n.js';
import { useEffect, useState } from 'react';

/**
 * Displays page navigation.
 * @param {{ currentPage: number, totalPages: number, onPageChange: (page: number) => void, className?: string }} props - Page bounds, navigation callback and optional styling.
 */
export const PaginationBar = ({ currentPage, totalPages, onPageChange, className }) => {
  /**
   * Page draft.
   * @type {UseStateTemplate<string>} - Destination entered in the jump control.
   */
  const [jumpValue, setJumpValue] = useState(currentPage.toString());

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setJumpValue(currentPage.toString());
  }, [currentPage]);

  /**
   * Builds a compact page range.
   * @param {number} total - Number of available pages.
   * @param {number} current - Active one-based page.
   * @returns {(number|string)[]} - Page numbers with gaps marked by ellipses.
   */
  const getPageNumbers = (total, current) => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    if (current <= 4) return [1, 2, 3, 4, 5, '...', total];
    if (current >= total - 3) return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
    return [1, '...', current - 1, current, current + 1, '...', total];
  };

  const handleJump = () => {
    /**
     * Jump destination.
     * @type {number} - Page number parsed from the input.
     */
    const val = Number(jumpValue);
    if (Number.isSafeInteger(val) && /^\d+$/.test(jumpValue) && val >= 1 && val <= totalPages) {
      setJumpValue(String(val));
      onPageChange(val);
    } else {
      setJumpValue(currentPage.toString());
    }
  };

  /**
   * Navigation entries.
   * @type {(number|string)[]} - Page buttons and gap markers.
   */
  const pages = getPageNumbers(totalPages, currentPage);

  return (
    <nav
      aria-label={t('page')}
      className={`d-flex flex-column flex-lg-row flex-wrap justify-content-center align-items-center${className ? ` ${className}` : ''}`}
    >
      <ul className="pagination flex-wrap justify-content-center mb-0 me-md-3">
        <li className={`page-item ${currentPage <= 1 ? 'disabled' : ''}`}>
          <button
            className="page-link"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            aria-label={t('previous')}
          >
            <span aria-hidden="true">&laquo;</span>
          </button>
        </li>

        {pages.map((num, idx) => (
          <li
            key={idx}
            className={`page-item ${num === currentPage ? 'active' : ''} ${num === '...' ? 'disabled' : ''}`}
          >
            <button
              className="page-link"
              onClick={() => typeof num === 'number' && onPageChange(num)}
              aria-current={num === currentPage ? 'page' : undefined}
              disabled={num === '...'}
            >
              {num}
            </button>
          </li>
        ))}

        <li className={`page-item ${currentPage >= totalPages ? 'disabled' : ''}`}>
          <button
            className="page-link"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label={t('next')}
          >
            <span aria-hidden="true">&raquo;</span>
          </button>
        </li>
      </ul>

      <div
        className="d-flex align-items-center mt-3 mt-md-0 p-1 rounded border"
        style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
      >
        <span className="text-muted mx-2 small fw-semibold">{t('page')}</span>
        <input
          type="number"
          aria-label={t('page')}
          step={1}
          className="form-control form-control-sm text-center page-jump-input"
          style={{ width: '70px', padding: '0.25rem' }}
          min={1}
          max={totalPages}
          value={jumpValue}
          onChange={(e) => setJumpValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleJump()}
        />
        <span className="text-muted mx-2 small fw-semibold">/ {totalPages}</span>
        <button className="btn btn-sm btn-secondary me-1" onClick={handleJump}>
          {t('go')}
        </button>
      </div>
    </nav>
  );
};
