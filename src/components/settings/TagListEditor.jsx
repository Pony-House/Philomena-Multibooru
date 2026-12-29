import { useId, useState } from 'react';
import { t } from '../../i18n.js';
import { splitTags } from '../../services/api/anonymousTags.js';

/** Edit one list while keeping the complete draft available for saving and export.
 * @param {object} props - Controlled list and display preferences.
 * @param {string} props.label - Localized field name.
 * @param {string} props.value - Current comma or newline separated draft.
 * @param {boolean} props.modern - Show removable tags when enabled.
 * @param {(value:string)=>void} props.onChange - Replace this field in the board draft.
 */
export default function TagListEditor({ label, value, modern, onChange }) {
  const id = useId();
  const [typing, setTyping] = useState(false);
  const boundary = typing
    ? Math.max(value.lastIndexOf(','), value.lastIndexOf('\n')) + 1
    : value.length;
  const tags = splitTags(value.slice(0, boundary));
  const pending = value.slice(boundary);

  /** Keep the unfinished tag in the parent draft even before Enter is pressed.
   * @param {string} text - Input text, including pasted lists.
   */
  function update(text) {
    setTyping(true);
    onChange([...tags, text].join(','));
  }

  function commit() {
    if (!typing) return;
    setTyping(false);
    onChange(splitTags(value).join(', '));
  }

  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={id}>
        {label}
      </label>
      {modern ? (
        <div className="border rounded p-2">
          {tags.length > 0 && (
            <ul
              className="list-unstyled d-flex flex-wrap gap-2 overflow-auto mb-2"
              style={{ maxHeight: '12rem' }}
            >
              {tags.map((tag) => (
                <li key={tag} className="mw-100">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary rounded-pill text-break"
                    aria-label={t('remove') + ' ' + tag}
                    onClick={() => onChange(tags.filter((name) => name !== tag).join(', '))}
                  >
                    <bdi>{tag}</bdi> <i className="fa-solid fa-xmark" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <textarea
            id={id}
            rows={1}
            dir="auto"
            className="form-control"
            placeholder={t('tagEntryHint')}
            value={pending}
            onChange={(event) => update(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                commit();
              }
            }}
          />
        </div>
      ) : (
        <textarea
          id={id}
          rows={3}
          dir="auto"
          className="form-control"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}
