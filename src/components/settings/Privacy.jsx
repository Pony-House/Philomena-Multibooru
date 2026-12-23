import { t } from '../../i18n.js';
/**
 * The Privacy settings component.
 */
export const Privacy = () => (
  <div className="fade-in pt-3">
    <div className="card no-anim">
      <div className="card-header fw-bold">{t('terms')}</div>
      <div className="card-body">
        <h5 className="fw-bold text-primary">{t('privacy')}</h5>
        <p>
          {t('dataOwnership')} <em>{t('yours')}</em>. <strong>{t('privacyClaim')}</strong>
        </p>
        <ul className="mb-4">
          <li className="mb-2">
            <strong>{t('localOnly')}</strong> {t('localDetails')}
          </li>
          <li className="mb-2">
            <strong>{t('offlineTitle')}</strong> · OPFS
          </li>
          <li className="mb-2">
            <strong>{t('keyResponsibility')}</strong> {t('keySafety')}
          </li>
        </ul>

        <h5
          className="fw-bold mt-4 text-primary border-top pt-3"
          style={{ borderColor: 'var(--app-border)' }}
        >
          {t('apiLimitations')}
        </h5>
        <p className="mb-0">
          {t('apiIntro')} <strong>{t('apiName')}</strong>
          {t('apiDetails')}
        </p>
      </div>
    </div>
  </div>
);
