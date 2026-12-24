import { useAppOnlyMenu } from './pwaPreferences.js';
import { useEffect, useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { t } from './i18n.js';
import { siteTitle } from './pageTitle.js';

/** Tab identity and board metadata for presentation only.
 * @typedef {{id:number,path:string,address:string,title:string,forbidden:boolean,dormant:boolean}} TabItem - A shell tab with its route, display address, title, blocked status and pending first activation.
 * @typedef {TabItem[]} TabGroup - One manual group or an independent tab.
 */

/** Identify the board shown in a mobile tab caption.
 * @param {TabItem} item - Local route and its resolved public address.
 * @returns {string} Public board origin or an empty string for the app.
 */
function tabOrigin(item) {
  if (item.forbidden) return '';
  const match = item.path.match(/^\/([^/]+)\/(images|profiles)\//);
  if (!match) return '';
  const url = new URL(item.address, location.origin);
  return /^https?:$/.test(url.protocol) &&
    url.origin !== location.origin &&
    url.hostname === match[1]
    ? url.origin
    : '';
}

/** Scroll a desktop strip horizontally with a vertical mouse wheel.
 * @param {HTMLDivElement} list - Scrollable tab list.
 * @returns {()=>void} Remove the wheel handler and cancel any active animation.
 */
function bindWheel(list) {
  let frame = 0;
  let target = 0;
  const step = () => {
    const range = Math.max(0, list.scrollWidth - list.clientWidth);
    target = Math.max(-range, Math.min(range, target));
    const before = list.scrollLeft;
    const distance = target - before;
    if (Math.abs(distance) < 1) {
      list.scrollLeft = target;
      frame = 0;
      return;
    }
    list.scrollLeft += Math.sign(distance) * Math.max(1, Math.abs(distance) * 0.28);
    frame = list.scrollLeft === before ? 0 : requestAnimationFrame(step);
  };
  /** Preserve horizontal trackpad input, browser zoom and normal vertical scrolling.
   * @param {WheelEvent} event - Wheel movement over the desktop list.
   */
  const wheel = (event) => {
    if (
      event.ctrlKey ||
      event.shiftKey ||
      !event.deltaY ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY)
    )
      return;
    const range = list.scrollWidth - list.clientWidth;
    if (range <= 0) return;
    event.preventDefault();
    const rtl = getComputedStyle(list).direction === 'rtl';
    const unit = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? list.clientWidth : 1;
    const next = (frame ? target : list.scrollLeft) + event.deltaY * unit * (rtl ? -1 : 1);
    target = Math.min(rtl ? 0 : range, Math.max(rtl ? -range : 0, next));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) list.scrollLeft = target;
    else if (!frame) frame = requestAnimationFrame(step);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  list.addEventListener('pointerdown', stop);
  list.addEventListener('wheel', wheel, { passive: false });
  return () => {
    list.removeEventListener('wheel', wheel);
    list.removeEventListener('pointerdown', stop);
    stop();
  };
}

/** Translate the pointer's position into a drop zone and show a preview without moving frames.
 * @param {HTMLDivElement} list - Tab controls in the current view.
 * @param {boolean} vertical - Whether the desktop strip runs from top to bottom.
 * @param {boolean} grouping - Whether the center can create a group.
 * @param {(id:number,target:number,zone:import('./tabLayout.js').DropZone,wholeGroup:boolean)=>void} move - Commit the requested placement.
 * @returns {()=>void} Remove listeners and stop auto-scrolling.
 */
function bindDrag(list, vertical, grouping, move) {
  const viewport = list.closest('.modal-body') || list;
  const stacked = vertical || viewport !== list;
  let source = /** Dragged control. @type {HTMLElement|null} - Tab under the initial press. */ (
    null
  );
  let target = /** Destination. @type {HTMLElement|null} - Highlighted drop target. */ (null);
  let pointer = -1;
  let x = 0,
    y = 0,
    startX = 0,
    startY = 0,
    frame = 0;
  let dragging = false;
  let suppressClick = false;
  let zone =
    /** Drop intent. @type {import('./tabLayout.js').DropZone} - Current edge or group action. */ (
      'before'
    );
  function reset() {
    cancelAnimationFrame(frame);
    if (source) delete source.dataset.dragging;
    if (target) delete target.dataset.drop;
    source = null;
    target = null;
    pointer = -1;
    dragging = false;
  }
  function preview() {
    if (target) delete target.dataset.drop;
    const wholeGroup = source?.matches('.pwa-group');
    target =
      document.elementFromPoint(x, y)?.closest(wholeGroup ? '.pwa-group' : '[data-tab-id]') ?? null;
    if (!target || target === source || !list.contains(target)) {
      target = null;
      return;
    }
    const rect = target.getBoundingClientRect();
    const fraction = vertical
      ? (y - rect.top) / rect.height
      : (getComputedStyle(list).direction === 'rtl' ? rect.right - x : x - rect.left) / rect.width;
    zone =
      !wholeGroup && grouping && fraction >= 0.28 && fraction <= 0.72
        ? 'join'
        : fraction < 0.5
          ? 'before'
          : 'after';
    target.dataset.drop = zone;
  }
  function scroll() {
    if (!dragging) return;
    const rect = viewport.getBoundingClientRect();
    const pos = stacked ? y : x;
    const start = stacked ? rect.top : rect.left;
    const end = stacked ? rect.bottom : rect.right;
    const delta = pos < start + 24 ? -9 : pos > end - 24 ? 9 : 0;
    if (delta && pos >= start && pos <= end) {
      viewport.scrollBy(stacked ? 0 : delta, stacked ? delta : 0);
      preview();
    }
    frame = requestAnimationFrame(scroll);
  }
  /** Start on the tab button or a touch handle, keeping close buttons and touch scrolling independent.
   * @param {PointerEvent} event - Primary pointer press.
   */
  function down(event) {
    suppressClick = false;
    if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
    const handle = event.target.closest('.drag-handle,.tab-select,.group-toggle');
    if (!handle || (event.pointerType === 'touch' && !handle.matches('.drag-handle,.group-toggle')))
      return;
    source = handle.closest(handle.matches('.group-toggle') ? '.pwa-group' : '[data-tab-id]');
    if (!source) return;
    startX = event.clientX;
    startY = event.clientY;
    pointer = event.pointerId;
    handle.setPointerCapture(pointer);
  }
  /** Begin the drag only after the pointer has moved beyond the click threshold.
   * @param {PointerEvent} event - Captured pointer movement.
   */
  function drag(event) {
    if (!source || pointer !== event.pointerId) return;
    x = event.clientX;
    y = event.clientY;
    if (!dragging) {
      if (Math.hypot(x - startX, y - startY) < 5) return;
      dragging = true;
      source.dataset.dragging = 'true';
      frame = requestAnimationFrame(scroll);
    }
    preview();
  }
  /** Finish one gesture and suppress the synthetic click that could select the source tab.
   * @param {PointerEvent} event - Captured pointer release.
   */
  function drop(event) {
    if (event.pointerId !== pointer) return;
    if (source && dragging) {
      suppressClick = true;
      x = event.clientX;
      y = event.clientY;
      preview();
      if (target)
        move(
          Number(source.dataset.groupId ?? source.dataset.tabId),
          Number(target.dataset.groupId ?? target.dataset.tabId),
          zone,
          source.matches('.pwa-group'),
        );
    }
    reset();
  }
  /** Ignore only the click emitted by the completed pointer gesture.
   * @param {MouseEvent} event - Click on a tab control.
   */
  function click(event) {
    if (suppressClick && event.detail) {
      event.preventDefault();
      event.stopPropagation();
    }
    suppressClick = false;
  }
  list.addEventListener('pointerdown', down);
  list.addEventListener('pointermove', drag);
  list.addEventListener('pointerup', drop);
  list.addEventListener('pointercancel', reset);
  list.addEventListener('lostpointercapture', reset);
  list.addEventListener('click', click, true);
  return () => {
    reset();
    list.removeEventListener('pointerdown', down);
    list.removeEventListener('pointermove', drag);
    list.removeEventListener('pointerup', drop);
    list.removeEventListener('pointercancel', reset);
    list.removeEventListener('lostpointercapture', reset);
    list.removeEventListener('click', click, true);
  };
}

/** Render the same tab actions in a desktop strip, a sidebar or the mobile overview.
 * @param {{groups:TabGroup[],collapsed:boolean[],toggleGroup:(index:number)=>void,grouping:boolean,move:(id:number,target:number,zone:import('./tabLayout.js').DropZone,wholeGroup:boolean)=>void,ungroup:(id:number)=>void,active:number,split:number,vertical:boolean,mobile?:boolean,choose:(id:number)=>void,close:(ids:number[])=>void,duplicate:(ids:number[])=>void}} props - Ordered groups, fold states and toggle action by group index, active pane, layout and actions.
 */
export function PwaTabList({
  groups,
  collapsed,
  toggleGroup,
  grouping,
  move,
  ungroup,
  active,
  split,
  vertical,
  mobile = false,
  choose,
  close,
  duplicate,
}) {
  const appOnlyMenu = useAppOnlyMenu();
  const list = useRef(
    /** Tab viewport. @type {HTMLDivElement|null} - Mounted list element. */ (null),
  );
  useEffect(() => {
    if (!mobile && !vertical && list.current) return bindWheel(list.current);
  }, [mobile, vertical]);
  useEffect(() => {
    if (list.current) return bindDrag(list.current, vertical && !mobile, grouping, move);
  }, [mobile, vertical, grouping, move]);
  const [selected, mark] = useState(
    /** Marked sessions. @type {number[]} - IDs toggled with Shift. */ ([]),
  );
  const [menu, showMenu] = useState(
    /** Context target. @type {{x:number,y:number,ids:number[]}|null} - Viewport coordinates and targeted sessions. */ (
      null
    ),
  );
  const popup = useRef(
    /** Floating menu. @type {HTMLDivElement|null} - Mounted Bootstrap dropdown. */ (null),
  );
  const targets = groups.flat().filter((item) => menu?.ids.includes(item.id));
  const affected = groups
    .filter((group) => group.length > 1 && group.some((item) => menu?.ids.includes(item.id)))
    .flat();
  function dismiss() {
    showMenu(null);
  }
  function clear() {
    dismiss();
    mark([]);
  }
  useLayoutEffect(() => {
    const element = popup.current;
    if (!menu || !element) return;
    element.style.left = Math.max(0, Math.min(menu.x, innerWidth - element.offsetWidth)) + 'px';
    element.style.top = Math.max(0, Math.min(menu.y, innerHeight - element.offsetHeight)) + 'px';
    const opener = list.current?.querySelector(`[data-tab-id="${menu.ids[0]}"] .tab-select`);
    const dialog = element.closest('.modal');
    element.querySelector('button')?.focus({ preventScroll: true });
    window.addEventListener('resize', dismiss);
    return () => {
      window.removeEventListener('resize', dismiss);
      const restore = opener?.isConnected ? opener : dialog;
      if (restore instanceof HTMLElement) restore.focus({ preventScroll: true });
    };
  }, [menu]);
  useEffect(() => {
    if (!menu && !selected.length) return;
    /** Escape dismisses the menu before Bootstrap closes the mobile dialog.
     * @param {KeyboardEvent} event - Shell keyboard input.
     */
    function escape(event) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      clear();
    }
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [menu, selected]);
  /** Toggle all members together without activating a pane.
   * @param {number[]} ids - A tab or the contents of a group.
   */
  function toggle(ids) {
    mark((previous) =>
      ids.every((id) => previous.includes(id))
        ? previous.filter((id) => !ids.includes(id))
        : [...new Set([...previous, ...ids])],
    );
  }
  /** Open actions for the marked set or the newly targeted control.
   * @param {import('react').MouseEvent} event - Context click or keyboard invocation.
   * @param {number[]} ids - One tab or a complete group.
   */
  function context(event, ids) {
    event.preventDefault();
    event.stopPropagation();
    const include = event.shiftKey || ids.every((id) => selected.includes(id));
    const scope = include ? [...new Set([...selected, ...ids])] : ids;
    mark(scope);
    showMenu({ ids: scope, x: event.clientX, y: event.clientY });
  }
  const ids = targets.map((item) => item.id);
  const single = targets.length === 1 ? targets[0] : null;
  const links =
    single && !single.forbidden
      ? [...new Set([new URL(single.path, location.origin).href, single.address])]
      : [];
  const multiple = groups.length > 1 || groups[0]?.length > 1;
  return (
    <div
      ref={list}
      className={
        'pwa-tab-list nav flex-nowrap gap-2 ' +
        (mobile ? 'pwa-overview' : vertical ? 'flex-column overflow-y-auto' : 'overflow-x-auto')
      }
    >
      {groups.map((items, index) => (
        <div
          className={items.length > 1 ? 'pwa-group grouped' : 'pwa-group'}
          key={items[0].id}
          data-group-id={items[0].id}
        >
          {items.length > 1 && (
            <div className="group-header d-flex align-items-center">
              <button
                type="button"
                className="group-disclosure btn btn-sm"
                title={t(collapsed[index] ? 'expandGroup' : 'collapseGroup')}
                aria-label={
                  t(collapsed[index] ? 'expandGroup' : 'collapseGroup') + ' (' + items.length + ')'
                }
                aria-expanded={!collapsed[index]}
                aria-current={
                  collapsed[index] && items.some((item) => item.id === active) ? 'true' : undefined
                }
                onClick={() => {
                  clear();
                  toggleGroup(index);
                }}
              >
                <i
                  className={
                    'fa-solid ' + (collapsed[index] ? 'fa-chevron-right' : 'fa-chevron-down')
                  }
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                className="group-toggle flex-grow-1"
                title={t('ungroupTabs')}
                aria-label={t('ungroupTabs')}
                aria-pressed={items.every((item) => selected.includes(item.id))}
                onContextMenu={(event) =>
                  context(
                    event,
                    items.map((item) => item.id),
                  )
                }
                onClick={(event) => {
                  if (event.shiftKey) return toggle(items.map((item) => item.id));
                  clear();
                  ungroup(items[0].id);
                }}
              >
                <i className="fa-solid fa-layer-group" aria-hidden="true" /> {items.length}
              </button>
            </div>
          )}
          {items.map((item) => {
            const { id, title } = item;
            const label = title.endsWith(' - ' + siteTitle)
              ? title.slice(0, -siteTitle.length - 3)
              : title;
            return (
              <div
                key={id}
                data-tab-id={id}
                className={
                  'pwa-tab nav-item align-items-center ' +
                  (items.length > 1 && collapsed[index] ? 'd-none' : 'd-flex')
                }
                data-selected={selected.includes(id)}
                onContextMenu={(event) => context(event, [id])}
                data-active={id === active}
                data-split={id === split}
              >
                {mobile && (
                  <span className="drag-handle" aria-hidden="true">
                    <i className="fa-solid fa-grip-vertical" />
                  </span>
                )}
                <button
                  type="button"
                  className="tab-select nav-link d-flex align-items-center gap-2"
                  title={title}
                  aria-label={item.dormant ? t('activateTab') + ' · ' + title : undefined}
                  aria-current={
                    id === active && !(items.length > 1 && collapsed[index]) ? 'page' : undefined
                  }
                  aria-pressed={selected.includes(id)}
                  onClick={(event) => {
                    if (event.shiftKey) return toggle([id]);
                    clear();
                    choose(id);
                  }}
                >
                  {item.dormant && (
                    <i className="fa-regular fa-moon opacity-75" aria-hidden="true" />
                  )}
                  <span className="text-truncate">{label}</span>
                  {mobile && (
                    <small className="text-truncate">
                      {tabOrigin(item) ? new URL(tabOrigin(item)).host : siteTitle}
                    </small>
                  )}
                </button>
                {multiple && (
                  <button
                    type="button"
                    className="tab-close btn btn-sm"
                    aria-label={t('close') + ' ' + title}
                    onClick={() => {
                      clear();
                      close([id]);
                    }}
                  >
                    <i className="fa-solid fa-xmark" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
      {menu &&
        targets.length > 0 &&
        createPortal(
          <div
            className="pwa-context-backdrop position-fixed top-0 start-0 w-100 h-100"
            onClick={clear}
            onContextMenu={(event) => {
              event.preventDefault();
              clear();
            }}
          >
            <div
              ref={popup}
              className="dropdown-menu context-menu show shadow p-1 position-fixed pwa-context"
            >
              {links.map((url) => (
                <div key={url} className="d-flex align-items-center gap-1">
                  <span className="text-truncate px-2 flex-grow-1" title={url}>
                    {new URL(url).host}
                  </span>
                  <button
                    className="dropdown-item rounded w-auto"
                    title={t('copyUrl')}
                    aria-label={t('copyUrl')}
                    onClick={() => navigator.clipboard.writeText(url)}
                  >
                    <i className="fa-solid fa-copy" aria-hidden="true" />
                  </button>
                  {(!appOnlyMenu || new URL(url).origin === location.origin) && (
                    <>
                      {' '}
                      <button
                        className="dropdown-item rounded w-auto"
                        title={t('newTab')}
                        aria-label={t('newTab')}
                        onClick={() => duplicate(ids)}
                      >
                        <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
                      </button>
                      <button
                        className="dropdown-item rounded w-auto"
                        title={t('newWindow')}
                        aria-label={t('newWindow')}
                        onClick={() =>
                          window.open(url, '_blank', 'width=900,height=600,noopener,noreferrer')
                        }
                      >
                        <i className="fa-solid fa-window-restore" aria-hidden="true" />
                      </button>
                    </>
                  )}{' '}
                </div>
              ))}
              {links.length > 0 && <hr className="dropdown-divider my-1" />}
              {targets.length > 1 && (
                <button
                  className="dropdown-item rounded"
                  onClick={() =>
                    navigator.clipboard.writeText(
                      targets.map((item) => new URL(item.path, location.origin).href).join('\n'),
                    )
                  }
                >
                  <i className="fa-solid fa-link me-2" aria-hidden="true" />
                  {t('copyUrl')} ({ids.length})
                </button>
              )}
              <button className="dropdown-item rounded" onClick={() => duplicate(ids)}>
                <i className="fa-solid fa-clone me-2" aria-hidden="true" />
                {t('duplicateTabs')} ({ids.length})
              </button>
              <button className="dropdown-item rounded" onClick={() => close(ids)}>
                <i className="fa-solid fa-xmark me-2" aria-hidden="true" />
                {t('close')} ({ids.length})
              </button>
              {affected.length > 0 && (
                <button
                  className="dropdown-item rounded"
                  onClick={() => close(affected.map((item) => item.id))}
                >
                  <i className="fa-solid fa-layer-group me-2" aria-hidden="true" />
                  {t('closeGroup')} ({affected.length})
                </button>
              )}
            </div>
          </div>,
          list.current?.closest('.modal') ?? document.body,
        )}
    </div>
  );
}
