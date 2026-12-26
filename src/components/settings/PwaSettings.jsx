import { useLanguage } from '../../i18n.js';
import { setPwaPreference, usePwaPreferences } from '../../pwaPreferences.js';

/** Edit the installed window's tab layout from any app document. */
export function PwaSettings() {
  const { t } = useLanguage();
  const options = usePwaPreferences();
  return (
    <section className="py-4">
      <h3 className="h5 mb-3">
        <i className="fa-solid fa-window-restore me-2" aria-hidden="true" />
        {t('pwaMode')}
      </h3>
      {
        /** Layout switches. @type {const} - Keys shared with the tab strip. */ ([
          'rememberTabs',
          'backgroundTabs',
          'groupTabs',
          'verticalTabs',
        ]).map((key) => (
          <div key={key} className="form-check form-switch py-2">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id={key}
              checked={options[key]}
              onChange={(e) => setPwaPreference(key, e.target.checked)}
            />
            <label className="form-check-label" htmlFor={key}>
              {t(key)}
            </label>
          </div>
        ))
      }
    </section>
  );
}
