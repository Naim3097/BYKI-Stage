// /how-it-works and /ms/how-it-works: how a reading travels from the engine computer to plain words, and where
// it stops. "The diagram" (03b §6.6; 02 §12.2, §12.3). Owner: JOURNEY (the visual pass of 31 December 2026).
//
// Sections, with the anchors of 03 §1.4: the head (H1, lead, "On this page"), #path (the path diagram), #port (the
// port drawing with pins 4, 5 and 16, then the adapter itself, K1, with the link to the phone), #check (what the app
// does: three design screens in a row, one line under each, then what BYKI reads), #results (the three statuses,
// the coolant ruler, why a result can say Not checked), #data (what stays on the phone), #limits (the "not read"
// ledger) and the end (the demo and About OBD2, only while the owner's Demo switch is on), then the phone's
// next-action bar. No captions under the path or the port drawing (R3, the owner's item 4, 1 January 2027).
//
// The visual pass (DIRECTION 1.1 to 1.5):
// - Surfaces, in two groups and two flips: the hardware on the stage (the head, the path, the port and the adapter),
//   the app on paper (#check to #limits), and the end back on the stage, so the page runs into the dark footer
//   without a hard edge. Every change of surface starts with a ramp from the colour above (data-from, T3).
// - Nothing crosses a section's edge (T1): the phones stand wholly on paper, below the ramp.
// - Phones (P): one row of three equal, front-on phones of one family (PhoneRow); on phones it becomes a scroll-snap
//   row, one phone per view. The screens appear once each (checking, results, results-open); the app.screens note
//   once, under the row. Every screen's alt carries C23's prefix. K1 (device.image) appears once, beside the link.
// - Type (Y): the element defaults (h1 display, h2 head, h3 sub) and the role classes; no page-made sizes.
// - The words come first in every take on phones (the DOM order), the picture after them; from 1024 px the picture
//   takes its side.
// - A line whose fact is empty is left out (Text renders nothing for null); the ruler shows only with its range.
import '../styles/pages/how-it-works.css';
import { Chapter, PageHead } from '../components/Sections.jsx';
import { OnThisPage } from '../components/Chapters.jsx';
import { Connector } from '../components/Connector.jsx';
import { Rows, Row, DotRow, Limit, Status } from '../components/Rows.jsx';
import { Picture } from '../components/Picture.jsx';
import { PhoneFrame, PhoneRow } from '../components/PhoneFrame.jsx';
import { Actions, ButtonLink } from '../components/Button.jsx';
import { NextBar } from '../components/Bars.jsx';
import { Text } from '../components/Text.jsx';
import { Link } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { demoOn } from '../lib/demo.js';
import { isPublished } from '../routes.js';
import { device } from '../data/media.js';
import checkingEn from '../assets/img/app/screen-checking.js';
import resultsEn from '../assets/img/app/screen-results.js';
import resultsOpenEn from '../assets/img/app/screen-results-open.js';
import checkingMs from '../assets/img/app/screen-ms-checking.js';
import resultsMs from '../assets/img/app/screen-ms-results.js';
import resultsOpenMs from '../assets/img/app/screen-ms-results-open.js';
import { Ruler } from './how-it-works/Ruler.jsx';

/** The screens by language, in time order: checking, results, results-open. */
const SHOTS = { en: [checkingEn, resultsEn, resultsOpenEn], ms: [checkingMs, resultsMs, resultsOpenMs] };
/** K1's rendered width: about half the layout from 1024 px, the column on phones and tablets. */
const K1_SIZES = '(min-width: 64rem) 46vw, calc(100vw - 2.5rem)';
/** Label and value rows ({ k, v }) as hairline rows; a row whose fact is empty (null) is left out. */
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

  return (
    <>
      <PageHead title={w.head.title} lead={w.head.lead} />
      <OnThisPage className="hiw-nav chapbar raised" items={w.nav} label={s.chrome.onThisPage} />

      {/* The path: six stations on one line, the last one resolved. */}
      <Chapter id="path" surface="stage" labelledBy="path-h">
        <h2 id="path-h">{w.path.title}</h2>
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
        </figure>
      </Chapter>

      {/* The adapter: power from pin 16 and the question in OBD2 beside the port drawing; then the adapter itself
          (K1) beside the link to the phone. Words first in the DOM; from 1024 px the pictures alternate sides. */}
      <Chapter id="port" surface="stage" end labelledBy="port-h" className="hiw-port">
        <div className="grid grid--middle hiw-take">
          <div className="hiw-take__words flow">
            <h2 id="port-h">{w.port.title}</h2>
            <Text as="p" className="t-lead" text={w.port.text} />
            <Actions>
              <ButtonLink to="/compatibility">{s.actions.compatibility}</ButtonLink>
              <Link className="link link--standalone" to="/obd2#socket">{w.port.more}</Link>
            </Actions>
          </div>
          <div className="hiw-take__fig">
            <Connector className="hiw-port__drawing" title={w.port.drawing} />
          </div>
        </div>
        <div className="grid grid--middle hiw-take hiw-take--flip hiw-link">
          <div className="hiw-take__words flow">
            <h3>{w.link.title}</h3>
            <Text as="p" className="u-t2" text={w.link.text} />
            <Text as="p" className="u-t2" text={w.link.works} />
          </div>
          <div className="hiw-take__fig">
            <Picture image={device.image} alt={device.alt[lang] ?? device.alt.en} sizes={K1_SIZES} className="hiw-k1" />
          </div>
        </div>
      </Chapter>

      {/* The app, on paper: three screens in time order in one row, one line under each, the note once. Then what
          BYKI reads, as hairline rows. The ramp from the stage stays above the phones. */}
      <Chapter id="check" surface="paper" data-from="stage" labelledBy="check-h" className="hiw-check">
        <div className="hiw-check__head flow">
          <h2 id="check-h">{w.check.title}</h2>
          <Text as="p" className="t-lead" text={w.check.text} />
        </div>
        <figure className="hiw-row">
          <PhoneRow label={w.check.title} className="hiw-row__phones">
            {shots.map((img, i) => (
              <figure key={alts[i]} className="hiw-row__item">
                <PhoneFrame size="sm" screen={img} alt={alts[i]} />
                {w.check.calls[i] ? <figcaption className="hiw-row__call">{w.check.calls[i]}</figcaption> : null}
              </figure>
            ))}
          </PhoneRow>
          {w.screens.note ? <figcaption className="hiw-row__note t-note">{w.screens.note}</figcaption> : null}
        </figure>
        <div className="grid hiw-reads">
          <div className="grid__half-a flow">
            <h3 id="reads-h">{w.check.reads}</h3>
            <Text as="p" className="u-t2" text={w.check.covers} />
          </div>
          <div className="grid__half-b">
            <Rows labelledBy="reads-h">
              {w.check.rows.map((r) => <Row key={r.title} title={r.title} desc={r.desc} />)}
            </Rows>
          </div>
        </div>
      </Chapter>

      <Chapter id="results" surface="paper" labelledBy="results-h" className="hiw-results">
        <h2 id="results-h">{w.results.title}</h2>
        {ruler.caption ? (
          <div className="grid grid--middle sec__body hiw-results__take">
            <div className="hiw-results__fig">
              <Ruler
                label={`${ruler.label} · ${s.media.sample}`}
                figure={ruler.figure}
                unit={ruler.unit}
                state={ruler.state}
                caption={ruler.caption}
              />
            </div>
            <div className="hiw-results__states">{states}</div>
          </div>
        ) : <div className="sec__body hiw-results__states">{states}</div>}
        <div className="hiw-why">
          <h3>{w.results.why.title}</h3>
          <KeyRows className="sec__body" rows={w.results.why.rows} />
        </div>
      </Chapter>

      <Chapter id="data" surface="paper" labelledBy="data-h" className="hiw-data">
        <div className="grid">
          <div className="grid__half-a flow">
            <h2 id="data-h">{w.data.title}</h2>
            <Text as="p" className="t-lead" text={w.data.lead} />
          </div>
          <div className="grid__half-b flow">
            <KeyRows rows={w.data.rows} />
            {isPublished('privacy') ? (
              <p><Link className="link link--standalone" to="/privacy#app">{w.data.link}</Link></p>
            ) : null}
          </div>
        </div>
      </Chapter>

      {/* What BYKI cannot do: the "not read" ledger (02 §12.3). The words are the picture of scope.notRead, which
          says the same in a sentence, so assistive technology reads the sentence once. Order in the markup (and on
          phones): heading, the words, the sentence, the other limits; from 1024 px the other limits sit under the
          lead, beside the words. */}
      <Chapter id="limits" surface="paper" end labelledBy="limits-h">
        <div className="grid hiw-limits">
          <div className="grid__half-a flow">
            <h2 id="limits-h">{w.limits.title}</h2>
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

      {/* The end, back on the stage: the demo and About OBD2. It runs into the dark footer. Only while the owner's Demo
          switch is on (src/lib/demo.js): its heading and line are about the demo, and #port already links to /obd2,
          so with the switch off the page ends with #limits and the light footer. */}
      {demoOn() ? (
        <Chapter surface="stage" data-from="paper" end labelledBy="end-h" className="hiw-end">
          <div className="flow">
            <h2 id="end-h">{w.end.title}</h2>
            <Text as="p" className="t-lead" text={w.end.text} />
            <Actions>
              <ButtonLink to="/demo">{s.actions.demo}</ButtonLink>
              <Link className="link link--standalone" to="/obd2">{w.end.obd2}</Link>
            </Actions>
          </div>
        </Chapter>
      ) : null}

      <NextBar />
    </>
  );
}
