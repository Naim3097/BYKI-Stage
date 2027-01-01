// The spec sheet (02 §9.8; /adapter #specs). Owner: the design-system builder.
//
//   <Spec rows={[{ k: 'Connector', v: '{fact} words', note: '...' }, ...]} />
//
// Hairline rows: the label at 600 weight, the value beside it, a note per figure in --t2 at note size.
// Label over value below a 512 px container (so below 560 px on a phone), side by side above it.
// Values come from facts through words; a row whose value is empty (null) is left out, never bracketed
// (ruling 16). Rows hidden until confirmed (command set, protocols, size...) simply are not passed.
// A value is a words string (Text): it may hold a link, as the iPhone row does while the iPhone app is in testing
// ({fact:app.ios}, the owner, 1 January 2027, item 11).
import { Text } from './Text.jsx';

export function Spec({ rows, className }) {
  const shown = rows.filter((r) => r && r.v !== null && r.v !== undefined && r.v !== '');
  if (!shown.length) return null;
  return (
    <dl className={['spec', className].filter(Boolean).join(' ')}>
      {shown.map((r, i) => (
        <div className="spec__row" key={r.id ?? i}>
          <dt className="spec__k">{r.k}</dt>
          <dd className="spec__v">
            {typeof r.v === 'string' ? <Text text={r.v} /> : r.v}
            {r.note ? <span className="spec__note">{r.note}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
