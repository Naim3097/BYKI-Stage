// /how-it-works and /ms/how-it-works: how a reading travels from the engine computer to plain words, and where
// it stops. "The diagram" (03b §6.6; 02 §12.2, §12.3). Owner: the how-it-works page builder.
//
// Sections, with the anchors of 03 §1.4: the head (H1, lead, "On this page"), #path (the path diagram),
// #port (the port drawing with pins 4, 5 and 16, M2, the checker; then the link to the phone), #check (what the
// app does: a fan of three design screens with the three callouts), what BYKI reads (the four systems as hairline
// rows), #results (the three statuses, the coolant ruler with M8, why a result can say Not checked), #data (what
// stays on the phone), #limits (the "not read" ledger in big words) and the end (the demo and About OBD2), then
// the phone's next-action bar.
// - R1+ (plan 4.5; art direction 16 §3.3, §4.3): stage for the head, the path and the adapter; paper from #check
//   on. No band, no buy module (03 §4.8): the header and the bar keep "Check compatibility".
// - The link (Concept B, "The voice"): K1 (device.image, read-only), a CSS crop of the existing signal waves
//   (06 §3.5 W1) as the Bluetooth link, and a PhoneFrame with the checking screen; "Works with
//   {fact:app.platforms}." under the phone and the app.screens note as the caption. Phones: K1, the waves, the
//   phone, stacked. The words stand between the lit pins of #port and K1 (ruling C22).
// - #check (P3): checking, results and results-open in perspective, left to right in time, one callout under
//   each, the note once. The raised phone crosses the stage's lower edge by 56 px (C59). Below 768 px a P2 pair
//   (results in front, results-open behind; checking is the link's screen just above) with the callouts under
//   it. The sedan left this page (it stays the Compatibility hero).
// - Screens (ruling C23): only checking, results and results-open, the ms- twins on Malay pages, alt text with
//   C23's prefix, every picture lazy. The first view has no picture.
// - "On this page" is at the top on phones; from 1024 px it is a sticky row under the header on the raised
//   surface, so it reads over the stage and over paper (03 §2.6). It carries .chapbar so the shared focus
//   clearing (src/lib/focusClear.js) keeps keyboard focus clear of it.
// - A line whose fact is empty is left out (Text renders nothing for null); the ruler shows only with its range.
import '../styles/pages/how-it-works.css';
import { Chapter, Take, Ledger, PageHead } from '../components/Sections.jsx';
import { OnThisPage } from '../components/Chapters.jsx';
import { Connector } from '../components/Connector.jsx';
import { Rows, Row, DotRow, Limit, Status } from '../components/Rows.jsx';
import { Picture } from '../components/Picture.jsx';
import { PhoneFrame } from '../components/PhoneFrame.jsx';
import { Actions, ButtonLink } from '../components/Button.jsx';
import { NextBar } from '../components/Bars.jsx';
import { Text } from '../components/Text.jsx';
import { Link } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { isPublished } from '../routes.js';
import { device } from '../data/media.js';
import waves from '../assets/img/how-it-works/waves.js';
import checkingEn from '../assets/img/app/screen-checking.js';
import resultsEn from '../assets/img/app/screen-results.js';
import resultsOpenEn from '../assets/img/app/screen-results-open.js';
import checkingMs from '../assets/img/app/screen-ms-checking.js';
import resultsMs from '../assets/img/app/screen-ms-results.js';
import resultsOpenMs from '../assets/img/app/screen-ms-results-open.js';
import { Ruler } from './how-it-works/Ruler.jsx';

/** The screens by language, in time order: checking, results, results-open. */
const SHOTS = { en: [checkingEn, resultsEn, resultsOpenEn], ms: [checkingMs, resultsMs, resultsOpenMs] };
/** The fan's turns: the outer phones face the middle one. The phones keep PhoneFrame's default sizes (md, 210px). */
const TILTS = [-14, 0, 14];
/** Label and value rows ({ k, v }) as hairline rows; a row whose fact is empty (null) is left out. R1+: Row, not
 * Spec, so the page loads no Spec chunk (C50). */
const KeyRows = ({ rows, className }) => (
  <Rows className={className}>{rows.filter((r) => r.v).map((r) => <Row key={r.k} title={r.k} desc={r.v} />)}</Rows>
);
/** The app's dots (04 §4): green for Normal, red for Needs a look, a hollow ring for Not checked. */
const TONES = ['ok', 'bad', 'none'];

export default function HowItWorks() {
  const w = useWords('how-it-works');
  const s = useWords('site');
  const { lang } = usePage();
  const shots = SHOTS[lang] ?? SHOTS.en;
  const alts = [w.screens.checking, w.screens.results, w.screens.resultsOpen];
  const steps = w.path.steps;
  const ruler = w.results.ruler;
  // The three statuses and "where, not which part": beside the ruler, or alone if its range is not set.
  const states = (
    <>
      <Rows labelledBy="results-h">
        {w.results.states.map((st, i) => (st.text ? (
          <Row key={st.word} title={<Status tone={TONES[i]}>{st.word}</Status>} desc={st.text} />
        ) : null))}
      </Rows>
      {w.results.limit ? <Limit className="hiw-codes">{w.results.limit}</Limit> : null}
    </>
  );
  const note = w.screens.note ? <figcaption className="hiw-note">{w.screens.note}</figcaption> : null;

  return (
    <>
      <PageHead title={w.head.title} lead={w.head.lead} />
      <OnThisPage className="hiw-nav chapbar raised" items={w.nav} label={s.chrome.onThisPage} />

      {/* The path: six stations on one line, the last one resolved. */}
      <Chapter id="path" surface="stage" labelledBy="path-h">
        <h2 className="t-head" id="path-h">{w.path.title}</h2>
        <figure className="path sec__body">
          <ol className="path__list" role="list">
            {steps.map((st, i) => (
              <li key={st.title} className={i === steps.length - 1 ? 'path__step path__step--end' : 'path__step'}>
                <span className="path__node" aria-hidden="true" />
                <p className="path__title">{st.title}</p>
                <Text as="p" className="path__text" text={st.text} />
              </li>
            ))}
          </ol>
          <figcaption className="path__cap">{w.path.caption}</figcaption>
        </figure>
      </Chapter>

      {/* The adapter: power from pin 16 and the question in OBD2; then the answer travelling to the phone. */}
      <Chapter id="port" surface="stage" end labelledBy="port-h" className="hiw-adapter">
        <Take middle proof={<Connector className="hiw-port" title={w.port.drawing} caption={w.port.caption} />}>
          <h2 className="t-head" id="port-h">{w.port.title}</h2>
          <Text as="p" className="t-lead" text={w.port.text} />
          <Actions>
            <ButtonLink to="/compatibility">{s.actions.compatibility}</ButtonLink>
            <Link className="link link--standalone" to="/obd2#socket">{w.port.more}</Link>
          </Actions>
        </Take>
        <div className="hiw-link">
          <div className="hiw-link__words flow">
            <h3 className="t-sub">{w.link.title}</h3>
            <Text as="p" className="u-t2" text={w.link.text} />
          </div>
          <figure className="voice">
            <Picture image={device.image} alt={device.alt[lang] ?? device.alt.en} sizes="(min-width: 64rem) 26rem, 17.5rem" className="voice__k1" />
            <Picture image={waves} alt="" sizes="(min-width: 64rem) 50vw, 100vw" className="voice__waves" />
            <div className="voice__phone">
              <PhoneFrame screen={shots[0]} alt={alts[0]} tilt={-8} />
              {w.link.works ? <p className="voice__works">{w.link.works}</p> : null}
            </div>
            {note}
          </figure>
        </div>
      </Chapter>

      {/* The app: three screens in time order, one callout under each, on paper. */}
      <Chapter id="check" surface="paper" labelledBy="check-h" className="hiw-checks">
        <Take
          className="hiw-check"
          proof={(
            <figure className="fan">
              <div className="fan__phones">
                {shots.map((img, i) => (
                  <PhoneFrame key={alts[i]} className={`fan__p fan__p--${i + 1}`} screen={img} alt={alts[i]} tilt={TILTS[i]} />
                ))}
              </div>
              <ol className="fan__calls" role="list">
                {w.check.calls.map((c) => <li key={c}>{c}</li>)}
              </ol>
              {note}
            </figure>
          )}
        >
          <h2 className="t-head" id="check-h">{w.check.title}</h2>
          <Text as="p" className="t-lead" text={w.check.text} />
        </Take>
      </Chapter>

      {/* Plain words from here: the "What BYKI reads" ledger, hairline rows (02 §5). */}
      <Chapter surface="paper" labelledBy="reads-h" className="hiw-reads">
        <Ledger
          a={(
            <div className="flow">
              <h3 className="t-head" id="reads-h">{w.check.reads}</h3>
              <Text as="p" className="t-lead" text={w.check.covers} />
            </div>
          )}
          b={(
            <Rows labelledBy="reads-h">
              {w.check.rows.map((r) => <Row key={r.title} big title={r.title} desc={r.desc} />)}
            </Rows>
          )}
        />
      </Chapter>

      <Chapter id="results" surface="paper" labelledBy="results-h">
        <h2 className="t-head hiw-intro" id="results-h">{w.results.title}</h2>
        {ruler.caption ? (
          <Take
            middle
            className="sec__body"
            proof={(
              <Ruler
                label={`${ruler.label} · ${s.media.sample}`}
                figure={ruler.figure}
                unit={ruler.unit}
                state={ruler.state}
                caption={ruler.caption}
              />
            )}
          >
            {states}
          </Take>
        ) : <div className="sec__body hiw-states flow">{states}</div>}
        <div className="hiw-why">
          <h3 className="t-sub">{w.results.why.title}</h3>
          <KeyRows className="sec__body" rows={w.results.why.rows} />
        </div>
      </Chapter>

      <Chapter id="data" surface="paper" labelledBy="data-h">
        <Ledger
          a={(
            <div className="flow">
              <h2 className="t-head" id="data-h">{w.data.title}</h2>
              <Text as="p" className="t-lead" text={w.data.lead} />
            </div>
          )}
          b={(
            <div className="flow">
              <KeyRows rows={w.data.rows} />
              {isPublished('privacy') ? (
                <p><Link className="link link--standalone" to="/privacy#app">{w.data.link}</Link></p>
              ) : null}
            </div>
          )}
        />
      </Chapter>

      {/* What BYKI cannot do: the "not read" ledger in big words (02 §12.3). The big words are the picture of
          scope.notRead, which says the same in a sentence, so assistive technology reads the sentence once. A
          ledger with a third part: from 1024 px the other limits sit under the lead, beside the big words; the
          order in the markup (and on phones) stays heading, big words, other limits. */}
      <Chapter id="limits" surface="paper" labelledBy="limits-h">
        <div className="grid hiw-limits">
          <div className="grid__half-a flow">
            <h2 className="t-head" id="limits-h">{w.limits.title}</h2>
            <Text as="p" className="t-lead" text={w.limits.lead} />
          </div>
          {w.limits.notRead ? (
            <div className="grid__half-b notread">
              <ul className="notread__words" aria-hidden="true">
                {w.limits.words.map((x) => <li key={x}>{x}</li>)}
              </ul>
              <Text as="p" className="notread__text" text={w.limits.notRead} />
            </div>
          ) : null}
          <Rows className="hiw-more">
            {w.limits.more.filter(Boolean).map((t) => <DotRow key={t} tone="none">{t}</DotRow>)}
          </Rows>
        </div>
      </Chapter>

      <Chapter surface="paper" end labelledBy="end-h" className="hiw-end">
        <div className="flow">
          <h2 className="t-head" id="end-h">{w.end.title}</h2>
          <Text as="p" className="u-t2" text={w.end.text} />
          <Actions>
            <ButtonLink to="/demo">{s.actions.demo}</ButtonLink>
            <Link className="link link--standalone" to="/obd2">{w.end.obd2}</Link>
          </Actions>
        </div>
      </Chapter>

      <NextBar />
    </>
  );
}
