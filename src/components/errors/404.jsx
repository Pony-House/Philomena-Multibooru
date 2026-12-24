import { t } from '../../i18n.js';
import { ManagedImage } from '../utils/ManagedImage.jsx';
import './404.css';

/** Share the missing-page layout with forbidden routes and board request failures.
 * @param {{title:string, children:import('react').ReactNode, action:string, onAction?:()=>void}} props - Heading, explanation, action label and optional handler. Without a handler the action links home.
 */
export function ErrorPage({ title, children, action, onAction }) {
  return (
    <div className="error-container text-center fade-in" role="alert">
      <ManagedImage src="/img/error404.png" alt={t('errorAlt')} className="pony-image mb-4" />

      <h3 className="fw-bold mb-3 error-title">{title}</h3>

      <div className="error-description mb-4 mx-auto text-break w-100">{children}</div>

      {onAction ? (
        <button type="button" className="btn btn-home fw-bold shadow-sm" onClick={onAction}>
          {action}
        </button>
      ) : (
        <a className="btn btn-home fw-bold shadow-sm" href="/">
          {action}
        </a>
      )}
    </div>
  );
}

/** Display a missing route with a link to Home. */
export const Error404 = () => (
  <ErrorPage title={t('notFound')} action={t('home')}>
    {t('missingRoute')}
  </ErrorPage>
);
