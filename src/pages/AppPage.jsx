// /app and /ms/app: the BYKI app, "The tour" (03b §6.5; 02 §12; 06 §3.6). Owner: the app page builder.
// Contract: docs/revamp/build/contracts.md. One H1; the page imports its own CSS.
//
// Order (03b §6.5, 03 §1.4): the head; Try the app without an adapter (#sample, while the provisional fact
// app.sample is set); the tour, one section per feature in the order you use the app (#check, #results, #codes,
// #live, #drive, #ask, #service, #language, #privacy); the specifications (#specifications) and the scope
// (#scope) on paper; the store band once a store link is set; the phone's next-action bar.
// - The head (R1+, plan §4.3): the H1, one line, the store links, the demo, and one PhoneFrame (SYS) with
//   results-open and the app.screens note as its caption: under the words on phones and tablets, in columns 8 to 12
//   from 1024 px. The tour's sticky phone starts below the head, with the tour.
// - R1+ word cuts (plan §4.3, toward 480 words): each feature is its name, one line and its facts (no paragraph),
//   the specifications have no lead, and the head's user-guide link and #check's demo link went (the demo stays in
//   the head and at the end of #scope).
// - #tests is not rendered: IM Readiness and Freeze Frame are claimed nowhere (brief gate 8). The alias sends
//   /app#tests to /obd2#tests while they are gated, and /app#history to #service (03 §3.2; ruling C7).
// - The screens (ruling C23): eight design images, results, results-open, service and checking in each language,
//   in a neutral CSS frame (no brand, no iPhone shape), each with the caption app.screens and the alt prefix
//   "Design image of the BYKI app: ". The Languages row shows the other language's results screen (06 §3.6).
// - Phones and tablets (02 §12.3): each row with a screen shows it above the row; no sticky phone.
//   From 1024 px: one phone, sticky beside the rows; its screen changes at once, with no
//   transition, as a row with a screen reaches the middle of the view. Rows without a screen of their own leave
//   the phone as it is. The per-row figures stay in the page for assistive technology, visually hidden, and the
//   sticky phone, which repeats them, is aria-hidden. Server render and no script: the first screen.
// - One primary per view (03 §2.3): "Try the demo" is the secondary action (03 §2.2, D27), so the header's
//   "Check compatibility" is the head's one green.
// - The stores (R1.1; rulings C37, C55; contracts 14.2): StoreLinks shows the App Store badge once site.appStore is
//   set and the Google Play link once site.playStore is set, each on its own. While neither is set it shows ruling
//   C55's store line with its Community action instead, so "coming" never names a store whose link is set.
// - Until the store opens (ruling C29) nothing here sells: /adapter is linked for information only.
// - Motion: none (02 §12.2).
import '../styles/pages/app.css';
import { useEffect, useState } from 'react';
import { Chapter, Ledger } from '../components/Sections.jsx';
import { Rows, DotRow, Limit, Status } from '../components/Rows.jsx';
import { Spec } from '../components/Spec.jsx';
import { Actions, ButtonLink } from '../components/Button.jsx';
import { NextBar } from '../components/Bars.jsx';
import { Band } from '../components/Band.jsx';
import { Picture } from '../components/Picture.jsx';
import { Text } from '../components/Text.jsx';
import { Link } from '../components/Link.jsx';
import { StoreLinks } from '../components/StoreLinks.jsx';
import { PhoneFrame } from '../components/PhoneFrame.jsx';
import { isPublished } from '../routes.js';
import { site } from '../site.config.js';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import checkingEn from '../assets/img/app/screen-checking.js';
import resultsEn from '../assets/img/app/screen-results.js';
import resultsOpenEn from '../assets/img/app/screen-results-open.js';
import serviceEn from '../assets/img/app/screen-service.js';
import checkingMs from '../assets/img/app/screen-ms-checking.js';
import resultsMs from '../assets/img/app/screen-ms-results.js';
import resultsOpenMs from '../assets/img/app/screen-ms-results-open.js';
import serviceMs from '../assets/img/app/screen-ms-service.js';

/** Old fragments this page still answers to (03 §3.2; ruling C7). #tests returns here once Q8 confirms the feature. */
export const aliases = { history: '/app#service', tests: '/obd2#tests' };

/** The screens by language. `other` is the other language's results screen, for the Languages row. */
const SCREENS = {
  en: { checking: checkingEn, results: resultsEn, 'results-open': resultsOpenEn, service: serviceEn, other: resultsMs },
  ms: { checking: checkingMs, results: resultsMs, 'results-open': resultsOpenMs, service: serviceMs, other: resultsEn },
};

/** The sticky phone's screens, in the order the rows reach them. The first one shows before any row does. */
const ORDER = ['checking', 'results', 'results-open', 'service', 'other'];

/**
 * Rendered widths (06 §3.6). From 1024 px every screen is the sticky phone's 300 px, so a visually hidden row
 * figure picks the same file as the phone. Below: one screen at min(86vw, 360px); the results pair at half of
 * min(100%, 576px) each from 768 px, and stacked at one screen's width on phones.
 */
const SIZES = '(min-width: 1024px) 300px, (min-width: 419px) 360px, 86vw';
const PAIR_SIZES = '(min-width: 1024px) 300px, (min-width: 768px) 282px, (min-width: 419px) 360px, 86vw';

/** The results statuses, in the words' order: a dot plus the word (02 §9.7). */
const TONES = ['ok', 'warn', 'none'];

/** A words line that may hold a link or **strong**, or null when its fact is empty. */
const rich = (text) => (text ? <Text text={text} /> : null);

/** A spec value that is one site link and nothing else stands alone: no underline at rest (ruling C28). */
const LONE = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/;
const value = (text) => {
  const m = text && LONE.exec(text);
  return m ? <Link className="link link--standalone" to={m[2]}>{m[1]}</Link> : rich(text);
};

/** Label and value rows; a row whose value is empty is left out (ruling C10). */
function Facts({ list, label }) {
  return (
    <Spec
      className="feat__facts"
      rows={list.map((f, i) => ({ id: i, k: label ? label(f, i) : f.k, v: rich(f.v), note: rich(f.note) }))}
    />
  );
}

/** A row's screens in the neutral frame, with the design-image caption (shown above the row below 1024 px). */
function Shot({ items, caption }) {
  const pair = items.length > 1;
  return (
    <figure className={pair ? 'shot shot--pair pic' : 'shot pic'}>
      <div className="shot__screens">
        {items.map(({ image, alt }) => (
          <div className="phone" key={alt}>
            <Picture image={image} alt={alt} sizes={pair ? PAIR_SIZES : SIZES} imgClassName="phone__img" />
          </div>
        ))}
      </div>
      {caption ? <figcaption className="pic__cap">{caption}</figcaption> : null}
    </figure>
  );
}

/** One feature of the tour: its screen (if it has one), its name in the app and what it is (R1+: no paragraph). */
function Feature({ id, screen, shot, words, children }) {
  return (
    <section id={id} className="feat" aria-labelledby={`${id}-h`} data-screen={screen}>
      {shot}
      <h2 id={`${id}-h`}>{words.title}</h2>
      <Text as="p" className="feat__lead t-lead" text={words.lead} />
      {children}
    </section>
  );
}

/**
 * The screen of the last [data-screen] row whose top has reached the middle of the view, from 1024 px only.
 * Server render and first client render: the first screen (07 §4.8).
 */
function useActiveScreen() {
  const [active, setActive] = useState(ORDER[0]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    let frame = 0;
    let on = false;
    const pick = () => {
      frame = 0;
      const line = window.innerHeight * 0.5;
      let key = ORDER[0];
      document.querySelectorAll('#main [data-screen]').forEach((el) => {
        if (el.getBoundingClientRect().top <= line) key = el.getAttribute('data-screen');
      });
      setActive(key);
    };
    const soon = () => { if (!frame) frame = window.requestAnimationFrame(pick); };
    const start = () => {
      if (on) return;
      on = true;
      window.addEventListener('scroll', soon, { passive: true });
      window.addEventListener('resize', soon, { passive: true });
      soon();
    };
    const stop = () => {
      if (!on) return;
      on = false;
      window.removeEventListener('scroll', soon);
      window.removeEventListener('resize', soon);
    };
    const onWidth = () => (desktop.matches ? start() : stop());
    onWidth();
    desktop.addEventListener('change', onWidth);
    return () => {
      stop();
      desktop.removeEventListener('change', onWidth);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  return active;
}

/** The sticky phone (1024 px and up): every screen stacked, the active one visible. It repeats the row figures. */
function TourPhone({ screens, caption }) {
  const active = useActiveScreen();
  return (
    <div className="tour__phone" aria-hidden="true">
      <div className="tour__stick">
        <div className="tour__frame">
          <div className="phone">
            <div className="phone__stack">
              {ORDER.map((key) => (
                <Picture
                  key={key}
                  image={screens[key]}
                  alt=""
                  sizes="300px"
                  className={key === active ? 'phone__screen phone__screen--on' : 'phone__screen'}
                  imgClassName="phone__img"
                />
              ))}
            </div>
          </div>
          {caption ? <p className="pic__cap tour__cap">{caption}</p> : null}
        </div>
      </div>
    </div>
  );
}

export default function AppPage() {
  const { lang } = usePage();
  const w = useWords('app');
  const s = useWords('site');
  const screens = SCREENS[lang] ?? SCREENS.en;
  const alt = {
    checking: w.screens.checking,
    results: w.screens.results,
    'results-open': w.screens.resultsOpen,
    service: w.screens.service,
    other: w.screens.other,
  };
  const shot = (...keys) => <Shot items={keys.map((k) => ({ image: screens[k], alt: alt[k] }))} caption={w.screens.caption} />;
  const more = (to, label) => <p className="feat__more"><Link className="link link--standalone" to={to}>{label}</Link></p>;

  return (
    <>
      <div className="tour">
        <div className="wrap">
          <div className="grid app-top">
            <div className="app-head">
              <h1>{w.head.title}</h1>
              <Text as="p" className="app-head__lead t-lead" text={w.head.lead} />
              <StoreLinks lang={lang} words={w.stores} className="app-head__stores">
                <p className="app-head__soon">{w.head.soon} <Text text={w.head.updates} /></p>
              </StoreLinks>
              <Actions className="app-head__actions">
                <ButtonLink to="/demo" variant="secondary">{s.actions.demo}</ButtonLink>
              </Actions>
            </div>
            <figure className="app-head__fig">
              <PhoneFrame screen={screens['results-open']} alt={alt['results-open']} tilt={-8} size="lg" eager />
              <figcaption className="pic__cap">{w.screens.caption}</figcaption>
            </figure>
          </div>
          <div className="grid tour__grid">
            <div className="tour__main">
              {w.sample.gate ? (
                <section id="sample" className="feat" aria-labelledby="sample-h">
                  <h2 id="sample-h">{w.sample.title}</h2>
                  <Text as="p" className="feat__text" text={w.sample.text} />
                </section>
              ) : null}

              <Feature id="check" screen="checking" shot={shot('checking')} words={w.check}>
                <Facts list={w.check.facts} />
              </Feature>

              <Feature id="results" screen="results" shot={shot('results', 'results-open')} words={w.results}>
                <div data-screen="results-open">
                  <Facts list={w.results.facts} label={(f, i) => <Status tone={TONES[i]}>{f.k}</Status>} />
                </div>
              </Feature>

              <Feature id="codes" words={w.codes}>
                <Facts list={w.codes.facts} />
                {w.codes.limit ? <Limit className="feat__limit">{w.codes.limit}</Limit> : null}
                {more('/obd2#codes', w.codes.link)}
              </Feature>

              <Feature id="live" words={w.live}>
                <Facts list={w.live.facts} />
              </Feature>

              <Feature id="drive" words={w.drive}>
                <Facts list={w.drive.facts} />
                <Limit className="feat__limit">{w.drive.note}</Limit>
              </Feature>

              <Feature id="ask" words={w.ask}>
                <Facts list={w.ask.facts} />
              </Feature>

              <Feature id="service" screen="service" shot={shot('service')} words={w.service}>
                <Facts list={w.service.facts} />
              </Feature>

              <Feature id="language" screen="other" shot={shot('other')} words={w.language}>
                <Facts list={w.language.facts} />
              </Feature>

              <Feature id="privacy" words={w.privacy}>
                <Facts list={w.privacy.facts} />
                {isPublished('privacy') ? more('/privacy#app', w.privacy.link) : null}
              </Feature>
            </div>

            <TourPhone screens={screens} caption={w.screens.caption} />
          </div>
        </div>
      </div>

      <Chapter id="specifications" surface="paper" labelledBy="specifications-h">
        <div className="app-col">
          <h2 id="specifications-h">{w.spec.title}</h2>
          <Spec className="app-col__spec" rows={w.spec.rows.map((r, i) => ({ id: i, k: r.k, v: value(r.v), note: rich(r.note) }))} />
          <Actions className="app-col__actions">
            <ButtonLink to="/compatibility">{s.actions.compatibility}</ButtonLink>
          </Actions>
        </div>
      </Chapter>

      <Chapter id="scope" surface="paper" take end labelledBy="scope-h">
        <h2 id="scope-h">{w.scope.title}</h2>
        <Ledger
          className="scope"
          a={(
            <>
              <h3 className="sec__sub" id="scope-yes">{w.scope.yesTitle}</h3>
              <Rows labelledBy="scope-yes">
                {w.scope.yes.map((t, i) => (t ? <DotRow key={i} tone="ok">{t}</DotRow> : null))}
              </Rows>
            </>
          )}
          b={(
            <>
              <h3 className="sec__sub" id="scope-no">{w.scope.noTitle}</h3>
              <Rows labelledBy="scope-no">
                {w.scope.no.map((t, i) => (t ? <DotRow key={i} tone="none">{t}</DotRow> : null))}
              </Rows>
            </>
          )}
        />
        <Actions className="scope__end">
          <ButtonLink to="/demo" variant="secondary">{s.actions.demo}</ButtonLink>
        </Actions>
      </Chapter>

      {site.appStore || site.playStore ? (
        <Band line={w.band.line} id="get-app">
          <Text as="p" text={w.band.text} />
          <StoreLinks lang={lang} words={w.stores} className="app-band__stores" />
        </Band>
      ) : null}

      <NextBar />
    </>
  );
}
