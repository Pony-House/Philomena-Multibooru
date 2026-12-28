import { useId } from 'react';
import { t } from '../../i18n.js';
/**
 * Renders result controls.
 * @param {{ sf: string, sd: string, onSortChange: (sf: string, sd: string) => void, isInfiniteScroll: boolean, onInfiniteScrollChange: (val: boolean) => void }} props - Sort settings and change callbacks.
 */
export const SearchControls = ({
  sf,
  sd,
  onSortChange,
  isInfiniteScroll,
  onInfiniteScrollChange,
}) => {
  const toggleId = useId();
  return (
    <div
      className={`d-flex flex-wrap gap-2 align-items-center px-2 py-2${isInfiniteScroll ? ' mb-5' : ''} rounded shadow-sm border`}
      style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
    >
      <span className="fw-bold small ms-2" style={{ color: 'var(--app-text-muted)' }}>
        {t('sortBy')}
      </span>
      <select
        className="form-select form-select-sm w-auto fw-semibold"
        aria-label={t('sortBy')}
        value={sf}
        onChange={(e) => onSortChange(e.target.value, sd)}
        style={{
          backgroundColor: 'var(--app-input-bg)',
          color: 'var(--app-input-text)',
          borderColor: 'var(--app-border)',
        }}
      >
        <option value="created_at">{t('created')}</option>
        <option value="updated_at">{t('updated')}</option>
        <option value="first_seen_at">{t('firstSeen')}</option>
        <option value="wilson_score">{t('wilson')}</option>
        <option value="score">{t('score')}</option>
        <option value="upvotes">{t('upvotes')}</option>
        <option value="downvotes">{t('downvotes')}</option>
        <option value="faves">{t('faves')}</option>
        <option value="comments">{t('comments')}</option>
        <option value="size">{t('fileSize')}</option>
        <option value="width">{t('width')}</option>
        <option value="height">{t('height')}</option>
      </select>

      <span className="fw-bold small ms-2" style={{ color: 'var(--app-text-muted)' }}>
        {t('order')}
      </span>
      <select
        className="form-select form-select-sm w-auto fw-semibold"
        aria-label={t('order')}
        value={sd}
        onChange={(e) => onSortChange(sf, e.target.value)}
        style={{
          backgroundColor: 'var(--app-input-bg)',
          color: 'var(--app-input-text)',
          borderColor: 'var(--app-border)',
        }}
      >
        <option value="desc">{t('descending')}</option>
        <option value="asc">{t('ascending')}</option>
      </select>

      {/* Infinite Scroll Switch */}
      <div className="ms-auto d-flex align-items-center me-2 mt-2 mt-sm-0">
        <div className="form-check form-switch m-0 d-flex align-items-center">
          <input
            className="form-check-input mt-0 me-2"
            type="checkbox"
            id={toggleId}
            checked={isInfiniteScroll}
            onChange={(e) => onInfiniteScrollChange(e.target.checked)}
            style={{ cursor: 'pointer' }}
          />
          <label
            className="form-check-label small fw-bold"
            htmlFor={toggleId}
            style={{ color: 'var(--app-text-muted)', cursor: 'pointer' }}
          >
            {t('infinite')}
          </label>
        </div>
      </div>
    </div>
  );
};
