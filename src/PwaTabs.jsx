import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { swManager } from './sw/browser/sw.mjs';
import { useLanguage } from './i18n.js';

/**
 * Subscribe to display changes even when the app launches in a browser tab.
 * @param {() => void} update - Ask React to read the current display mode.
 * @returns {() => void} Removes the manager listener.
 */
function subscribe(update) {
  swManager.on('sw:DisplayModeChanged', update);
  return () => {
    swManager.off('sw:DisplayModeChanged', update);
  };
}

const requests = new EventTarget();
const standalone = () => swManager.displayMode === 'standalone';
const currentPath = () => {
  const query = new URLSearchParams(location.search);
  return location.pathname + (query.size ? '?' + query : '');
};

/**
 * Offer internal viewer links to the installed app before opening a browser tab.
 * @param {string} url - Destination selected in an image or profile menu.
 */
export function openTab(url) {
  const target = new URL(url, location.href);
  if (
    standalone() &&
    target.origin === location.origin &&
    /^\/[^/]+\/(images|profiles)\/[^/]+$/.test(target.pathname)
  ) {
    const request = new CustomEvent('app:new-tab', {
      cancelable: true,
      detail: target.pathname + target.search,
    });
    if (!requests.dispatchEvent(request)) return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Mount the tab session only in a standalone window.
 * @typedef {Object} TabProps - Shared navigation and page metadata.
 * @property {(path:string)=>void} navigate - Open a path through TinyRouter.
 * @property {{path:string,title:string}} page - Last resolved path and localized document title.
 */

/**
 * Show tabs in standalone mode.
 * @param {TabProps} props - Navigation and title from App.
 */
export default function PwaTabs(props) {
  return useSyncExternalStore(subscribe, standalone) ? <TabStrip {...props} /> : null;
}

/**
 * Keep inactive destinations in memory while the router owns the active URL.
 * @param {TabProps} props - Opens a local path with its query string.
 */
function TabStrip({ navigate, page }) {
  const { t } = useLanguage();
  const nextId = useRef(1);
  const [tabs, setTabs] = useState(() => [{ id: 0, path: currentPath(), title: document.title }]);
  const [active, setActive] = useState(0);
  const selected = useRef(
    /** Selected tab button. @type {HTMLButtonElement|null} Mounted control. */ (null),
  );

  useEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  const activePath = currentPath();
  const activeTitle =
    page.path === activePath
      ? page.title
      : tabs.find((tab) => tab.id === active)?.title || t('loadingPage');
  const snapshot = () =>
    tabs.map((tab) => (tab.id === active ? { ...tab, path: activePath, title: activeTitle } : tab));

  /**
   * Save the outgoing route before creating another destination.
   * @param {string} path - Local route, defaulting to Home.
   */
  function add(path = '/') {
    const id = nextId.current++;
    setTabs([...snapshot(), { id, path, title: '' }]);
    setActive(id);
    navigate(path);
  }

  useEffect(() => {
    /**
     * Claim an internal menu request while this strip is mounted.
     * @param {Event} event - Cancelable request carrying a local path.
     */
    function receive(event) {
      if (event instanceof CustomEvent) {
        event.preventDefault();
        add(event.detail);
      }
    }
    requests.addEventListener('app:new-tab', receive);
    return () => requests.removeEventListener('app:new-tab', receive);
  });

  return (
    <div className="pwa-tabs sticky-top d-flex align-items-center px-2 gap-1">
      <div className="pwa-tab-list d-flex gap-1 overflow-x-auto">
        {tabs.map(({ id, path, title }, index) => {
          const current = id === active;
          const label = current ? activeTitle : title;
          return (
            <div key={id} className="pwa-tab d-flex align-items-center" data-active={current}>
              <button
                ref={current ? selected : null}
                className="text-truncate"
                aria-current={current ? 'page' : undefined}
                title={label}
                onClick={() => {
                  if (current) return;
                  setTabs(snapshot());
                  setActive(id);
                  navigate(path);
                }}
              >
                {label}
              </button>
              {tabs.length > 1 && (
                <button
                  aria-label={t('close') + ' ' + label}
                  onClick={() => {
                    setTabs(tabs.filter((tab) => tab.id !== id));
                    if (current) {
                      const neighbor = tabs[index + 1] ?? tabs[index - 1];
                      setActive(neighbor.id);
                      navigate(neighbor.path);
                    }
                  }}
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <button title={t('newTab')} aria-label={t('newTab')} onClick={() => add()}>
        <i className="fa-solid fa-plus" />
      </button>
      <hr />
    </div>
  );
}
