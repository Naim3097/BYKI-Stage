// /partner/:slug and /ms/partner/:slug: one partner workshop, "The paper" (03 §1.2; 02 §12.2; ruling 20).
// Owner: the about-partner builder. Contract: docs/revamp/build/contracts.md.
//
// A page exists only for a workshop in src/data/partners.js with permission: true; src/routes.js answers every
// other slug with the 404 (in local development any slug shows this template, without a name). The page is
// noindex and never in the sitemap (src/route-table.js). Paper, no motion.
// - The head: the breadcrumb (03 §6.4: visible on second-level pages), the H1 with the workshop's name as it
//   approved it (the site's "Partner workshop" while no entry matches, never an invented name), the lead, and
//   the workshop's one permitted photo if it supplied one (06 §3.13: lazy, its own alt text).
// - What BYKI is: the company's role and what a driver needs, all from facts. How to start: 03 §4.4's steps
//   for someone who already has the adapter, into the guide's #start and #connect, then three links on.
// - The app's Google Play link shows once src/site.config.js has it (D21); until then the step links to /app.
// - Never: an offer or a price (until Q1, a lawyer and promotion terms), a form that collects leads, or the
//   workshop named in Ask a mechanic (03 §1.2, §4.4; D13).
import '../styles/pages/partner.css';
import { Chapter, Ledger } from '../components/Sections.jsx';
import { Spec } from '../components/Spec.jsx';
import { Steps } from '../components/Steps.jsx';
import { Picture } from '../components/Picture.jsx';
import { Text } from '../components/Text.jsx';
import { Link, ExternalLink } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { partners } from '../data/partners.js';
import { site } from '../site.config.js';

/** The photo's rendered width: the column on phones, then at most the reading column (46rem, 736 px). */
const PHOTO_SIZES = '(min-width: 52rem) 736px, 90vw';

/** The workshop listed for this slug with written permission, or undefined. */
const partnerFor = (slug) => partners.find((p) => p && p.permission && p.slug === slug);

export default function Partner() {
  const { lang, params } = usePage();
  const w = useWords('partner');
  const s = useWords('site');
  const partner = partnerFor(params.slug);
  const name = typeof partner?.name === 'string' && partner.name.trim() ? partner.name.trim() : null;
  const title = name ?? s.pages.partner;
  const photo = partner?.photo && typeof partner.alt?.[lang] === 'string' ? partner.photo : null;

  // Step 2 gets the way to the app: Google Play once it is set, the app's page until then.
  const getApp = site.playStore
    ? <ExternalLink className="link" href={site.playStore} event="play_store_click">{w.start.play}</ExternalLink>
    : <Link className="link" to="/app">{w.start.app}</Link>;
  const steps = w.start.steps.filter((st) => st.text).map((st, i) => ({
    id: st.title,
    title: st.title,
    text: i === 1 ? <><Text text={st.text} /> {getApp}</> : <Text text={st.text} />,
  }));

  return (
    <>
      <div className="head partner-head">
        <div className="wrap">
          <nav className="crumbs" aria-label={w.crumbs}>
            <ol className="crumbs__list" role="list">
              <li className="crumbs__item">
                <Link className="link link--standalone crumbs__link" to="/">{s.pages.home}</Link>
                <span className="crumbs__sep" aria-hidden="true">/</span>
              </li>
              <li className="crumbs__item"><span aria-current="page">{title}</span></li>
            </ol>
          </nav>
          <h1 id="partner-h">{title}</h1>
          <Text as="p" className="head__lead t-lead" text={w.lead} values={{ name }} />
          {photo ? (
            <Picture image={photo} alt={partner.alt[lang]} sizes={PHOTO_SIZES} className="partner-photo" imgClassName="partner-photo__img" />
          ) : null}
        </div>
      </div>

      {/* What BYKI is: the company's role, then what a driver needs. */}
      <Chapter surface="paper" labelledBy="what-h" className="partner-sec">
        <Ledger
          a={(
            <div className="flow">
              <h2 className="t-head" id="what-h">{w.what.title}</h2>
              <Text as="p" className="t-lead" text={w.what.text} />
            </div>
          )}
          b={<Spec rows={w.what.rows.map((r) => ({ id: r.k, k: r.k, v: r.v }))} />}
        />
      </Chapter>

      {/* How to start, for someone who already has the adapter (03 §4.4), then where to go next. */}
      <Chapter surface="paper" end labelledBy="start-h" className="partner-sec">
        <Ledger
          a={<h2 className="t-head" id="start-h">{w.start.title}</h2>}
          b={(
            <>
              <Steps items={steps} />
              <ul className="paths partner-more" role="list">
                <li><Link className="link link--standalone" to="/compatibility">{w.more.compatibility}</Link></li>
                <li><Link className="link link--standalone" to="/warranty">{w.more.warranty}</Link></li>
                <li><Link className="link link--standalone" to="/about#workshops">{w.more.workshops}</Link></li>
              </ul>
            </>
          )}
        />
      </Chapter>
    </>
  );
}
