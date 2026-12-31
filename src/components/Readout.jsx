// Readouts and corner marks (02 §9.6, §9.20; kit p25). Owner: the design-system builder.
//
//   <Readout label="Cooling" figure="88" unit="°C" cond="Normal is 75 to 110 °C when warm" />
//   <Marks><Readout xl label="Check-engine light" dot="warn" figure="On" /></Marks>
//   <Readout label="Order" figure="BYK-7K3M9Q" />                       the order number on every status state
//   <ReadoutList>{readouts}</ReadoutList>                               hairline rows; label left from 26rem
//
// Props: label (caps, 13 px 700, --t3: the only caps on the site), figure, unit (half size in --t2),
// unitFirst (the unit before the figure, as "RM" in RM89), dot (a status tone shown before the figure),
// cond (the condition line below, --t2), xl (the page's one XL readout, min(--step-xl, 22cqi), 800),
// className. Never monospace. Sample readings say "Sample data" beside the label or in the caption.
// Marks: four green 1.5 px corners, never a closed box: one set per view, around one real reading.
import { Dot } from './Rows.jsx';

export function Readout({ label, figure, unit, unitFirst = false, dot, cond, xl = false, className, children }) {
  const u = unit ? <span className="ro__unit">{unit}</span> : null;
  return (
    <div className={['ro', xl && 'ro--xl', className].filter(Boolean).join(' ')}>
      {label ? <p className="ro__label">{label}</p> : null}
      <p className="ro__fig">
        {dot ? <Dot tone={dot} /> : null}
        {unitFirst ? u : null}
        {figure}
        {unitFirst ? null : u}
      </p>
      {cond ? <p className="ro__cond">{cond}</p> : null}
      {children}
    </div>
  );
}

export function ReadoutList({ className, children }) {
  return <div className={['ro-list', className].filter(Boolean).join(' ')}>{children}</div>;
}

export function Marks({ className, children }) {
  return <div className={['marks', className].filter(Boolean).join(' ')}>{children}</div>;
}
