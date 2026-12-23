import { t } from '../../i18n.js';
import { ManagedImage } from '../utils/ManagedImage.jsx';
import './404.css';

/**
 * A component that displays a 404 error page.
 */
export const Error404 = () => {
  return (
    <div className="error-container text-center fade-in">
      <ManagedImage src="/img/error404.png" alt={t('errorAlt')} className="pony-image mb-4" />

      <h3 className="fw-bold mb-3 error-title">{t('notFound')}</h3>

      <p className="error-description mb-4 mx-auto">{t('missingRoute')}</p>

      <a className="btn btn-home fw-bold shadow-sm" href="/">
        {t('home')}
      </a>
    </div>
  );
};
