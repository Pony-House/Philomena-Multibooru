import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../../i18n.js';
import { shell } from '../../tabEvents.js';
import { boardPath, address } from '../../boardLinks.js';
import { useAppOnlyMenu } from '../../pwaPreferences.js';

/** Shared commands for ordinary links and gallery or profile submenus.
 * @param {{copyOnly:boolean,run:(command:'tab'|'window'|'copy')=>void}} props - Navigation restriction and action handler.
 */
export function LinkActions({ copyOnly, run }) {
  const actions =
    /** Localized commands. @type {const} - Action, translation key and Font Awesome icon. */ ([
      ['copy', 'copyUrl', 'fa-copy'],
      ['tab', 'newTab', 'fa-arrow-up-right-from-square'],
      ['window', 'newWindow', 'fa-window-restore'],
    ]);
  return actions.map(([command, label, icon]) =>
    copyOnly && command !== 'copy' ? null : (
      <button
        type="button"
        key={command}
        className="dropdown-item fw-semibold rounded py-1"
        style={{ fontSize: '0.85rem' }}
        onClick={() => run(command)}
      >
        <i className={'fa-solid fa-fw me-2 ' + icon} aria-hidden="true" /> {t(label)}
      </button>
    ),
  );
}

/** Handle unclaimed anchor menus after React's specialized handlers have run.
 * @param {{boards:string[]}} props - Active board origins used for internal PWA destinations.
 */
export function LinkContextMenu({ boards }) {
  const restricted = useAppOnlyMenu();
  const [target, setTarget] = useState(
    /** Pointer and destination. @type {{url:URL,x:number,y:number,host:Element}|null} - Current link and portal host. */ (
      null
    ),
  );
  const menu = useRef(
    /** Floating dropdown. @type {HTMLDivElement|null} - Mounted menu when open. */ (null),
  );
  useEffect(() => {
    function close() {
      setTarget(null);
    }
    /** Use the resolved anchor URL even when a child icon or image was clicked.
     * @param {MouseEvent} event - Bubbling context request.
     */
    function show(event) {
      if (event.defaultPrevented || !(event.target instanceof Element)) return;
      const anchor = event.target.closest('a[href],area[href]');
      if (
        !(anchor instanceof HTMLAnchorElement || anchor instanceof HTMLAreaElement) ||
        anchor.isContentEditable ||
        !URL.canParse(anchor.href)
      )
        return;
      event.preventDefault();
      setTarget({
        url: new URL(anchor.href),
        x: event.clientX,
        y: event.clientY,
        host: anchor.closest('.modal') ?? document.body,
      });
    }
    /** Leave menu commands clickable while dismissing on outside presses.
     * @param {PointerEvent} event - Mouse, pen or touch press.
     */
    function outside(event) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) close();
    }
    /** Dismiss the menu before an underlying modal or image viewer handles Escape.
     * @param {KeyboardEvent} event - Active document key press.
     */
    function key(event) {
      if (menu.current && event.key === 'Escape') {
        event.stopPropagation();
        event.preventDefault();
        close();
      }
    }
    document.addEventListener('contextmenu', show);
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('resize', close);
    window.addEventListener('blur', close);
    return () => {
      document.removeEventListener('contextmenu', show);
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('blur', close);
    };
  }, []);
  const url = target?.url;
  const copyOnly =
    !url ||
    !['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol) ||
    (restricted && url.origin !== location.origin);
  useLayoutEffect(() => {
    const node = menu.current;
    if (!target || !node) return;
    node.style.left = Math.max(0, Math.min(target.x, innerWidth - node.offsetWidth)) + 'px';
    node.style.top = Math.max(0, Math.min(target.y, innerHeight - node.offsetHeight)) + 'px';
    node.querySelector('button')?.focus({ preventScroll: true });
  }, [target, copyOnly]);
  if (!target || !url) return null;
  return createPortal(
    <div
      ref={menu}
      className="dropdown-menu context-menu show shadow p-1 position-fixed overflow-auto"
      style={{
        backgroundColor: 'var(--app-surface)',
        zIndex: 1080,
        maxHeight: '100dvh',
        maxWidth: '100vw',
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <LinkActions
        copyOnly={copyOnly}
        run={(command) => {
          setTarget(null);
          if (command === 'copy') return void navigator.clipboard.writeText(url.href);
          if (command === 'window')
            return void window.open(url.href, '_blank', 'width=900,height=600,noopener,noreferrer');
          const path = shell && !url.hash && boardPath(url.href, boards, true);
          if (shell && path) shell.winEmit('add', { path, address: address(path, boards) });
          else window.open(url.href, '_blank', 'noopener,noreferrer');
        }}
      />
    </div>,
    target.host,
  );
}
