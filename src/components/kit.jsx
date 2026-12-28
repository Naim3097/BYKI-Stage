// The kit's parts: the website's pages are put together from these alone,
// as the app's are from lib/ui.
import { useId, useState } from 'react';
import { Go } from '../i18n.jsx';

const glyph = (d, size = 16, width = 1.9) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

export const ChevRight = ({ className }) => <span className={className}>{glyph('M9.5 6.5l5.5 5.5-5.5 5.5')}</span>;
export const ChevDown = () => glyph('M7 10l5 5 5-5', 18);
export const GlyphMenu = () => glyph('M5 9h14M5 15h14', 22, 2);
export const GlyphClose = () => glyph('M7 7l10 10M17 7L7 17', 22, 2);

/** A heading. It says plainly what the part is about. Only BYKI's own line has a quiet first half. */
export function Statement({ as: Tag = 'h2', size = 'l', quiet, point, className = '', id }) {
  return (
    <Tag id={id} className={`statement statement--${size} ${className}`}>
      {quiet && <span className="statement__quiet">{quiet} </span>}
      <span className="statement__point">{point}</span>
    </Tag>
  );
}

export const Label = ({ children, as: Tag = 'p', className = '' }) => (
  <Tag className={`label ${className}`}>{children}</Tag>
);

/** One green button on a page; the rest are glass. */
export function Button({ to, href, kind = 'green', small, children, className = '', ...rest }) {
  const cls = `btn btn--${kind}${small ? ' btn--small' : ''} ${className}`;
  if (to) return <Go to={to} className={cls} {...rest}>{children}</Go>;
  if (href) return <a href={href} className={cls} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
  return <button type="button" className={cls} {...rest}>{children}</button>;
}

export function TextLink({ to, href, children }) {
  const inner = <>{children}{glyph('M9.5 6.5l5.5 5.5-5.5 5.5')}</>;
  if (href) return <a className="link" href={href} target="_blank" rel="noopener noreferrer">{inner}</a>;
  return <Go className="link" to={to}>{inner}</Go>;
}

/** A bare list: a name, what it has to say, and where it leads. */
export function Rows({ items, className = '' }) {
  return (
    <ul className={`rows ${className}`}>
      {items.map((r) => {
        const inner = (
          <>
            <span className="row__name">{r.name}</span>
            {r.note && <span className="row__note">{r.note}</span>}
            {r.value && <span className="row__value num">{r.value}{r.unit && <small> {r.unit}</small>}</span>}
            {r.to && <ChevRight className="row__chev" />}
          </>
        );
        return (
          <li key={r.name}>
            {r.to ? <Go className="row" to={r.to}>{inner}</Go> : <div className="row">{inner}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Facts: each one's name in capitals, then the words. */
export function Facts({ items }) {
  return (
    <dl className="facts">
      {items.map(([term, text, more]) => (
        <div className="fact" key={term}>
          <dt className="label">{term}</dt>
          <dd>{text}{more && <span> {more}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Steps({ items }) {
  return (
    <ol className="steps">
      {items.map(([title, text]) => (
        <li className="step" key={title}>
          <h3>{title}</h3>
          {text && <p>{text}</p>}
        </li>
      ))}
    </ol>
  );
}

/** A specification sheet. A row without a value is not shown. */
export function Spec({ rows, caption }) {
  return (
    <table className="spec">
      {caption && <caption className="label">{caption}</caption>}
      <tbody>
        {rows.filter(([, v]) => v).map(([k, v, more]) => (
          <tr key={k}>
            <th scope="row">{k}</th>
            <td className="num">{v}{more && <span>{more}</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A link in the middle of a sentence: a page of the site, or somewhere outside it. */
export function Inline({ to, children }) {
  return to.startsWith('/')
    ? <Go className="inline" to={to}>{children}</Go>
    : <a className="inline" href={to} target="_blank" rel="noopener noreferrer">{children}</a>;
}

/** Questions that open to their answers, one at a time. An answer may end with a link: [question, answer, [words, to]]. */
export function Fold({ items }) {
  const [open, setOpen] = useState(null);
  const base = useId();
  return (
    <div className="fold">
      {items.map(([q, a, link], i) => {
        const on = open === i;
        return (
          <div className={`fold__item${on ? ' is-open' : ''}`} key={q}>
            <h3>
              <button type="button" className="fold__q" aria-expanded={on} aria-controls={`${base}-${i}`}
                onClick={() => setOpen(on ? null : i)}>
                <span>{q}</span>
                <ChevDown />
              </button>
            </h3>
            <div className="fold__a" id={`${base}-${i}`} role="region" aria-hidden={!on}>
              <div><p>{a}{link && <> <Inline to={link[1]}>{link[0]}</Inline></>}</p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Figures({ items }) {
  return (
    <dl className="figures">
      {items.map(([n, label]) => (
        <div className="figure" key={label}>
          <dd className="figure__n">{n}</dd>
          <dt className="label">{label}</dt>
        </div>
      ))}
    </dl>
  );
}

export const State = ({ children, tone = 'ok' }) => (
  <span className={`state${tone === 'none' ? ' state--none' : tone === 'warn' ? ' state--warn' : ''}`}>{children}</span>
);

/** BYKI's own mark: the chevron of the K, stacked, flat and sharp, fading out.
 *  Proportions from the brand art (489 wide: rise 270, band 180, pitch 250). */
export function Chevrons({ count = 3, from = 0.6, to = 0, className = '' }) {
  const id = `chev${useId().replace(/[^a-z0-9]/gi, '')}`;
  const w = 100;
  const rise = 55.2;
  const band = 36.8;
  const pitch = 51.1;
  const h = (count - 1) * pitch + rise + band;
  const shape = (i) => {
    const y = i * pitch;
    return [[w / 2, y], [w, y + rise], [w, y + rise + band], [w / 2, y + band], [0, y + rise + band], [0, y + rise]]
      .map((p) => p.map((v) => +v.toFixed(1)).join(',')).join(' ');
  };
  return (
    <svg className={`chevrons ${className}`} viewBox={`0 0 ${w} ${+h.toFixed(1)}`} aria-hidden="true">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={h}>
          <stop offset="0" stopColor="#28B55F" stopOpacity={from} />
          <stop offset="1" stopColor="#28B55F" stopOpacity={to} />
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`}>
        {Array.from({ length: count }, (_, i) => <polygon key={i} points={shape(i)} />)}
      </g>
    </svg>
  );
}

const minus = (n) => String(n).replace('-', '\u2212');

/** An instrument scale: ticks, the normal range in green, a needle for now. */
export function Scale({ lo, hi, from, to, value, step, marks, name }) {
  const at = (v) => `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100))}%`;
  const ticks = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);
  const shown = marks || [[from, minus(from)], [to, minus(to)]];
  return (
    <div className="scale" role="img" aria-label={name}>
      <span className="scale__line" />
      {ticks.map((v) => <span key={v} className="scale__tick" style={{ left: at(v) }} />)}
      <span className="scale__band" style={{ left: at(from), width: `calc(${at(to)} - ${at(from)})` }} />
      {value != null && <span className="scale__needle" style={{ left: at(value) }} />}
      {shown.map(([v, text, edge]) => (
        <span key={text} className={`scale__mark${edge ? ` scale__mark--${edge}` : ''}`} style={{ left: at(v) }}>{text}</span>
      ))}
    </div>
  );
}

/** The same scale, small, for a row: where the reading sits right now. */
export function Mini({ lo, hi, value, from, to }) {
  const f = (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  const at = (v) => `calc(4px + (100% - 8px) * ${f(v).toFixed(4)})`;
  return (
    <span className="mini" aria-hidden="true">
      <span className="mini__line" />
      {from != null && (
        <span className="mini__band" style={{ left: at(from), width: `calc((100% - 8px) * ${(f(to) - f(from)).toFixed(4)})` }} />
      )}
      <span className="mini__knob" style={{ left: at(value) }} />
    </span>
  );
}

/** The app, as it is: a screen from the app's own picture tests, in a plain frame. */
export function Phone({ src, alt, night, eager, className = '', style }) {
  return (
    <div className={`phone${night ? ' phone--night' : ''} ${className}`} style={style}>
      <div className="phone__screen">
        <img src={src} alt={alt} width="786" height="1704" loading={eager ? 'eager' : 'lazy'} decoding="async" />
      </div>
    </div>
  );
}

/** One frame, several screens: the one in turn is shown. */
export function PhoneStack({ screens, active, className = '' }) {
  return (
    <div className={`phone ${className}`}>
      <div className="phone__screen">
        {screens.map(({ src, alt }, i) => (
          <img key={src} src={src} alt={i === active ? alt : ''} aria-hidden={i !== active} width="786" height="1704"
            loading="lazy" decoding="async" style={{ opacity: i === active ? 1 : 0 }} />
        ))}
      </div>
    </div>
  );
}
