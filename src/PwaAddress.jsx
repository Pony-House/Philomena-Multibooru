import { useRef, useState, useLayoutEffect } from 'react';
import { useLanguage } from './i18n.js';
import { addressHistory, forgetAddress } from './addressHistory.js';
import { boardPath } from './boardLinks.js';
import { getActiveAccounts } from './services/api/System.js';

/** Normalize encoded search terms and profile names for matching.
 * @param {string} text - Public address or typed query.
 * @returns {string} Lowercase text with readable URL escapes.
 */
function readable(text) {
  try {
    return decodeURIComponent(text.replaceAll('+', ' ')).toLowerCase();
  } catch {
    return text.toLowerCase();
  }
}

/** Offer local history while keeping keyboard focus in the toolbar.
 * @param {{address:string,ready:React.RefObject<Promise<void>|null>,navigate:(url:string)=>void}} props - Displayed URL, account initialization and validated submission handler.
 * @returns {React.JSX.Element} Editable address and suggestion list.
 */
export function PwaAddress({ address, ready, navigate }) {
  const { t } = useLanguage();
  const input = useRef(
    /** Toolbar field. @type {HTMLInputElement|null} - Present while mounted. */ (null),
  );
  const [draft, setDraft] = useState(
    /** User text. @type {string|null} - Null follows the active page. */ (null),
  );
  const [rows, setRows] = useState(
    /** Local snapshot. @type {import('./addressHistory.js').Visit[]} - Eligible destinations. */ ([]),
  );
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const generation = useRef(0);
  const complete = useRef(false);
  const terms = readable(draft ?? '')
    .trim()
    .split(/\s+/);
  const matches = rows
    .filter((row) => {
      const text = readable(row.url) + ' ' + row.title.toLowerCase();
      return terms.every((term) => text.includes(term));
    })
    .slice(0, 8);
  const visible = open && matches.length > 0;
  const selected = visible ? matches[index] : undefined;
  const first = matches[0]?.url;
  const suffix =
    first && draft && !first.toLowerCase().startsWith(draft.toLowerCase())
      ? first.replace(/^https?:\/\//, '')
      : first;
  const inline =
    open &&
    index < 0 &&
    complete.current &&
    draft &&
    suffix?.toLowerCase().startsWith(draft.toLowerCase())
      ? draft + suffix.slice(draft.length)
      : null;
  useLayoutEffect(() => {
    if (inline && draft) input.current?.setSelectionRange(draft.length, inline.length);
    if (selected) document.getElementById('address-' + index)?.scrollIntoView({ block: 'nearest' });
  }, [inline, draft, index, selected]);
  async function load() {
    const id = ++generation.current;
    try {
      await ready.current;
      const [accounts, history] = await Promise.all([getActiveAccounts(), addressHistory()]);
      const boards = accounts.map((a) => a.booruUrl);
      if (id === generation.current)
        setRows(history.filter((row) => boardPath(row.url, boards, true)));
    } catch {
      if (id === generation.current) setRows([]);
    }
  }
  function reset() {
    generation.current++;
    setDraft(null);
    setIndex(-1);
    setOpen(false);
    setRows([]);
    complete.current = false;
  }
  /** Submit the chosen public address through the normal route checks.
   * @param {string} url - Typed or suggested URL.
   */
  function go(url) {
    input.current?.blur();
    navigate(url.trim());
  }
  /** Remove matching entries from the current snapshot and persistent history.
   * @param {string} [url] - Omit to clear all suggestions.
   */
  function remove(url) {
    complete.current = false;
    setIndex(-1);
    setRows(rows.filter((row) => url && row.url !== url));
    void forgetAddress(url).catch(load);
  }
  return (
    <form
      className="flex-grow-1"
      style={{ minWidth: 0 }}
      onSubmit={(event) => {
        event.preventDefault();
        go(selected?.url ?? (inline ? first : undefined) ?? input.current?.value ?? address);
      }}
    >
      <input
        ref={input}
        className="form-control form-control-sm"
        name="address"
        aria-label="URL"
        role="combobox"
        aria-autocomplete="both"
        aria-expanded={visible}
        aria-controls={visible ? 'address-options' : undefined}
        aria-activedescendant={selected ? 'address-' + index : undefined}
        value={selected?.url ?? inline ?? draft ?? address}
        onFocus={(e) => {
          e.currentTarget.select();
          setOpen(true);
          void load();
        }}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          const field = e.currentTarget;
          const event =
            /** Native edit. @type {InputEvent} - Identifies insertion and composition. */ (
              e.nativeEvent
            );
          complete.current =
            event.inputType === 'insertText' &&
            !event.isComposing &&
            field.selectionStart === field.value.length;
          setDraft(field.value);
          setIndex(-1);
          setOpen(true);
        }}
        onBlur={reset}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        inputMode="url"
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            setDraft(null);
            setIndex(-1);
            setOpen(false);
            complete.current = false;
          } else if (e.key === 'Delete' && e.shiftKey && selected) {
            e.preventDefault();
            remove(selected.url);
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
            complete.current = false;
            setIndex(
              e.key === 'ArrowDown'
                ? index === matches.length - 1
                  ? -1
                  : index + 1
                : index < 0
                  ? matches.length - 1
                  : index - 1,
            );
          }
        }}
      />
      {visible && (
        <div
          className="address-popup position-absolute top-100 shadow rounded-bottom overflow-auto"
          onMouseDown={(e) => e.preventDefault()}
        >
          <div id="address-options" role="listbox" aria-label="URL">
            {matches.map((row, i) => (
              <div
                key={row.url}
                role="option"
                id={'address-' + i}
                aria-selected={i === index}
                className="d-flex align-items-center gap-2 px-2 py-1"
                onClick={() => go(row.url)}
              >
                <i className="fa-solid fa-clock-rotate-left" aria-hidden="true" />
                <div className="flex-grow-1 text-truncate" dir="auto">
                  <div className="text-truncate">{row.title}</div>
                  <small dir="ltr" className="d-block text-truncate opacity-75">
                    {row.url}
                  </small>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  className="btn btn-sm"
                  aria-label={t('remove') + ' ' + row.url}
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(row.url);
                  }}
                >
                  <i className="fa-solid fa-xmark" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <button type="button" tabIndex={-1} className="btn btn-sm w-100" onClick={() => remove()}>
            {t('clearHistory')}
          </button>
        </div>
      )}
    </form>
  );
}
