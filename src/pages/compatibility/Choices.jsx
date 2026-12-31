// A question answered with radios, for the checker (key screen compatibility.html; 02 §9.14). Owner: the
// compatibility builder. It renders the shared Radios markup and classes (src/components/Form.jsx), and adds
// what the checker needs from it:
// - each radio has an id (`<name>-<value>`), so the error summary can link to the group's first choice;
// - an optional hint under the legend, read with the group (aria-describedby);
// - the legend's words are the caller's: the checker's numbered questions pass their own legend class.
// Request compatibility-003 asks for option ids in the shared Radios; this file goes once it has them.
import { useWords } from '../../content/index.js';

const ids = (...list) => list.filter(Boolean).join(' ') || undefined;

export function Choices({
  id, name, legend, legendClassName = 'field__label', optional, hint, options, value, onChange, error, errorPrefix, className,
}) {
  const chrome = useWords('site')?.chrome ?? {};
  const prefix = errorPrefix ?? chrome.error ?? null;
  const opt = optional === true ? (chrome.optional ?? null) : (optional || null);
  const hintId = hint ? `${name}-h` : null;
  const errId = error ? `${name}-e` : null;
  return (
    <fieldset
      id={id}
      className={['fieldset', error && 'field--invalid', className].filter(Boolean).join(' ')}
      aria-describedby={ids(hintId, errId)}
    >
      <legend className={legendClassName}>
        {legend}
        {opt ? <> <span className="field__opt">{opt}</span></> : null}
      </legend>
      {hint ? <p className="field__hint" id={hintId}>{hint}</p> : null}
      {error ? (
        <p className="field__error" id={errId}>
          {prefix ? <span className="u-sr">{`${prefix} `}</span> : null}
          {error}
        </p>
      ) : null}
      <div className="radios">
        {options.map((o) => (
          <label className="radio" key={o.value}>
            <input
              className="radio__box"
              type="radio"
              id={`${name}-${o.value}`}
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange?.(o.value)}
            />
            <span className="radio__label">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
