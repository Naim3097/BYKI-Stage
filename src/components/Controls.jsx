// Controls (02 §9.10, §9.15). Owner: the design-system builder.
//
//   <Seg label="Engine" value={engine} onChange={setEngine}
//        options={[{ value: 'on', label: 'Running' }, { value: 'off', label: 'Off' }]} />
//     The segmented text control (must-fix 3): the chosen word at 800 in --t1, the others at 500 in --t3,
//     " · " between them (a line never starts with one; below 600 px, where pickers wrap, the dots are hidden and
//     their space stays as the gap, so no line ends with one either), aria-pressed on each button, a group named by its visible label. Selection is by
//     brightness and weight, never a pill. Changes are instant.
//
//   <Qty value={n} min={1} max={max} onChange={setN} labelledBy="qty-label" fewer="Fewer" more="More" />
//     The quantity stepper: two 44 px round buttons drawn with borders (a minus, a plus), the number
//     announced with aria-live="polite". "Fewer" is unavailable at min and "More" at max (aria-disabled, so
//     focus stays on the button). Words come from the caller (commerce words).
import { useId } from 'react';

export function Seg({ label, options, value, onChange, className }) {
  const id = useId();
  return (
    <div className={['seg', className].filter(Boolean).join(' ')} role="group" aria-labelledby={label ? id : undefined}>
      {label ? <span className="seg__label" id={id}>{label}</span> : null}
      {options.map((o, i) => (
        <span key={o.value} className="seg__item">
          <button
            className="seg__opt"
            type="button"
            data-label={o.label}
            aria-pressed={o.value === value ? 'true' : 'false'}
            lang={o.lang}
            onClick={() => { if (o.value !== value) onChange?.(o.value); }}
          >
            {o.label}
          </button>
          {i < options.length - 1 ? <span className="seg__sep" aria-hidden="true">·</span> : null}
        </span>
      ))}
    </div>
  );
}

export function Qty({ value, min = 1, max = Infinity, onChange, labelledBy, label, fewer, more, className }) {
  const atMin = value <= min;
  const atMax = value >= max;
  return (
    <div
      className={['qty', className].filter(Boolean).join(' ')}
      role="group"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : label}
    >
      <button
        className="qty__btn"
        type="button"
        aria-label={fewer}
        aria-disabled={atMin ? 'true' : undefined}
        onClick={() => { if (!atMin) onChange?.(value - 1); }}
      />
      <span className="qty__n" aria-live="polite">{value}</span>
      <button
        className="qty__btn qty__btn--plus"
        type="button"
        aria-label={more}
        aria-disabled={atMax ? 'true' : undefined}
        onClick={() => { if (!atMax) onChange?.(value + 1); }}
      />
    </div>
  );
}
