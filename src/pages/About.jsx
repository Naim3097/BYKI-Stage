// /about and /ms/about: who sells BYKI and why, "The values" (03b §6.10; 02 §12.2). Owner: the about-partner
// builder. Contract: docs/revamp/build/contracts.md.
//
// Sections, with the anchors of 03 §1.4: the opening on the glass arrow (the promise once, M1), #why (with
// Bykie "Portrait"), #values (the kit's four values, each with its sentence), #workshops (where the V10 partner links land
// until a workshop approves its page, ruling 20), what BYKI does not do (a ledger of large rows), our products,
// #details (company details), then the phone's next-action bar.
// - Stage for the opening, paper for the body (02 §12.2). No band. No buy action (ruling C30): the header and
//   the bar keep the state's action, "Check compatibility" until the store opens.
// - Visual pass (31 December; DIRECTION rules T and Y): the opening's picture fades into the stage at its foot,
//   and #why starts in the stage's black and eases into paper (data-from="stage": the long ramp), so the page's
//   one change of surface is a soft one. #values is a ledger like the chapters after it: the heading on the left,
//   each value word at the subheading size above its sentence (the words were larger than the chapter heading).
// - The opening has no primary. Its one lit phrase is the promise's "ada suara." (02 §9.4), so the header action
//   stays an outline while it is in view. The promise is Malay on both versions, with lang="ms" (ruling 14).
// - Pictures: the glass arrow (06 §3.11 B1: the LCP, priority, alt "") cropped by the right edge, never whole
//   (02 §8.4), and Bykie "Portrait" (B2: lazy, alt ""). No workshop photo (B3: none at launch).
// - Company details come from src/site.config.js through facts: a row whose fact is empty is left out
//   (ruling 16), so nothing in brackets ever shows. The email and phone are links once set.
import '../styles/pages/about.css';
import { Hero } from '../components/Hero.jsx';
import { Chapter, Ledger } from '../components/Sections.jsx';
import { Rows, Row, DotRow } from '../components/Rows.jsx';
import { Spec } from '../components/Spec.jsx';
import { Picture } from '../components/Picture.jsx';
import { NextBar } from '../components/Bars.jsx';
import { Text } from '../components/Text.jsx';
import { Link } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import glass from '../assets/img/about/glass-hero.js';
import bykie from '../assets/img/about/bykie-portrait.js';

/** Bykie's rendered width: 180, 200 and 240 px tall (06 §3.11 B2) at 535 x 800. */
const BYKIE_SIZES = '(min-width: 64rem) 161px, (min-width: 48rem) 134px, 121px';

/** Our products, in the old page's order (03b §6.10 row 6): each title links to its page. */
const PRODUCTS = [['adapter', '/adapter'], ['app', '/app'], ['guide', '/guide'], ['obd2', '/obd2']];

/** Company details in 03b's order: the old about.details, plus phone and support hours. */
const DETAILS = ['company', 'registration', 'address', 'email', 'phone', 'hours', 'country'];

/** The promise with its lit phrase (one per view). */
function LitLine({ text, lit }) {
  const at = lit ? text.indexOf(lit) : -1;
  if (at < 0) return text;
  return <>{text.slice(0, at)}<span className="lit">{lit}</span>{text.slice(at + lit.length)}</>;
}

/** A detail's value: the email and phone as links, anything else as it is; null while its fact is empty. */
function detail(key, v) {
  if (!v) return null;
  if (key === 'email') return <a className="link" href={`mailto:${v}`}>{v}</a>;
  if (key === 'phone') return <a className="link" href={`tel:${v.replace(/[^\d+]/g, '')}`}>{v}</a>;
  return v;
}

export default function About() {
  const w = useWords('about');
  const d = w.details.rows;

  return (
    <>
      {/* 1. The opening: the glass arrow, cut by the right edge on the arm's line (02 §8.4), and the promise once. */}
      <Hero image={glass} alt="" sizes="100vw" className="about-hero" labelledBy="about-h">
        <h1 className="hero__title hero__title--page" id="about-h">{w.hero.title}</h1>
        <p className="about-promise" lang="ms"><LitLine text={w.hero.promise} lit={w.hero.lit} /></p>
        <Text as="p" className="hero__lead t-lead" text={w.hero.lead} />
      </Hero>

      {/* 2. Why we built BYKI, with the guide's face once (Bykie "Portrait", decorative). */}
      <Chapter id="why" surface="paper" data-from="stage" labelledBy="why-h">
        <div className="grid about-why">
          <Picture image={bykie} alt="" sizes={BYKIE_SIZES} className="about-why__bykie" imgClassName="about-why__img" />
          <div className="about-why__words flow">
            <h2 className="t-head" id="why-h">{w.why.title}</h2>
            {w.why.text.map((t) => <Text key={t} as="p" className="about-why__p" text={t} />)}
          </div>
        </div>
      </Chapter>

      {/* 3. The four values: a ledger of rows, each word at the subheading size above its sentence. */}
      <Chapter id="values" surface="paper" labelledBy="values-h">
        <Ledger
          a={<h2 className="t-head" id="values-h">{w.values.title}</h2>}
          b={(
            <dl className="values">
              {w.values.items.filter((v) => v.text).map((v) => (
                <div className="values__row" key={v.word}>
                  <dt className="values__word t-sub">{v.word}</dt>
                  <Text as="dd" className="values__text" text={v.text} />
                </div>
              ))}
            </dl>
          )}
        />
      </Chapter>

      {/* 4. How we work with workshops, then where to start for someone who got BYKI OBD from one (03 §4.4). */}
      <Chapter id="workshops" surface="paper" labelledBy="workshops-h">
        <Ledger
          a={<h2 className="t-head" id="workshops-h">{w.workshops.title}</h2>}
          b={(
            <div className="flow about-col">
              {w.workshops.text.map((t) => <Text key={t} as="p" text={t} />)}
              <p><Link className="link link--standalone" to="/guide#start">{w.workshops.start}</Link></p>
            </div>
          )}
        />
      </Chapter>

      {/* 5. What BYKI does not do: large rows, each led by a hollow ring (not read, not supported), then the link
          that says more, after the list it expands on (as #workshops ends with its link). */}
      <Chapter surface="paper" labelledBy="limits-h">
        <Ledger
          a={<h2 className="t-head" id="limits-h">{w.limits.title}</h2>}
          b={(
            <div className="flow">
              <Rows labelledBy="limits-h" className="about-not">
                {w.limits.items.filter(Boolean).map((t) => <DotRow key={t} tone="none">{t}</DotRow>)}
              </Rows>
              <p><Link className="link link--standalone" to="/how-it-works">{w.limits.more}</Link></p>
            </div>
          )}
        />
      </Chapter>

      {/* 6. Our products. */}
      <Chapter surface="paper" labelledBy="products-h">
        <Ledger
          a={<h2 className="t-head" id="products-h">{w.products.title}</h2>}
          b={(
            <Rows labelledBy="products-h" className="about-products">
              {PRODUCTS.map(([key, to]) => {
                const p = w.products.rows[key];
                return <Row key={key} title={<Link className="link link--standalone" to={to}>{p.title}</Link>} desc={p.desc} />;
              })}
            </Rows>
          )}
        />
      </Chapter>

      {/* 7. Company details: each row only once its fact is set (D7; ruling 16). */}
      <Chapter id="details" surface="paper" end labelledBy="details-h">
        <Ledger
          a={<h2 className="t-head" id="details-h">{w.details.title}</h2>}
          b={<Spec rows={DETAILS.map((key) => ({ id: key, k: d[key].k, v: detail(key, d[key].v) }))} />}
        />
      </Chapter>

      <NextBar />
    </>
  );
}
