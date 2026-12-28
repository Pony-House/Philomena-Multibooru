import { shell } from './tabEvents.js';
import { subscribeMemoryBytes } from './services/imageMemory.js';
import { alert } from './dialogs.js';
import { initializeLanguage, recoveryLabels } from './i18n.js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BootstrapDialogs } from 'tiny-essentials/webTemplates/bootstrap/5.3/html/BootstrapDialogs';
import { Modal } from 'bootstrap/dist/js/bootstrap.bundle.min.js';

import '@vidstack/react/player/styles/default/theme.css';
import '@vidstack/react/player/styles/default/layouts/video.css';

import '@fortawesome/fontawesome-free/css/all.min.css';
import 'bootstrap/dist/css/bootstrap.min.css'; // Bootstrap import
import './index.scss';

import ServiceWorkerSync from './components/utils/ReactRouter.jsx';
import App from './App.jsx';
import PwaTabs from './PwaTabs.jsx';
import { PanelPopup } from './PwaPanels.jsx';

BootstrapDialogs.Modal = Modal;
window.alert = (msg) => alert(msg);

const headerConfig = BootstrapDialogs.headerConfig;
BootstrapDialogs.headerConfig = {
  className: headerConfig.className,
  styles: { ...headerConfig.styles, 'background-color': 'var(--app-navbar-bg, #000) !important' },
};

const titleConfig = BootstrapDialogs.titleConfig;
BootstrapDialogs.titleConfig = {
  className: titleConfig.className,
  styles: { ...titleConfig.styles, color: '#fff' },
};

/**
 * The main application root element.
 */
const root = document.getElementById('root');
if (!root) throw new Error('Root container not found!');

initializeLanguage().then(
  () =>
    createRoot(root).render(
      <StrictMode>
        {location.pathname === '/popup.html' ? (
          <PanelPopup />
        ) : (
          <>
            {' '}
            <ServiceWorkerSync />
            <PwaTabs>
              <App />
            </PwaTabs>
          </>
        )}
      </StrictMode>,
    ),
  () => {
    const labels = recoveryLabels();
    createRoot(root).render(
      <main className="container py-5">
        <p>{labels.error}</p>
        <button className="btn btn-primary" onClick={() => location.reload()}>
          {labels.retry}
        </button>
      </main>,
    );
  },
);

const frame = window.frameElement;
if (shell && frame) {
  shell.on('win:reload', () => location.reload());
  // The message port may still be waiting for iframe load while images are already cached.
  /** Publish the live cache size directly on this same-origin frame.
   * @param {number} bytes - Cached file bytes, or zero when leaving the page.
   */
  const report = (bytes) =>
    frame.dispatchEvent(new CustomEvent('philomena-memory', { detail: bytes }));
  let unsubscribe = subscribeMemoryBytes(report);
  window.addEventListener('pagehide', () => {
    unsubscribe();
    report(0);
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) unsubscribe = subscribeMemoryBytes(report);
  });
}
