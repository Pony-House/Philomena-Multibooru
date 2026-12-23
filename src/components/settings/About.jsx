import { t } from '../../i18n.js';
/**
 * The About settings component.
 */
export const About = () => (
  <div className="fade-in pt-3">
    <div className="card no-anim mb-4">
      <div className="card-header fw-bold">{t('about')}</div>
      <div className="card-body">
        <p>
          {t('welcome')} <strong>Philomena Multi-Booru</strong>
          {t('aboutIntro')}
        </p>
        <p>{t('aboutPurpose')}</p>

        <h6 className="fw-bold mt-4 border-top pt-3" style={{ borderColor: 'var(--app-border)' }}>
          {t('support')}
        </h6>
        <p className="mb-2">{t('supportHelp')}</p>
        <a
          href="https://github.com/Pony-House/Philomena-Multibooru"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline-primary btn-sm fw-bold"
        >
          <i className="fa-brands fa-github"></i> {t('github')}
        </a>
      </div>
    </div>

    <div className="card no-anim">
      <div className="card-header fw-bold">{t('faq')}</div>
      <div className="card-body">
        <div className="mb-4">
          <h6 className="fw-bold text-primary">{t('officialQuestion')}</h6>
          <p className="text-muted small mb-0">{t('officialAnswer')}</p>
        </div>

        <div className="mb-4">
          <h6 className="fw-bold text-primary">{t('uploadQuestion')}</h6>
          <p className="text-muted small mb-0">{t('uploadAnswer')}</p>
        </div>

        <div className="mb-0">
          <h6 className="fw-bold text-primary">{t('featuresQuestion')}</h6>
          <p className="text-muted small mb-0">{t('featuresAnswer')}</p>
        </div>
      </div>
    </div>
  </div>
);
