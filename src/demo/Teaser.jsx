// The Home teaser (ruling C6; 04 §13 as amended; home.html #scan and #understand). Owner: the demo builder.
// Contract: docs/revamp/build/contracts.md §7.
//
//   <Teaser extract="scan" />         Home #scan: kit rows, the check's systems and their status
//   <Teaser extract="understand" />   Home #understand: one code card (the page adds its limit line after it)
//
// Props: { lang, extract: 'scan' | 'understand', className }. `lang` defaults to the page's language;
// `className` goes on the <figure> (Home's grid classes). Site font and site classes only (.rows, .row,
// .code, .say, .subtitle): no phone frame, no Inter, no demo CSS on Home. Always labelled "Sample data".
// The words come from teaserData() (src/demo/teaser-data.js), generated from the demo's sample data.
// No captions (R3, the owner's item 4, 1 January 2027): "Example check. In a car, the check runs with the engine on."
// repeated the label's "Sample data" and the card's own line (a check takes about one minute, with the engine
// running), and "Example: the same fault code in English and Bahasa Malaysia." explained the picture. They stay in
// the data (scan.caption, understand.caption) for the demo builder; nothing renders them.
import { usePage } from '../lib/page.js';
import { Row, Rows } from '../components/Rows.jsx';
import { teaserData } from './teaser-data.js';

const join = (...list) => list.filter(Boolean).join(' ');

export function Teaser({ lang, extract = 'scan', className }) {
  const page = usePage();
  const l = lang === 'en' || lang === 'ms' ? lang : page.lang;
  const t = teaserData(l);
  if (extract === 'understand') {
    const u = t.understand;
    return (
      <figure className={join('code', 'dteaser', 'dteaser--understand', className)}>
        <p className="ro__label">{`${u.label} · ${t.sample}`}</p>
        <p className="t-fig">{u.code}</p>
        <p className="say">{u.say}</p>
        <p className="subtitle" lang={l === 'en' ? 'ms' : 'en'}>{u.other}</p>
      </figure>
    );
  }
  const s = t.scan;
  return (
    <figure className={join('dteaser', 'dteaser--scan', className)}>
      <p className="ro__label check-ex__label">{`${s.label} · ${t.sample}`}</p>
      <Rows scan className="check-ex__rows">
        {s.rows.map((r) => <Row key={r.title} title={r.title} end={r.value} dot={r.dot} />)}
      </Rows>
    </figure>
  );
}
