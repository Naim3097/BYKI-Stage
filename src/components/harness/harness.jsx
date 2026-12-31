// The design-system harness: every shared component in its states, on stage, raised, paper and the band.
// DEVELOPMENT ONLY. Owner: the design-system builder. Never linked, never prerendered, never in the sitemap:
// Vite serves this folder's index.html in development only, and the production build's only input is the
// root index.html, so nothing here reaches dist/.
//   Open: http://localhost:5180/src/components/harness/index.html (the shared dev server), or any Vite dev
//   server of this repo. Query: ?lang=ms (Malay site words), ?route=checkout (minimal chrome) or any route id,
//   ?paybar=1 (the checkout pay bar on phones; also a switch in the Forms section), ?band=aside (the band with
//   its R1+ aside, a MessageCard; also a switch in the R1+ section).
// Sample texts below are harness placeholders in English, labelled as samples; product facts come only from
// words files (commerce words here), never typed.
import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/chrome.css';
import '../../styles/components.css';
import '../../styles/buy.css';
import '../../styles/footer.css';
import '../../styles/utilities.css';
import './harness.css';
import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Router, setPreloader } from '../../router/index.jsx';
import { PageContext } from '../../lib/page.js';
import { routeById } from '../../routes.js';
import { loadWords, useWords } from '../../content/index.js';
import { device } from '../../data/media.js';
import { Layout } from '../Layout.jsx';
import { Text } from '../Text.jsx';
import { Hero } from '../Hero.jsx';
import { Chapters, OnThisPage } from '../Chapters.jsx';
import { Chapter, Take, Beat, Ledger, PageHead } from '../Sections.jsx';
import { Readout, ReadoutList, Marks } from '../Readout.jsx';
import { Rows, Row, DotRow, Status, Limit, StateHeading } from '../Rows.jsx';
import { Spec } from '../Spec.jsx';
import { CodeCard } from '../CodeCard.jsx';
import { Steps } from '../Steps.jsx';
import { Questions } from '../Questions.jsx';
import { Field, Check, Radios, ErrorSummary, Notice } from '../Form.jsx';
import { Button, ButtonLink, Actions } from '../Button.jsx';
import { Seg, Qty } from '../Controls.jsx';
import { Band } from '../Band.jsx';
import { NextBar, PayBar } from '../Bars.jsx';
import { Connector } from '../Connector.jsx';
import { Lost } from '../Lost.jsx';
import { Picture } from '../Picture.jsx';
import { Tag, Panel, Page } from '../Status.jsx';
import { StoreLinks, SocialLinks } from '../StoreLinks.jsx';
import { useSwap } from '../../lib/swap.js';
import { PhoneFrame } from '../PhoneFrame.jsx';
import { FloatChip } from '../FloatChip.jsx';
import { MessageCard } from '../MessageCard.jsx';
import resultsOpenEn from '../../assets/img/app/screen-results-open.js';
import resultsOpenMs from '../../assets/img/app/screen-ms-results-open.js';
import checkingEn from '../../assets/img/app/screen-checking.js';
import checkingMs from '../../assets/img/app/screen-ms-checking.js';
import resultsEn from '../../assets/img/app/screen-results.js';
import resultsMs from '../../assets/img/app/screen-ms-results.js';

const S = 'Sample';

// The R1 contract layer (S1, contracts.md §14.8): harness samples in both languages, never shipped.
const R1 = {
  en: {
    h: 'R1 contract layer',
    lead: 'Sample text on this surface: the first line in --t1, this one in --t2.',
    note: 'A note in --t3, for captions and quiet lines.',
    tones: { ok: 'Resolved', warn: 'Pending', bad: 'Fault', none: 'Not confirmed' },
    locked: 'Buy BYKI OBD',
    secondary: 'Secondary',
    link: 'A standalone link',
    panelH: 'Sample: contact details are not published yet.',
    panelLine: 'Sample line: say what is true now, then what the visitor can do now.',
    panelH2: 'Sample: ordering opens at 9:00 am MYT.',
    action: 'Join the BYKI Community',
    swap: 'Swap the panel',
    states: [{ value: 'a', label: 'State A' }, { value: 'b', label: 'State B' }],
    fade: 'The locked product',
    lock: [{ value: 'locked', label: 'Locked' }, { value: 'open', label: 'Open' }],
    store: 'Sample store line: the page\'s C55 line shows here until a store link is set.',
    stores: { appStore: 'Download on the App Store', playStore: 'Google Play', follow: 'Follow BYKI' }, // badges.md §4
    pageH: 'Sample page status: this page is not open yet.',
  },
  ms: { // [NR] harness samples, never shipped
    h: 'Lapisan kontrak R1',
    lead: 'Contoh teks pada permukaan ini: baris pertama dalam --t1, baris ini dalam --t2.',
    note: 'Nota dalam --t3, untuk kapsyen dan baris senyap.',
    tones: { ok: 'Selesai', warn: 'Menunggu', bad: 'Rosak', none: 'Belum disahkan' },
    locked: 'Beli BYKI OBD',
    secondary: 'Sekunder',
    link: 'Pautan tersendiri',
    panelH: 'Contoh: butiran hubungan belum diterbitkan.',
    panelLine: 'Contoh baris: nyatakan apa yang benar sekarang, kemudian apa yang boleh dibuat sekarang.',
    panelH2: 'Contoh: tempahan dibuka pada 9:00 pagi MYT.',
    action: 'Sertai Komuniti BYKI',
    swap: 'Tukar panel',
    states: [{ value: 'a', label: 'Keadaan A' }, { value: 'b', label: 'Keadaan B' }],
    fade: 'Produk yang dikunci',
    lock: [{ value: 'locked', label: 'Dikunci' }, { value: 'open', label: 'Dibuka' }],
    store: 'Contoh baris kedai: baris C55 halaman dipaparkan di sini sehingga pautan kedai ditetapkan.',
    stores: { appStore: 'Muat turun pada App Store', playStore: 'Google Play', follow: 'Ikuti BYKI' }, // badges.md §4; audit 14
    pageH: 'Contoh status halaman: halaman ini belum dibuka.',
  },
};

function SurfaceSample({ surface, w }) {
  return (
    <Chapter id={`r1-${surface}`} surface={surface} take labelledBy={`h-r1-${surface}`} className="h-r1" data-surface={surface}>
      <div className="grid">
        <div className="grid__half-a flow">
          <h3 className="t-sub" id={`h-r1-${surface}`}>{surface}</h3>
          <p data-role="t1">{w.lead}</p>
          <p className="u-t2" data-role="t2">{w.lead}</p>
          <p className="t-note" data-role="t3">{w.note}</p>
          <p className="h-r1__tags">
            {['ok', 'warn', 'bad', 'none'].map((t) => <Tag key={t} tone={t} className={`h-tag--${t}`}>{w.tones[t]}</Tag>)}
          </p>
          <Actions>
            <button type="button" className="btn btn--primary h-lock" aria-disabled="true" aria-describedby={`r1-why-${surface}`} data-role="lock">{w.locked}</button>
            <ButtonLink to="/demo" variant="secondary" size="sm">{w.secondary}</ButtonLink>
          </Actions>
          <p className="t-note" id={`r1-why-${surface}`}>{w.note}</p>
          <p><a className="link link--standalone" href={`#r1-${surface}`}>{w.link}</a></p>
        </div>
        <div className="grid__half-b">
          <Panel marks id={`r1-panel-${surface}`} heading={w.panelH} line={w.panelLine} action={<a className="link link--standalone" href="#r1">{w.action}</a>} />
        </div>
      </div>
    </Chapter>
  );
}

function R1Layer({ lang }) {
  const w = R1[lang];
  const [state, setState] = useState('a');
  const [lock, setLock] = useState('locked');
  const swap = useSwap(state);
  return (
    <>
      <section className="paper sec" id="r1" aria-labelledby="h-r1">
        <div className="wrap flow">
          <h2 className="t-head" id="h-r1">{w.h}</h2>
          <p className="u-t2">{w.lead}</p>
        </div>
      </section>
      <SurfaceSample surface="graphite" w={w} />
      <SurfaceSample surface="forest" w={w} />
      <SurfaceSample surface="mist" w={w} />
      <SurfaceSample surface="paper" w={w} />
      <SurfaceSample surface="stage" w={w} />
      <section className="paper sec sec--end" id="r1-motion" aria-labelledby="h-r1-motion">
        <div className="wrap">
          <div className="grid">
            <div className="grid__half-a flow">
              <h3 className="t-sub" id="h-r1-motion">{w.swap}</h3>
              <Seg label={w.swap} value={state} onChange={setState} options={w.states} />
              <div className="h-r1__slot">
                <Panel swap={state} id="r1-swap-h" tone={state === 'a' ? 'none' : 'ok'} heading={state === 'a' ? w.panelH : w.panelH2} action={<a className="link link--standalone" href="#r1">{w.action}</a>} />
              </div>
              <p key={state} className={['t-note', swap].filter(Boolean).join(' ')} data-swap={swap || 'none'}>{w.states.find((s) => s.value === state).label}</p>
            </div>
            <div className="grid__half-b flow">
              <h3 className="t-sub">{w.fade}</h3>
              <Seg label={w.fade} value={lock} onChange={setLock} options={w.lock} />
              <div className={`h-buy${lock === 'open' ? ' is-open' : ''}`} data-store={lock}>
                <div className="h-tile u-fade">
                  <Picture image={device.image} alt="" sizes="(min-width: 1024px) 40vw, 90vw" imgClassName="h-tile__img" />
                </div>
              </div>
            </div>
          </div>
          <div className="sec__body flow">
            <h3 className="t-sub">StoreLinks</h3>
            <StoreLinks lang={lang} words={w.stores} className="h-stores" />
            <SocialLinks label={w.stores.follow} className="h-social" />
            <StoreLinks lang={lang} words={w.stores}><p className="h-store-line">{w.store}</p></StoreLinks>
          </div>
        </div>
      </section>
      <Page id="r1-page-h" surface="mist" tone="warn" heading={w.pageH} line={w.panelLine} action={<a className="link link--standalone" href="#r1">{w.action}</a>} className="h-r1-page" />
    </>
  );
}

// The R1+ app showcase (contracts.md §14.11): harness samples in both languages, never shipped. The chip repeats
// a value on the results-open screen (art direction 16 §3.2); a page checks its own chip against its screen by eye.
const R1P = {
  en: {
    h: 'R1+ app showcase',
    lead: 'PhoneFrame, FloatChip and MessageCard, and the aside slots of Hero and Band. Sample words.',
    note: 'App screens are design images. The released app may look slightly different.',
    alt: {
      resultsOpen: 'Design image of the BYKI app: sample, the results screen with one reading open',
      checking: 'Design image of the BYKI app: sample, the checking screen',
      results: 'Design image of the BYKI app: sample, the results screen',
    },
    chip: 'Cooling 98 °C',
    tones: { warn: 'Sample: check soon', bad: 'Sample: fault' },
    heroH: 'Sample hero: K1 with a phone and a chip in its picture box',
    heroLead: 'Sample lead. The aside sits in the picture box, above the shade and the sweep; the page places it.',
    floors: { stage: 'On stage: the green light pool', paper: 'On paper: a soft neutral shadow', mist: 'On mist: a soft neutral shadow' },
    sizes: 'Sizes lg, md and sm, turned -12, 0 and 12 degrees',
    band: 'Band aside',
    bandStates: [{ value: 'plain', label: 'Plain band' }, { value: 'aside', label: 'Band with aside' }],
    card: {
      title: 'Ask a mechanic',
      rows: [['To', 'A mechanic'], ['With', 'This check']],
      question: 'Sample question',
      text: 'The engine shakes when I stop at a light. What should I check?',
      note: 'BYKI opens WhatsApp with this message. You press Send there.',
    },
  },
  ms: { // [NR] harness samples, never shipped. The card's words are the Malay demo's (src/content/ms/demo.js, screens.ask).
    h: 'Pameran aplikasi R1+',
    lead: 'PhoneFrame, FloatChip dan MessageCard, serta slot aside Hero dan Band. Teks contoh.',
    note: 'Skrin aplikasi ini ialah imej reka bentuk. Aplikasi yang dikeluarkan mungkin kelihatan sedikit berbeza.',
    alt: {
      resultsOpen: 'Imej reka bentuk aplikasi BYKI: contoh, skrin keputusan dengan satu bacaan dibuka',
      checking: 'Imej reka bentuk aplikasi BYKI: contoh, skrin semakan',
      results: 'Imej reka bentuk aplikasi BYKI: contoh, skrin keputusan',
    },
    chip: 'Penyejukan 98 °C',
    tones: { warn: 'Contoh: semak nanti', bad: 'Contoh: rosak' },
    heroH: 'Contoh hero: K1 dengan telefon dan cip dalam kotak gambar',
    heroLead: 'Contoh pendahuluan. Aside berada dalam kotak gambar, di atas bayang dan sapuan cahaya; halaman menentukan kedudukannya.',
    floors: { stage: 'Pada stage: kolam cahaya hijau', paper: 'Pada paper: bayang neutral yang lembut', mist: 'Pada mist: bayang neutral yang lembut' },
    sizes: 'Saiz lg, md dan sm, dipusing -12, 0 dan 12 darjah',
    band: 'Aside pada band',
    bandStates: [{ value: 'plain', label: 'Band biasa' }, { value: 'aside', label: 'Band dengan aside' }],
    card: {
      title: 'Tanya mekanik',
      rows: [['Kepada', 'Mekanik'], ['Bersama', 'Semakan ini']],
      question: 'Soalan contoh',
      text: 'Enjin bergegar apabila saya berhenti di lampu isyarat. Apa yang patut saya periksa?',
      note: 'BYKI membuka WhatsApp dengan mesej ini. Anda yang tekan Hantar di sana.',
    },
  },
};
const SCREENS = {
  en: { resultsOpen: resultsOpenEn, checking: checkingEn, results: resultsEn },
  ms: { resultsOpen: resultsOpenMs, checking: checkingMs, results: resultsMs },
};

function Floor({ surface, w, x }) {
  return (
    <section className={`${surface} sec h-r1p-floor`} id={`r1p-${surface}`} aria-labelledby={`h-r1p-${surface}`}>
      <div className="wrap">
        <h3 className="t-sub" id={`h-r1p-${surface}`}>{w.floors[surface]}</h3>
        <figure className="h-r1p-row sec__body">
          <PhoneFrame screen={x.checking} alt={w.alt.checking} tilt={-12} size="lg" />
          <PhoneFrame screen={x.results} alt={w.alt.results} />
          <PhoneFrame screen={x.resultsOpen} alt={w.alt.resultsOpen} tilt={12} size="sm" />
          <figcaption className="pic__cap h-r1p-cap">{w.note}</figcaption>
        </figure>
        <div className="h-r1p-chips">
          <FloatChip tone="ok">{w.chip}</FloatChip>
          <FloatChip tone="warn">{w.tones.warn}</FloatChip>
          <FloatChip tone="bad">{w.tones.bad}</FloatChip>
        </div>
      </div>
    </section>
  );
}

function R1Plus({ lang, band, setBand }) {
  const w = R1P[lang];
  const x = SCREENS[lang];
  return (
    <>
      <section className="paper sec" id="r1p" aria-labelledby="h-r1p">
        <div className="wrap flow">
          <h2 className="t-head" id="h-r1p">{w.h}</h2>
          <p className="u-t2">{w.lead}</p>
          <p className="u-t2">{w.sizes}</p>
          <Seg label={w.band} value={band} onChange={setBand} options={w.bandStates} />
        </div>
      </section>
      <Hero
        image={device.image}
        alt=""
        sweep={false}
        labelledBy="h-r1p-hero"
        className="h-r1p-hero"
        note={w.note}
        aside={(
          <>
            <PhoneFrame screen={x.resultsOpen} alt={w.alt.resultsOpen} tilt={-12} size="lg" eager className="h-r1p-hero__phone" />
            <FloatChip tone="ok" className="h-r1p-hero__chip">{w.chip}</FloatChip>
          </>
        )}
      >
        <h2 className="hero__title" id="h-r1p-hero">{w.heroH}</h2>
        <p className="hero__lead t-lead">{w.heroLead}</p>
      </Hero>
      <Floor surface="stage" w={w} x={x} />
      <Floor surface="paper" w={w} x={x} />
      <Floor surface="mist" w={w} x={x} />
    </>
  );
}

const CHAPTERS = [
  { id: 'overview', label: 'Overview' },
  { id: 'readouts', label: 'Readouts' },
  { id: 'rows', label: 'Rows' },
  { id: 'paper', label: 'Paper' },
  { id: 'forms', label: 'Forms' },
  { id: 'controls', label: 'Controls' },
  { id: 'r1', label: 'R1 layer' },
  { id: 'r1p', label: 'R1+ showcase' },
  { id: 'lost', label: '404' },
];

function Harness() {
  const site = useWords('site');
  const commerce = useWords('commerce');
  const [engine, setEngine] = useState('on');
  const [codeLang, setCodeLang] = useState('en');
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [payBar, setPayBar] = useState(params.get('paybar') === '1'); // the checkout pay bar, off unless asked for
  const [band, setBand] = useState(params.get('band') === 'aside' ? 'aside' : 'plain'); // R1+: one band, with or without its aside
  const [fuel, setFuel] = useState();
  const [email, setEmail] = useState('name@example');
  const [touched, setTouched] = useState(true);
  const [tick, setTick] = useState(0); // submits: the summary shows after the first one and takes focus on each
  const pay = useRef(null);
  const emailError = touched && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? 'Enter an email address like name@example.com.' : null;
  const errors = [
    emailError && { id: 'h-email', text: emailError },
    !fuel && { id: 'fuel-petrol', text: 'Choose the fuel your car uses.' },
  ].filter(Boolean);

  return (
    <>
      <Hero image={device.image} alt={site.media?.deviceAlt ?? 'The BYKI OBD adapter'} labelledBy="hero-h" id="overview">
        <h1 className="hero__title" id="hero-h" lang="ms">Kereta anda <span className="lit">ada suara.</span></h1>
        <p className="hero__lead t-lead">{S} lead: the hero copy at lead size, claim first, then conditions, then the action. The harness shows the real hero frame with the device picture from media.js.</p>
        <Text as="p" className="hero__req" text={commerce.buy.requirement} />
        <Limit className="hero__limit">{commerce.buy.scope}</Limit>
        <Actions stack className="hero__actions">
          <ButtonLink to="/compatibility">{site.actions.compatibility}</ButtonLink>
          <ButtonLink to="/demo" variant="secondary">{site.actions.demo}</ButtonLink>
        </Actions>
      </Hero>

      <Chapters items={CHAPTERS} words={{ label: 'Chapters', button: 'Chapter: {name}. Show all chapters' }} />

      <Chapter id="readouts" surface="stage" take labelledBy="h-ro">
        <Take
          proof={(
            <Marks>
              <Readout xl label="Check-engine light" dot="warn" figure="On" />
            </Marks>
          )}
        >
          <h2 className="t-head" id="h-ro">Readouts and corner marks</h2>
          <p className="u-t2">A take: the proof on columns 1 to 6, the words on 8 to 12. One XL readout per page, inside the page&apos;s one set of corner marks. Header action: outline while this primary or a lit phrase is in view.</p>
          <p><ButtonLink to="/compatibility" yieldTo>{site.actions.compatibility}</ButtonLink></p>
        </Take>
        <div className="sec__body">
          <Beat reading={<Readout label="Cooling" figure="88" unit="°C" cond={`${S}: normal when warm`} />}>
            <p className="u-t2">A beat: a short reading beside a sentence.</p>
          </Beat>
        </div>
        <div className="sec__body">
          <ReadoutList>
            <Readout label={`Cooling · ${S}`} figure="88" unit="°C" cond="Condition line in --t2" />
            <Readout label={`Fuel trim · ${S}`} figure="+14" unit="%" cond="Condition line in --t2" />
            <Readout label="Order" figure="BYK-7K3M9Q" />
          </ReadoutList>
        </div>
      </Chapter>

      <Chapter id="rows" surface="stage" take end labelledBy="h-rows">
        <Take
          flip
          middle
          proof={(
            <figure>
              <p className="ro__label">Check results · Sample data</p>
              <Rows scan>
                <Row title="Fault codes" end="1 code" dot="bad" />
                <Row title="Cooling" end="88 °C" dot="ok" />
                <Row title="Fuel" end="+14 %" dot="ok" />
                <Row title="Airbag" end="Not read" dot="none" />
              </Rows>
              <figcaption className="t-note">Example check. M3 plays one scan pass when the rows enter the view.</figcaption>
            </figure>
          )}
        >
          <h2 className="t-head" id="h-rows">Rows, status and the limit</h2>
          <p className="u-t2">Lists are hairline rows, never card grids. Status is a dot plus a word: <Status tone="ok">Resolved</Status>, <Status tone="warn">Attention</Status>, <Status tone="bad">Fault</Status>, <Status tone="none">Not read</Status>.</p>
          <Limit>{commerce.buy.scope}</Limit>
        </Take>
        <div className="sec__body">
          <Take middle proof={<Connector title="OBD2 port with pins 4, 5 and 16 highlighted" caption={`${S} caption: OBD2 port, 16 pins in two rows`} />}>
            <h2 className="t-head">The port drawing</h2>
            <p className="u-t2">M2: the highlighted pins take their light once, as the view&apos;s one movement.</p>
          </Take>
        </div>
        <div className="sec__body">
          <CodeCard
            label="Fault code · Sample data"
            code="P0171"
            say={codeLang === 'en' ? `${S} sentence in the page language` : `${S}: ayat dalam bahasa kedua`}
            subtitle={codeLang === 'en' ? `${S}: ayat dalam bahasa kedua` : `${S} sentence in the page language`}
            subtitleLang={codeLang === 'en' ? 'ms' : 'en'}
            sayLang={codeLang === 'en' ? 'en' : 'ms'}
            caption="Example: the same fault code in English and Bahasa Malaysia."
            limit="Sample limit line under the code card."
          />
          <div className="sec__body">
            <Seg label="Language" value={codeLang} onChange={setCodeLang} options={[{ value: 'en', label: 'English', lang: 'en' }, { value: 'ms', label: 'Bahasa Malaysia', lang: 'ms' }]} />
          </div>
        </div>
      </Chapter>

      <Band line="Know before you go." lineLang="en" id="band" aside={band === 'aside' ? <MessageCard words={R1P[lang].card} /> : undefined}>
        <h2 className="t-sub">The band: the page&apos;s one gradient</h2>
        <p>Below 768 px only the line sits on the light; this body follows on the parent surface. From 768 px the words start at the middle. With an aside (R1+) the band is one gradient at every width; on phones the aside comes first.</p>
        <p><a className="link link--standalone" href="#overview">A standalone link on the band</a></p>
      </Band>

      <section className="paper sec" id="paper" aria-labelledby="h-paper">
        <PageHead as="h2" id="h-paper" title="Paper: spec sheet, ledger, steps, questions" lead="A paper page head (an H1 on real pages): the title and its lead, nothing above them." />
        <div className="wrap">
          <div className="grid">
            <div className="grid__half-a">
              <OnThisPage label={site.chrome.onThisPage} items={[{ id: 'paper', label: 'Paper' }, { id: 'forms', label: 'Forms' }, { id: 'controls', label: 'Controls' }]} />
            </div>
            <div className="grid__half-b flow">
              <StateHeading as="h2" tone="ok">Payment received</StateHeading>
              <StateHeading as="h2" tone="warn">Confirming your payment</StateHeading>
              <StateHeading as="h2" tone="bad">The payment did not go through</StateHeading>
              <StateHeading as="h2" tone="none">This order has expired, and the heading wraps onto a second line</StateHeading>
            </div>
          </div>
          <div className="sec__body">
            <Ledger
              a={(
                <div className="flow">
                  <h2 className="t-head" id="h-get">{S} ledger, left</h2>
                  <Rows labelledBy="h-get">
                    <Row title="BYKI OBD" desc={`${S} description in --t2 at note size.`} />
                    <Row title="BYKI app" desc={`${S} description that may wrap onto a second line on a phone.`} />
                  </Rows>
                </div>
              )}
              b={(
                <div className="flow">
                  <h2 className="t-head">{S} ledger, right</h2>
                  <Rows>
                    <Row big title="ABS" end="Not read" dot="none" />
                    <Row big title="Airbag" end="Not read" dot="none" />
                    <DotRow tone="ok">A sentence row led by a dot, for scope lists whose lines wrap.</DotRow>
                    <Row text>A sentence row.</Row>
                  </Rows>
                </div>
              )}
            />
          </div>
          <div className="sec__body grid">
            <div className="grid__half-a">
              <Spec rows={[
                { k: 'Connector', v: `${S} value`, note: 'A note per figure in --t2.' },
                { k: 'Power', v: `${S} value` },
                { k: 'Empty', v: null },
                { k: 'Warranty', v: `${S} value`, note: <a href="#paper">Read the warranty terms</a> },
              ]}
              />
            </div>
            <div className="grid__half-b">
              <Steps items={[
                { title: `${S} step one`, text: 'A sentence in --t2.' },
                { title: `${S} step two`, text: 'A sentence in --t2.' },
                { title: `${S} step three`, text: 'A sentence in --t2.' },
              ]}
              />
            </div>
          </div>
          <div className="sec__body sec--end">
            <Questions items={[
              { id: 'q1', q: `${S} question that is open`, a: 'The answer in --t2. Every answer is in the HTML.', open: true },
              { id: 'q2', q: `${S} question, closed`, a: 'The plus becomes a minus: a state mark, not an arrow.' },
            ]}
            />
          </div>
        </div>
      </section>

      <section className="paper sec sec--end" id="forms" aria-labelledby="h-forms">
        <div className="wrap">
          <h2 className="t-head" id="h-forms">Forms</h2>
          <form className="form sec__body" noValidate onSubmit={(e) => { e.preventDefault(); setTouched(true); setTick((t) => t + 1); }}>
            <ErrorSummary heading="Check these details" errors={tick ? errors : []} focusKey={tick} />
            <Field id="h-name" label="Full name" hint="As it should appear on the parcel" autoComplete="name" defaultValue="Sample name" />
            <Field
              id="h-email"
              label="Email"
              hint="We send your receipt here"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched(true)}
              error={emailError}
              errorPrefix="Error:"
            />
            <Field id="h-pc" label="Postcode" inputMode="numeric" autoComplete="postal-code" defaultValue="50450" ok={`${S} success line with a green dot.`} />
            <Field id="h-a2" label="Address line 2" optional="(optional)" autoComplete="address-line2" />
            <Field as="select" id="h-state" label="State" defaultValue="" options={[{ value: '', label: 'Choose your state' }, { value: 'kl', label: 'Kuala Lumpur' }, { value: 'sel', label: 'Selangor' }]} />
            <Field as="textarea" id="h-msg" label="Message" optional="(optional)" />
            <Radios legend="What fuel does it use?" name="fuel" value={fuel} onChange={setFuel} options={[{ value: 'petrol', label: 'Petrol' }, { value: 'diesel', label: 'Diesel' }]} />
            <Check id="h-ok" label="A sentence label for the checkbox, which wraps onto a second line on a phone." />
            <div className="actions" ref={pay}>
              <Button type="submit">Submit to see the summary</Button>
              <Button variant="secondary" busy={busy} busyLabel="Opening the secure payment page..." onClick={() => setBusy(true)}>Busy state</Button>
              <Button disabled reason={`${S} reason beside a disabled action.`}>Disabled</Button>
            </div>
            <Notice tone="ok">Done. A success notice with role status.</Notice>
            <Seg label="Pay bar on phones" value={payBar ? 'on' : 'off'} onChange={(v) => setPayBar(v === 'on')} options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }]} />
          </form>
        </div>
      </section>

      <section className="stage sec" id="controls" aria-labelledby="h-controls">
        <div className="wrap">
          <h2 className="t-head" id="h-controls">Controls on the stage</h2>
          <div className="sec__body flow">
            <Actions>
              <ButtonLink to="/adapter">Primary</ButtonLink>
              <ButtonLink to="/demo" variant="secondary">Secondary</ButtonLink>
              <ButtonLink to="/demo" variant="secondary" size="sm">Small</ButtonLink>
              <ButtonLink to="/demo" disabled reason={`${S} reason.`}>Disabled link</ButtonLink>
            </Actions>
            <p className="links">
              <a className="link link--standalone" href="#controls">Standalone link</a>
              <a className="link link--quiet link--standalone" href="#controls">Quiet link</a>
            </p>
            <Seg label="Engine" value={engine} onChange={setEngine} options={[{ value: 'on', label: 'Running' }, { value: 'off', label: 'Off' }]} />
            <div className="buy__qty">
              <span className="buy__qty-label" id="h-qty">Quantity</span>
              <Qty value={qty} min={1} max={3} onChange={setQty} labelledBy="h-qty" fewer="Fewer" more="More" />
            </div>
          </div>
        </div>
      </section>

      <section className="raised sec sec--end" aria-labelledby="h-raised">
        <div className="wrap">
          <h2 className="t-head" id="h-raised">Raised</h2>
          <div className="sec__body flow">
            <Actions>
              <ButtonLink to="/adapter" variant="secondary">Secondary on raised</ButtonLink>
            </Actions>
            <div className="testbar raised" role="note"><span className="dot dot--warn" aria-hidden="true" /><span>{site.bars.test}</span></div>
          </div>
        </div>
      </section>

      <R1Layer lang={lang} />

      <R1Plus lang={lang} band={band} setBand={setBand} />

      <section className="paper" id="lost" aria-label="404">
        <Lost />
      </section>

      {payBar ? (
        <PayBar label="Total" figure={`${S} RM`} watch={pay}>
          <Button>Pay</Button>
        </PayBar>
      ) : null}
      <NextBar />
    </>
  );
}

const params = new URLSearchParams(window.location.search);
const lang = params.get('lang') === 'ms' ? 'ms' : 'en';
const route = routeById(params.get('route') ?? 'adapter') ?? routeById('adapter');
const page = { route, lang, path: window.location.pathname + window.location.search, params: {} };

// Links leave the harness for the real page: the preloader refuses, so the router loads the page normally.
setPreloader(() => Promise.reject(new Error('harness')));

Promise.all(['site', 'lost', 'commerce', ...route.words].map((id) => loadWords(id, lang))).then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Router>
        <PageContext.Provider value={page}>
          <Layout>
            <Harness />
          </Layout>
        </PageContext.Provider>
      </Router>
    </StrictMode>,
  );
});
