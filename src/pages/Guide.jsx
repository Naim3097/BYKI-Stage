// /guide and /ms/guide: the BYKI user guide, "The paper" (03 §1.1; 03b §6.7; 02 §12.2). Owner: JOURNEY (the visual
// pass of 31 December 2026). The QR on the box opens #start (/start, 03 §3.4 and §4.5), so it is read on a phone,
// in the car.
//
// - A reading page (DIRECTION 1.3): the H1 takes the reading-page role (t-page, the H2 size), the sections' H2s the
//   H2 role, the troubleshooting questions the H3 role. No page-made type sizes.
// - The head, then "On this page": under the lead on phones, not sticky; its own sticky column from 1024 px
//   (03 §2.6). The sections take the rest of the row.
// - Sections in the order of use, with the ids 03 §1.4 keeps: #start, #connect, #check, #results, #clear, #live,
//   #drive, #ask, #service, #trouble (one id per problem, #trouble-not-found and the rest), the new #care (the old
//   /adapter#care lands here through that page's alias) and #safety.
// - #start is the signature (02 §12.2): Bykie "Hello" (06 §3.9 G1, decorative) beside the method line, then the
//   quick start as three large numbers. The method line is a kicker, so it takes the H3 role (rule Y). On phones
//   Bykie stands beside the method line and the steps run full width under both; from 768 px Bykie has his own
//   column beside the line, the steps and the links. The method line stays in English on both pages until N-1 is
//   approved. One lit object per view (ruling C22): the generated port photo would share a 390 px view with Bykie,
//   so step 1 links to /compatibility#port instead of showing it.
// - Troubleshooting items are visible, each with its own heading and id, so a link from Support lands on the
//   answer. No motion, no band, no buy module (03 §4.5: nothing to buy here).
// - The way to the app (rulings C37, C47 and C55): C55's store line with its Community action until a store link is
//   set in site.config.js, then the links that are set, as text, App Store first. Never the store badges here: they
//   appear only in the footer and the /app head (C47), and Apple allows one App Store badge per layout
//   (docs/revamp/build/badges.md §6).
import '../styles/pages/guide.css';
import { PageHead } from '../components/Sections.jsx';
import { OnThisPage } from '../components/Chapters.jsx';
import { Steps } from '../components/Steps.jsx';
import { Spec } from '../components/Spec.jsx';
import { Rows, Row } from '../components/Rows.jsx';
import { Picture } from '../components/Picture.jsx';
import { Text } from '../components/Text.jsx';
import { Link, ExternalLink } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import { site as config } from '../site.config.js';
import hello from '../assets/img/guide/bykie-hello.js';

const IDS = ['start', 'connect', 'check', 'results', 'clear', 'live', 'drive', 'ask', 'service', 'trouble', 'care', 'safety'];
/** G1: 144 px tall beside the method line on phones, 240 px on tablets, 280 px from 1024 px (06 §3.9). */
const HELLO_SIZES = '(min-width: 64rem) 175px, (min-width: 48rem) 150px, 90px';
/** Where a troubleshooting item's own link goes (03 §4.8: the checker at #trouble-no-response). */
const TROUBLE_LINKS = { 'no-response': '/compatibility' };

const has = (s) => typeof s === 'string' && s !== '';

/** Spec rows whose values may hold inline links; a row whose fact is empty is left out (ruling 16). */
const rows = (list) => list.filter((r) => has(r.v)).map((r) => ({ k: r.k, v: <Text text={r.v} /> }));
/** Step items whose text may hold inline links. */
const steps = (list) => list.map((s) => ({ title: s.title, text: has(s.text) ? <Text text={s.text} /> : null }));

function Section({ id, title, children }) {
  return (
    <section id={id} className="guide__sec flow" aria-labelledby={`${id}-h`}>
      <h2 className="t-head" id={`${id}-h`}>{title}</h2>
      {children}
    </section>
  );
}

function Next({ to, children }) {
  return (
    <p className="guide__next">
      <Link className="link link--standalone" to={to}>{children}</Link>
    </p>
  );
}

export default function Guide() {
  const w = useWords('guide');
  const s = useWords('site');
  const nav = IDS.map((id) => ({ id, label: w[id].nav }));
  const st = w.start;

  return (
    <div className="doc wrap">
      <PageHead className="doc__head" titleClassName="t-page" title={w.head.h} lead={w.head.lead} />
      <OnThisPage className="doc__nav" items={nav} label={s.chrome.onThisPage} />

      <div className="doc__body">
        <Section id="start" title={st.h}>
          <div className="start">
            <div className="start__fig">
              <Picture image={hello} alt="" sizes={HELLO_SIZES} imgClassName="start__img" />
            </div>
            <p className="t-sub start__method" lang={st.methodLang}>{st.method}</p>
            <Steps className="start__steps" items={steps(st.steps)} />
            <div className="start__more">
              {config.appStore || config.playStore ? (
                <ul className="store-links" role="list">
                  {config.appStore ? <li><ExternalLink className="link link--standalone" href={config.appStore}>{st.stores.appStore}</ExternalLink></li> : null}
                  {config.playStore ? (
                    <li>
                      <ExternalLink className="link link--standalone" href={config.playStore} event="play_store_click" placement="guide_start">
                        {st.stores.playStore}
                      </ExternalLink>
                    </li>
                  ) : null}
                </ul>
              ) : (
                <Text as="p" className="start__note" text={st.soon} />
              )}
              {/* The iPhone tester line (the owner, 1 January 2027, item 11), while the App Store link is not set. */}
              {!config.appStore ? <Text as="p" className="start__note" text={st.iphone} /> : null}
              {has(st.sampleGate) ? <p className="start__note">{st.sample}</p> : null}
              <p>
                <Link className="link link--standalone" to="/compatibility">{st.link}</Link>
              </p>
            </div>
          </div>
        </Section>

        <Section id="connect" title={w.connect.h}>
          <Text as="p" text={w.connect.text} />
          <Spec rows={rows(w.connect.facts)} />
        </Section>

        <Section id="check" title={w.check.h}>
          <Text as="p" text={w.check.text} />
          <Spec rows={rows(w.check.facts)} />
        </Section>

        <Section id="results" title={w.results.h}>
          <p>{w.results.text}</p>
          <Spec rows={rows(w.results.facts)} />
          <h3 className="t-sub guide__sub">{w.results.codesH}</h3>
          <Text as="p" text={w.results.codesText} />
          <Spec rows={rows(w.results.codeFacts)} />
          <Next to="/obd2#codes">{w.results.link}</Next>
        </Section>

        <Section id="clear" title={w.clear.h}>
          <p>{w.clear.text}</p>
          <Steps className="guide__steps" items={steps(w.clear.steps)} />
          <p className="sec__note">{w.clear.note}</p>
        </Section>

        <Section id="live" title={w.live.h}>
          <p>{w.live.text}</p>
          <Spec rows={rows(w.live.facts)} />
          <Next to="/obd2#readings">{w.live.link}</Next>
        </Section>

        <Section id="drive" title={w.drive.h}>
          {w.drive.texts.map((t) => <p key={t}>{t}</p>)}
        </Section>

        <Section id="ask" title={w.ask.h}>
          <p>{w.ask.text}</p>
          <Steps className="guide__steps" items={steps(w.ask.steps)} />
          {has(w.ask.details) ? <p className="sec__note">{w.ask.details}</p> : null}
        </Section>

        <Section id="service" title={w.service.h}>
          <p>{w.service.text}</p>
          <Spec rows={rows(w.service.facts)} />
        </Section>

        <Section id="trouble" title={w.trouble.h}>
          <div className="trouble">
            {w.trouble.items.filter((it) => has(it.q) && has(it.a)).map((it) => (
              <div className="trouble__item" id={`trouble-${it.id}`} key={it.id}>
                <h3 className="t-sub trouble__q">{it.q}</h3>
                <Text as="p" className="trouble__a" text={it.a} />
                {it.link && TROUBLE_LINKS[it.id] ? (
                  <p>
                    <Link className="link link--standalone" to={TROUBLE_LINKS[it.id]}>{it.link}</Link>
                  </p>
                ) : null}
              </div>
            ))}
          </div>
          <Next to="/support">{w.trouble.link}</Next>
        </Section>

        <Section id="care" title={w.care.h}>
          <Rows className="guide__rows">
            {w.care.items.map((t) => <Row key={t} text>{t}</Row>)}
          </Rows>
        </Section>

        <Section id="safety" title={w.safety.h}>
          <Rows className="guide__rows">
            {w.safety.items.map((t) => <Row key={t} text>{t}</Row>)}
          </Rows>
        </Section>
      </div>
    </div>
  );
}
