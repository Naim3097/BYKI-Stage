// /app and /ms/app: the BYKI app, "the App showcase" (03b §6.5; 02 §12; 06 §3.6; the visual pass of 31 December,
// DIRECTION 1.1 to 1.5). Owner: PRODUCT. Contract: docs/revamp/build/contracts.md. One H1; the page imports its
// own CSS.
//
// Order (03b §6.5, 03 §1.4): the head; Try the app without an adapter (#sample, while the provisional fact
// app.sample is set); the tour, one section per feature in the order you use the app (#check, #results, #codes,
// #live, #drive, #ask, #service, #language, #privacy); the specifications (#specifications) and the scope
// (#scope) on paper; the store band once a store link is set; the phone's next-action bar.
// - Surfaces (rules T1 to T3): the head and the tour share the stage, so no phone ever stands over two surfaces;
//   #specifications starts with the long ramp from the stage (data-from="stage"); #scope continues the paper.
//   At most two changes between dark and light: stage to paper, and paper to the band once a store link is set.
// - One phone family (rule P): PhoneFrame, front-on, never tilted, never under a card.
// - The head's picture (the owner, 31 December 2026 about 23:50: "change asset on App page hero section with this",
//   "Please consider mobile view optimisation as well"): his image of a phone showing Check Results in front of the
//   lit K arrow (assets-src/app/app-hero.json), the page's LCP picture. It stands above the tour: beside the words
//   from 768 px, under them on phones, at its own proportions. His image, so it is not a PhoneFrame.
//   From 1024 px the tour below the head is one composition: a single phone (lg) beside the features, from the
//   first feature to the end of the tour, sticky under the header. It opens on results-open, the head's
//   screen, and changes screen at once (no transition) as each feature with a screen reaches the middle of the
//   view; rows without a screen of their own leave it as it is. It is aria-hidden: each feature's figure names
//   its screens in place (visually hidden from 1024 px), so assistive technology hears each screen once. Server
//   render and no script: results-open.
//   Below 1024 px: the head's picture, then one phone per feature in the tour (the owner's item 7, 1 January 2027:
//   "ensure each feature has its own clear explanation and visual representation"): #check, #results, #codes, #live,
//   #drive, #ask and #service, each between its feature's lines and its facts, so the phone belongs to its own heading.
//   Each of those five also says why it is useful (words.why) under what it does. The #results pair and the #language screen are not shown
//   there (results and results-open repeat the head's screen, and the other language's results screen is the same
//   composition again); they stay in the page for the desktop phone and for assistive technology from 1024 px.
// - The screens (ruling C23; the owner's item 7): eighteen design images, checking, results, results-open, code,
//   live, reading, drive, ask and service in each language (code, live, reading and drive cleaned on 1 January
//   2027: no "Live" pill, no Freeze Frame row, no unbacked count; assets-src/app/*.json), each with the alt prefix "Design image of the BYKI app: " from the words. The Languages row's screen is the
//   other language's results screen (06 §3.6).
// - Type (rule Y): the H1 in the display role, each feature's name an H2 in the head role, its one line in the
//   lead role, the facts as the spec sheet's rows, captions in the note role.
// - R1+ word cuts (plan §4.3): each feature is its name, one line and its facts (no paragraph); the specifications
//   have no lead; the demo is in the head and at the end of #scope, both only while the owner's Demo switch is on
//   (src/lib/demo.js; off since 1 January 2027, so neither action row renders).
// - #tests is not rendered: IM Readiness and Freeze Frame are claimed nowhere (brief gate 8). The alias sends
//   /app#tests to /obd2#tests while they are gated, and /app#history to #service (03 §3.2; ruling C7).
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
import { demoOn } from '../lib/demo.js';
import checkingEn from '../assets/img/app/screen-checking.js';
import resultsEn from '../assets/img/app/screen-results.js';
import resultsOpenEn from '../assets/img/app/screen-results-open.js';
import serviceEn from '../assets/img/app/screen-service.js';
import checkingMs from '../assets/img/app/screen-ms-checking.js';
import resultsMs from '../assets/img/app/screen-ms-results.js';
import resultsOpenMs from '../assets/img/app/screen-ms-results-open.js';
import serviceMs from '../assets/img/app/screen-ms-service.js';
import codeEn from '../assets/img/app/screen-code.js';
import liveEn from '../assets/img/app/screen-live.js';
import readingEn from '../assets/img/app/screen-reading.js';
import driveEn from '../assets/img/app/screen-drive.js';
import askEn from '../assets/img/app/screen-ask.js';
import codeMs from '../assets/img/app/screen-ms-code.js';
import liveMs from '../assets/img/app/screen-ms-live.js';
import readingMs from '../assets/img/app/screen-ms-reading.js';
import driveMs from '../assets/img/app/screen-ms-drive.js';
import askMs from '../assets/img/app/screen-ms-ask.js';
import appHero from '../assets/img/app/app-hero.js';

/** Old fragments this page still answers to (03 §3.2; ruling C7). #tests returns here once Q8 confirms the feature. */
export const aliases = { history: '/app#service', tests: '/obd2#tests' };

/** The screens by language. `other` is the other language's results screen, for the Languages row. */
const SCREENS = {
  en: { checking: checkingEn, results: resultsEn, 'results-open': resultsOpenEn, code: codeEn, live: liveEn, reading: readingEn, drive: driveEn, ask: askEn, service: serviceEn, other: resultsMs },
  ms: { checking: checkingMs, results: resultsMs, 'results-open': resultsOpenMs, code: codeMs, live: liveMs, reading: readingMs, drive: driveMs, ask: askMs, service: serviceMs, other: resultsEn },
};

/** The desktop phone's screens. The first is the head's: it shows before any feature reaches the middle of the view. */
const FIRST = 'results-open';
const STACK = ['results-open', 'checking', 'results', 'code', 'live', 'reading', 'drive', 'ask', 'service', 'other'];

/**
 * Rendered widths (app.css). The head's phone below 1024 px: min(64vw, 17.5rem); a feature's phone below 1024 px:
 * min(56vw, 15rem). From 1024 px the figures are visually hidden (1 px), and the desktop phone is at most 20rem.
 */
const HEAD_SIZES = '(min-width: 48rem) min(44vw, 40rem), min(calc(100vw - 2.5rem), 26rem)'; // the head's picture: half the content from 768 px, at most 40rem; on phones the content width, at most 26rem
const SHOT_SIZES = '(min-width: 64rem) 1px, min(56vw, 240px)';
const TOUR_SIZES = '320px';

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

/**
 * A feature's screens in the one phone frame, with the design-image note. `seen`: shown below 1024 px (one phone);
 * otherwise only the desktop phone and assistive technology show it (app.css .shot--quiet).
 */
function Shot({ items, caption, seen }) {
  return (
    <figure className={seen ? 'shot' : 'shot shot--quiet'}>
      <div className="shot__phones">
        {items.map(({ image, alt }) => <PhoneFrame key={alt} screen={image} alt={alt} size="md" sizes={SHOT_SIZES} />)}
      </div>
      {caption ? <figcaption className="pic__cap shot__cap">{caption}</figcaption> : null}
    </figure>
  );
}

/**
 * One feature of the tour: its name in the app, what it is (R1+: no paragraph), its screen (if it has one; seen
 * below 1024 px, between the line and the facts, so it belongs to its own heading), then its facts.
 */
function Feature({ id, screen, shot, words, children }) {
  return (
    <section id={id} className="feat" aria-labelledby={`${id}-h`} data-screen={screen}>
      <h2 className="t-head" id={`${id}-h`}>{words.title}</h2>
      {words.lead ? <Text as="p" className="feat__lead t-lead" text={words.lead} /> : null}
      {words.why ? <Text as="p" className="feat__why" text={words.why} /> : null}
      {shot}
      {children}
    </section>
  );
}

/**
 * The screen of the last [data-screen] row whose top has reached the middle of the view, from 1024 px only.
 * Server render and first client render: the head's screen (07 §4.8).
 */
function useActiveScreen() {
  const [active, setActive] = useState(FIRST);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    let frame = 0;
    let on = false;
    const pick = () => {
      frame = 0;
      const line = window.innerHeight * 0.5;
      let key = FIRST;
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

/**
 * The desktop phone (1024 px and up): PhoneFrame's frame (showcase.css) holding every screen of the tour stacked,
 * the active one visible. aria-hidden: the figures in the words name the same screens in place.
 */
function TourPhone({ screens, caption }) {
  const active = useActiveScreen();
  return (
    <div className="tour__phone" aria-hidden="true">
      <div className="tour__stick">
        <div className="pf pf--lg tour__pf">
          <div className="pf__body">
            <div className="pf__screen tour__stack">
              {STACK.map((key) => (
                <Picture
                  key={key}
                  image={screens[key]}
                  alt=""
                  sizes={TOUR_SIZES}
                  className={key === active ? 'tour__screen tour__screen--on' : 'tour__screen'}
                />
              ))}
            </div>
          </div>
        </div>
        {caption ? <p className="pic__cap tour__cap">{caption}</p> : null}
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
    code: w.screens.code,
    live: w.screens.live,
    reading: w.screens.reading,
    drive: w.screens.drive,
    ask: w.screens.ask,
    service: w.screens.service,
    other: w.screens.other,
  };
  const shot = (seen, ...keys) => (
    <Shot seen={seen} items={keys.map((k) => ({ image: screens[k], alt: alt[k] }))} />
  );
  const more = (to, label) => <p className="feat__more"><Link className="link link--standalone" to={to}>{label}</Link></p>;

  return (
    <>
      <div className="tour">
        <div className="wrap">
          <div className="app-head">
            <div className="app-head__words">
              <h1 className="t-display app-head__h">{w.head.title}</h1>
              <Text as="p" className="app-head__lead t-lead" text={w.head.lead} />
              <StoreLinks lang={lang} words={w.stores} className="app-head__stores">
                <p className="app-head__soon">{w.head.soon} <Text text={w.head.updates} /></p>
              </StoreLinks>
              {/* The iPhone tester call (the owner, 1 January 2027, item 11), while the App Store link is not set. */}
              {!site.appStore && w.head.ios ? (
                <div className="app-head__ios">
                  <p className="app-head__ios-text">{w.head.ios.text}</p>
                  <Actions>
                    <ButtonLink to="/iphone" variant="secondary">{w.head.ios.action}</ButtonLink>
                  </Actions>
                </div>
              ) : null}
              {demoOn() ? (
                <Actions className="app-head__actions">
                  <ButtonLink to="/demo" variant="secondary">{s.actions.demo}</ButtonLink>
                </Actions>
              ) : null}
            </div>
            <Picture className="app-head__fig" imgClassName="app-head__img" image={appHero} alt={w.head.alt} sizes={HEAD_SIZES} priority />
          </div>
          <div className="grid tour__grid">
            <div className="tour__main">
              {w.sample.gate ? (
                <section id="sample" className="feat feat--sample" aria-labelledby="sample-h">
                  <h2 className="t-head" id="sample-h">{w.sample.title}</h2>
                  <Text as="p" className="feat__lead t-lead" text={w.sample.text} />
                </section>
              ) : null}

              <Feature id="check" screen="checking" shot={shot(true, 'checking')} words={w.check}>
                <Facts list={w.check.facts} />
              </Feature>

              <Feature id="results" screen="results" shot={shot(true, 'results')} words={w.results}>
                <div data-screen="results-open">
                  <Facts list={w.results.facts} label={(f, i) => <Status tone={TONES[i]}>{f.k}</Status>} />
                </div>
              </Feature>

              <Feature id="codes" screen="code" shot={shot(true, 'code')} words={w.codes}>
                <Facts list={w.codes.facts} />
                {w.codes.limit ? <Limit className="feat__limit">{w.codes.limit}</Limit> : null}
                {more('/obd2#codes', w.codes.link)}
              </Feature>

              <Feature id="live" screen="live" shot={shot(true, 'live')} words={w.live}>
                <div data-screen="reading">
                  <Facts list={w.live.facts} />
                  {shot(false, 'reading')}
                </div>
              </Feature>

              <Feature id="drive" screen="drive" shot={shot(true, 'drive')} words={w.drive}>
                <Facts list={w.drive.facts} />
                <Limit className="feat__limit">{w.drive.note}</Limit>
              </Feature>

              <Feature id="ask" screen="ask" shot={shot(true, 'ask')} words={w.ask}>
                <Facts list={w.ask.facts} />
              </Feature>

              <Feature id="service" screen="service" shot={shot(true, 'service')} words={w.service}>
                <Facts list={w.service.facts} />
              </Feature>

              <Feature id="language" screen="other" shot={shot(false, 'other')} words={w.language}>
                <Facts list={w.language.facts} />
              </Feature>

              <Feature id="privacy" words={w.privacy}>
                <Facts list={w.privacy.facts} />
                {isPublished('privacy') ? more('/privacy#app', w.privacy.link) : null}
              </Feature>
            </div>

            <TourPhone screens={screens} />
          </div>
        </div>
      </div>

      <Chapter id="specifications" surface="paper" data-from="stage" labelledBy="specifications-h">
        <div className="app-col">
          <h2 className="t-head" id="specifications-h">{w.spec.title}</h2>
          <Spec className="app-col__spec" rows={w.spec.rows.map((r, i) => ({ id: i, k: r.k, v: value(r.v), note: rich(r.note) }))} />
          <Actions className="app-col__actions">
            <ButtonLink to="/compatibility">{s.actions.compatibility}</ButtonLink>
          </Actions>
        </div>
      </Chapter>

      <Chapter id="scope" surface="paper" take end labelledBy="scope-h">
        <h2 className="t-head" id="scope-h">{w.scope.title}</h2>
        <Ledger
          className="scope"
          a={(
            <>
              <h3 className="t-sub scope__h" id="scope-yes">{w.scope.yesTitle}</h3>
              <Rows labelledBy="scope-yes">
                {w.scope.yes.map((t, i) => (t ? <DotRow key={i} tone="ok">{t}</DotRow> : null))}
              </Rows>
            </>
          )}
          b={(
            <>
              <h3 className="t-sub scope__h" id="scope-no">{w.scope.noTitle}</h3>
              <Rows labelledBy="scope-no">
                {w.scope.no.map((t, i) => (t ? <DotRow key={i} tone="none">{t}</DotRow> : null))}
              </Rows>
            </>
          )}
        />
        {demoOn() ? (
          <Actions className="scope__end">
            <ButtonLink to="/demo" variant="secondary">{s.actions.demo}</ButtonLink>
          </Actions>
        ) : null}
      </Chapter>

      {/* The store band once a store link is set: the page's second (and last) change between light and dark,
          entered by the long ramp from #scope's paper (data-from, rule T3). */}
      {site.appStore || site.playStore ? (
        <Band line={w.band.line} id="get-app" data-from="paper">
          <Text as="p" text={w.band.text} />
          <StoreLinks lang={lang} words={w.stores} className="app-band__stores" />
        </Band>
      ) : null}

      <NextBar />
    </>
  );
}
