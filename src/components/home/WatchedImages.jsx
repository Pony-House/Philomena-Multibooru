import { t } from '../../i18n.js';
import { ImageGallery } from '../image/ImageGallery.jsx';

/**
 * Gallery result.
 * @typedef {import('../../services/api/Images.js').ImageResult} ImageResult - Image with board interaction data.
 */
/**
 * Link activation.
 * @typedef {import('react').MouseEvent} MouseEvent - React mouse event from a clickable element.
 */

/**
 * Displays watched images.
 * @param {Object} options - Watch feed and navigation callbacks.
 * @param {ImageResult[]} options.watchedImages - Results from watched tags.
 * @param {boolean} options.showSpecialContent - Whether the home feed is visible.
 * @param {(img: ImageResult) => void} options.handleOpenImage - Opens a selected card.
 * @param {(e: MouseEvent, query: string, sf: string, sd: string) => void} options.handleQuickLinkClick - Runs the watch feed shortcut.
 */
export const WatchedImages = ({
  showSpecialContent,
  watchedImages,
  handleOpenImage,
  handleQuickLinkClick,
}) =>
  showSpecialContent &&
  watchedImages.length > 0 && (
    <div className="row mt-5">
      <div className="col-12">
        <div
          className="d-flex justify-content-between align-items-center mb-4 border-bottom pb-2"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <h3 className="mb-0">{t('watchedImages')}</h3>
          <a
            href={`/search?q=my%3Awatched`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline-secondary btn-sm fw-bold"
            onClick={(e) => handleQuickLinkClick(e, 'my:watched', 'created_at', 'desc')}
          >
            {t('browseWatched')}
          </a>
        </div>

        <ImageGallery
          gridClass="row-cols-2 row-cols-md-4 gallery-grid g-2"
          imagesList={watchedImages}
          onOpenImage={handleOpenImage}
        />
      </div>
    </div>
  );
