// Forms and inputs (02 §9.14; 05 §3.2). Owner: the design-system builder. Every word comes from the caller,
// except two site words once they exist (request design-system-000): chrome.error, the hidden error prefix
// when errorPrefix is not given, and chrome.optional, for optional={true}.
//
//   <Field id="f-email" label="Email" hint="We send your receipt here" type="email" autoComplete="email"
//          value={v} onChange={...} onBlur={...} error={err} errorPrefix="Error:" />
//   <Field as="select" id="f-state" label="State" options={[{ value: '', label: 'Choose your state' }, ...]} />
//   <Field as="textarea" id="f-msg" label="Message" optional="(optional)" />   (or optional, from site words)
//   <Field id="f-code" label="Early access code" error={err} live={tries} />   the error is an alert, read again
//                                                                                on each failed try (opt-in)
//   <Check id="f-ok" label="The phone that will run BYKI is ..." checked={ok} onChange={...} error={err} />
//   <Radios legend="Fuel" name="fuel" value={fuel} onChange={setFuel} options={[{ value, label }]} />
//   <ErrorSummary heading="Check these details" errors={[{ id: 'f-email', text: 'Enter an email ...' }]} />
//   <Notice tone="ok">Done. We will email you once, when ordering opens.</Notice>
//
// Rules (02 §9.14):
// - The label is above, at 600 weight, never placeholder-only; optional fields say so in the label.
// - The hint sits under the label; the error sits under the input with a dot, linked by aria-describedby,
//   with a hidden prefix (errorPrefix, e.g. "Error:") so it is announced as an error.
// - Errors show after a field loses focus and on submit, never while typing: the caller decides when to pass
//   `error`. On submit the summary appears above the form, takes focus and links each error to its field.
// - Invalid: 1.5 px --bad edge plus a 1 px inner line, aria-invalid="true". Success line: a green-dot
//   sentence (`ok`), e.g. the delivery result.
// - Inputs are 52 px tall; select keeps a small CSS chevron (the native arrow in forced colours); the
//   checkbox and radios are native, 24 and 20 px, accent-color --t1.
import { forwardRef, useEffect, useRef } from 'react';
import { useWords } from '../content/index.js';
import { Dot } from './Rows.jsx';

const ids = (...list) => list.filter(Boolean).join(' ') || undefined;

/** The error prefix and the optional mark: the caller's words, else the site words once they exist. */
function useFieldWords(errorPrefix, optional) {
  const chrome = useWords('site')?.chrome ?? {};
  return {
    prefix: errorPrefix ?? chrome.error ?? null,
    opt: optional === true ? (chrome.optional ?? null) : (optional || null),
  };
}

function FieldError({ id, prefix, live, children }) {
  return <p className="field__error" id={id} role={live ? 'alert' : undefined}>{prefix ? <span className="u-sr">{`${prefix} `}</span> : null}{children}</p>;
}

/**
 * live (opt-in, the early access code form): the error is an alert, read out as it appears. Pass a count that
 * grows with each failed try: a new count renders the line anew, so the same words are read again.
 */
export function Field({
  as = 'input', id, label, hint, optional, error, errorPrefix, ok, live, options, className, inputClassName, children, ...rest
}) {
  const { prefix, opt } = useFieldWords(errorPrefix, optional);
  const hintId = hint ? `${id}-h` : null;
  const errId = error ? `${id}-e` : null;
  const okId = ok && !error ? `${id}-ok` : null;
  const common = {
    ...rest,
    id,
    className: ['field__input', inputClassName].filter(Boolean).join(' '),
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': ids(hintId, errId, okId, rest['aria-describedby']),
  };
  let control;
  if (as === 'select') {
    control = (
      <select {...common}>
        {options ? options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>) : children}
      </select>
    );
  } else if (as === 'textarea') {
    control = <textarea {...common} />;
  } else {
    control = <input {...common} />;
  }
  return (
    <div className={['field', error && 'field--invalid', className].filter(Boolean).join(' ')}>
      <label className="field__label" htmlFor={id}>
        {label}
        {opt ? <> <span className="field__opt">{opt}</span></> : null}
      </label>
      {hint ? <span className="field__hint" id={hintId}>{hint}</span> : null}
      {control}
      {error ? <FieldError key={live || 0} id={errId} prefix={prefix} live={live}>{error}</FieldError> : null}
      {okId ? <p className="field__ok" id={okId}>{ok}</p> : null}
    </div>
  );
}

export function Check({ id, label, error, errorPrefix, className, ...rest }) {
  const { prefix } = useFieldWords(errorPrefix);
  const errId = error ? `${id}-e` : null;
  return (
    <div className={['check', error && 'field--invalid', className].filter(Boolean).join(' ')}>
      <input
        {...rest}
        className="check__box"
        id={id}
        type="checkbox"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={ids(errId, rest['aria-describedby'])}
      />
      <label className="check__label" htmlFor={id}>{label}</label>
      {error ? <FieldError id={errId} prefix={prefix}>{error}</FieldError> : null}
    </div>
  );
}

/**
 * Native radio rows with a 44 px target, in a fieldset whose legend is the question (the legend uses the
 * field label style unless legendClassName is given; the checker numbers its questions with its own class).
 */
export function Radios({ legend, legendClassName = 'field__label', optional, name, value, onChange, options, error, errorPrefix, className }) {
  const { prefix, opt } = useFieldWords(errorPrefix, optional);
  const errId = error ? `${name}-e` : null;
  return (
    <fieldset className={['fieldset', error && 'field--invalid', className].filter(Boolean).join(' ')} aria-describedby={errId ?? undefined}>
      <legend className={legendClassName}>
        {legend}
        {opt ? <> <span className="field__opt">{opt}</span></> : null}
      </legend>
      {error ? <FieldError id={errId} prefix={prefix}>{error}</FieldError> : null}
      <div className="radios">
        {options.map((o) => (
          <label className="radio" key={o.value}>
            <input
              className="radio__box"
              type="radio"
              name={name}
              value={o.value}
              checked={value === undefined ? undefined : value === o.value}
              onChange={() => onChange?.(o.value)}
            />
            <span className="radio__label">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The error summary: shown on submit above the form, it takes focus (focusKey changes on every submit, so a
 * second failed submit moves focus again) and links each error to its field.
 */
export function ErrorSummary({ heading, errors, focusKey, className }) {
  const ref = useRef(null);
  const id = 'errsum-h';
  useEffect(() => {
    if (errors?.length) ref.current?.focus();
  }, [focusKey, errors?.length]);
  if (!errors?.length) return null;
  return (
    <div className={['errsum', className].filter(Boolean).join(' ')} tabIndex={-1} role="alert" aria-labelledby={id} ref={ref}>
      <p className="errsum__h" id={id}><Dot />{heading}</p>
      <ul className="errsum__list" role="list">
        {errors.map((e) => (
          <li key={e.id}>
            <a
              href={`#${e.id}`}
              onClick={(ev) => {
                const el = document.getElementById(e.id);
                if (!el) return;
                ev.preventDefault();
                el.scrollIntoView({ block: 'center' });
                el.focus({ preventScroll: true });
              }}
            >
              {e.text}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A status sentence with its dot (success uses role="status" so it is announced). Other props (tabIndex={-1}) and a
 * ref go to the sentence, so a page can move focus to it once (the buy module after a right early access code).
 */
export const Notice = forwardRef(function Notice({ tone = 'ok', role = 'status', className, children, ...rest }, ref) {
  return (
    <p {...rest} ref={ref} className={['notice', className].filter(Boolean).join(' ')} role={role}>
      <Dot tone={tone} />
      <span>{children}</span>
    </p>
  );
});
