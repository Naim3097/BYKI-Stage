// /how-it-works and /ms/how-it-works: how a reading travels from the engine computer to plain words, and where
// it stops. "The diagram" (03b §6.6; 02 §12.2, §12.3). Owner: the how-it-works page builder.
//
// Sections, with the anchors of 03 §1.4: the head (H1, lead, "On this page"), #path (the path diagram),
// #port (the port drawing with pins 4, 5 and 16, M2, the checker; then the link to the phone, with the signal
// waves from 1024 px), #check (what the app does, with the sedan), then the turn to paper: what BYKI reads (the four
// systems as hairline rows), #results (the three statuses, the coolant ruler with M8, why a result can say Not
// checked), #data (what stays on the phone), #limits (the "not read" ledger in big words) and the end (the demo
// and About OBD2), then the phone's next-action bar.
// - Stage for the path, paper for the plain words and the limits (02 §12.2). No band, no buy module (03 §4.8):
//   the header and the bar keep "Check compatibility" (ruling C29 sends buy actions to /community, and this
//   page has none).
// - "On this page" is at the top on phones; from 1024 px it is a sticky row under the header on the raised
//   surface, so it reads over the stage and over paper (03 §2.6). It carries .chapbar so the shared focus
//   clearing (src/lib/focusClear.js) keeps keyboard focus clear of it.
// - Pictures: the signal waves (06 §3.5 W1) and the sedan (W2), both lazy and decorative (alt ""); the first
//   view has none. The path, the port and the ruler are drawn in the markup.
// - One lit object per view (02 §4 principle 5, §7.3; ruling C22): the lit pins, W1 and W2 never share a view.
//   W1 shows from 1024 px only (02 §11.1 and §12.2, "desktop only"; 06 §3.5 lets phones show no waves), so
//   phones have the pins, then the sedan, with the port's words and the link step between them. From 1024 px
//   the link step and the check are staggered takes (.hiw-stagger): the words first, in the text column, and
//   the picture under them in the proof column (06 §3.5: W1 and W2 in columns 1 to 6), so the words of each
//   step stand between one lit object and the next.
// - A line whose fact is empty is left out (Text renders nothing for null); the ruler shows only with its range.
import '../styles/pages/how-it-works.css';
import { Chapter, Take, Ledger, PageHead } from '../components/Sections.jsx';
import { OnThisPage } from '../components/Chapters.jsx';
import { Connector } from '../components/Connector.jsx';
import { Rows, Row, DotRow, Limit, Status } from '../components/Rows.jsx';
import { Spec } from '../components/Spec.jsx';
import { Picture } from '../components/Picture.jsx';
import { Actions, ButtonLink } from '../components/Button.jsx';
import { NextBar } from '../components/Bars.jsx';
import { Text } from '../components/Text.jsx';
import { Link } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import { isPublished } from '../routes.js';
import waves from '../assets/img/how-it-works/waves.js';
import sedan from '../assets/img/shared/sedan.js';
import { Ruler } from './how-it-works/Ruler.jsx';

const SIZES = '(min-width: 1024px) 50vw, 100vw';
/** The app's dots (04 §4): green for Normal, red for Needs a look, a hollow ring for Not checked. */
const TONES = ['ok', 'bad', 'none'];

/** A words line that may hold a link or **strong**, or null when its fact is empty. */
const rich = (text) => (text ? <Text text={text} /> : null);

export default function HowItWorks() {
  const w = useWords('how-it-works');
  const s = useWords('site');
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

      {/* The adapter: power from pin 16, the question in OBD2, the answer by Bluetooth LE. */}
      <Chapter id="port" surface="stage" labelledBy="port-h">
        <Take middle proof={<Connector className="hiw-port" title={w.port.drawing} caption={w.port.caption} />}>
          <h2 className="t-head" id="port-h">{w.port.title}</h2>
          <Text as="p" className="t-lead" text={w.port.text} />
          <Text as="p" className="u-t2" text={w.port.pins} />
          <Actions>
            <ButtonLink to="/compatibility">{s.actions.compatibility}</ButtonLink>
            <Link className="link link--standalone" to="/obd2#socket">{w.port.more}</Link>
          </Actions>
        </Take>
        {/* The link to the phone: the waves (W1) from 1024 px only, under the step's words. */}
        <Take
          className="hiw-link hiw-stagger"
          proof={<Picture image={waves} alt="" sizes={SIZES} className="hiw-waves" />}
        >
          <h3 className="t-sub">{w.link.title}</h3>
          <Text as="p" className="u-t2" text={w.link.text} />
          {w.link.limit ? <Limit>{w.link.limit}</Limit> : null}
        </Take>
      </Chapter>

      {/* The app: the codes, then about one minute of readings against their normal ranges. The sedan is the one
          subject lit on black (06 §3.5 W2, "What BYKI reads"); the four systems follow on paper. Phones: the
          sedan first (02 §8.2); from 1024 px under the words, as the link step. */}
      <Chapter id="check" surface="stage" end labelledBy="check-h">
        <Take className="hiw-stagger" proof={<Picture image={sedan} alt="" sizes={SIZES} className="hiw-sedan" />}>
          <h2 className="t-head" id="check-h">{w.check.title}</h2>
          <Text as="p" className="u-t2" text={w.check.text} />
        </Take>
      </Chapter>

      {/* The turn to paper, plain words from here: the "What BYKI reads" ledger, hairline rows (02 §5). */}
      <Chapter surface="paper" labelledBy="reads-h" className="hiw-reads">
        <Ledger
          a={(
            <div className="flow">
              <h3 className="t-head" id="reads-h">{w.check.reads}</h3>
              <Text as="p" className="t-lead" text={w.check.covers} />
            </div>
          )}
          b={(
            <div className="flow">
              <Rows labelledBy="reads-h">
                {w.check.rows.map((r) => <Row key={r.title} big title={r.title} desc={r.desc} />)}
              </Rows>
              <Spec rows={w.check.spec.map((r) => ({ id: r.k, k: r.k, v: r.v, note: rich(r.note) }))} />
            </div>
          )}
        />
      </Chapter>

      <Chapter id="results" surface="paper" labelledBy="results-h">
        <div className="hiw-intro flow">
          <h2 className="t-head" id="results-h">{w.results.title}</h2>
          <Text as="p" className="t-lead" text={w.results.lead} />
        </div>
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
          <Text as="p" className="u-t2 sec__lead" text={w.results.why.text} />
          <Spec className="sec__body" rows={w.results.why.rows.map((r) => ({ id: r.k, k: r.k, v: r.v }))} />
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
              <Spec rows={w.data.rows.map((r) => ({ id: r.k, k: r.k, v: r.v }))} />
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
