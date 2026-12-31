// / and /ms: Home, the launch Home (R1+, refinement plan §4.1; rulings C51 to C53, C59). Owner: the Home page
// builder. Contract: docs/revamp/build/contracts.md.
//
// Seven blocks (C51): the hero (stage); #why (graphite); the story "Plug in. Scan. Understand." (paper; the old
// #plug-in, #scan and #understand ids are its three columns); the band (Ask a mechanic, its MessageCard crossing
// into #fits); #fits (mist, the quick check); #get (paper, the purchase section with the two limits in every
// state and the old #limits id); the footer. The ledger is gone: /adapter#reads and /how-it-works#limits keep it.
// - The hero: K1 full frame through src/data/media.js (ruling 18: no render note), and in its picture box a
//   PhoneFrame with the results-open design screen and one FloatChip repeating that screen's "Cooling" row; the
//   app.screens note closes the words (C41, C53). K1 keeps the hero's preload (the LCP); the screen is eager
//   without priority.
// - The hero's primary is the header action for the build's commerce state (03b §6.14): "Check compatibility"
//   until the store opens, "Buy BYKI OBD" after.
// - The story keeps the demo's Teaser in the site font (C6, C51); the page adds the limit line after the card.
// - #get is the buy module, compact, with bridge (contracts §6; C59). Every commerce state, and C29's pre-launch
//   block with its BYKI Community primary, is the buy module's own; no price is ever typed here. The next-action
//   bar steps aside while it is in view.
// - The quick check (#fits) sends make, year and fuel to /compatibility as query parameters (03 §3.2). On the
//   page it answers only what 03b §6.3 decides from the fuel or an unknown year; the threshold year and the
//   tested cars live with the full checker (rulings C10 and C20), so no year rule is printed here.
// - Edges (C59, CSS only): a ramp from the stage into #why, the port drawing crossing up into #why, the card
//   crossing into #fits, the product tile crossing into #fits.
// - Motion: M1 (the hero picture), M2 (the port's pins), M3 (the example check's scan pass), once each.
// - JavaScript budget (07 §14: 75,000 B gzip; Home is the heaviest content page): the quick check's three
//   selects are written here with the exact markup of Form.jsx's <Field as="select">, so Home does not load
//   the whole form kit (radios, checkbox, error summary, notice) for three selects. See request home-004.
import '../styles/pages/home.css';
import { useState } from 'react';
import { Hero } from '../components/Hero.jsx';
import { Chapter, Ledger } from '../components/Sections.jsx';
import { Band } from '../components/Band.jsx';
import { Connector } from '../components/Connector.jsx';
import { Limit, Status } from '../components/Rows.jsx';
import { Actions, Button, ButtonLink } from '../components/Button.jsx';
import { NextBar } from '../components/Bars.jsx';
import { Text } from '../components/Text.jsx';
import { Link, localize, navigate } from '../components/Link.jsx';
import { useAction } from '../components/Header.jsx';
import { PhoneFrame } from '../components/PhoneFrame.jsx';
import { FloatChip } from '../components/FloatChip.jsx';
import { MessageCard } from '../components/MessageCard.jsx';
import { Teaser } from '../demo/Teaser.jsx';
import { BuyModule, Limits } from '../commerce/BuyModule.jsx';
import { device } from '../data/media.js';
import screenEn from '../assets/img/app/screen-results-open.js';
import screenMs from '../assets/img/app/screen-ms-results-open.js';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';

/** 06 §3.2, slot H1: K1's rendered width. Below 1024 px the picture block is 92vw tall (at most 440 px, see
    home.css) and K1 covers it at 16:9; from 1024 px K1 is full frame, right-aligned, 56vw wide. */
const HERO_SIZES = '(max-width: 478px) 164vw, (max-width: 781px) 782px, (max-width: 1023px) 100vw, 56vw';

/** The story's columns keep the old chapters' ids, so deep links still land (plan §4.1, C51). */
const STORY = ['plug-in', 'scan', 'understand'];

/** The quick check's years, newest first (03b §6.3), then "I don't know". */
const YEARS = Array.from({ length: 2027 - 1995 + 1 }, (_, i) => String(2027 - i));
const FUELS = ['petrol', 'diesel', 'hybrid', 'phev', 'ev'];

/** Hyphenated words in headings and plain lines never break at the hyphen ("kira-kira"). */
function keepHyphens(text) {
  if (!text || !text.includes('-')) return text;
  return text.split(/(\S+-\S+)/).map((part, i) => (i % 2 ? <span key={i} className="u-nowrap">{part}</span> : part));
}

/** The H1: the line with its lit phrase (one per view). */
function LitLine({ title, lit }) {
  const at = lit ? title.indexOf(lit) : -1;
  if (at < 0) return title;
  return <>{title.slice(0, at)}<span className="lit">{lit}</span>{title.slice(at + lit.length)}</>;
}

/**
 * 03b §6.3's verdict, where the fuel or an unknown year settles it: Not supported (diesel, plug-in hybrid,
 * electric) and Not tested yet (petrol hybrid; a petrol car without its year). Otherwise null: the full
 * checker answers.
 */
function verdictFor(fuel, year) {
  if (fuel === 'diesel' || fuel === 'phev' || fuel === 'ev') return { text: fuel, word: 'notSupported', tone: 'none', next: true };
  if (fuel === 'hybrid') return { text: 'hybrid', word: 'notTested', tone: 'warn' };
  if (fuel === 'petrol' && year === 'unknown') return { text: 'unknown', word: 'notTested', tone: 'warn' };
  return null;
}

/**
 * One select of the quick check: the markup <Field as="select"> renders for a label and options with no hint,
 * error or optional mark (src/components/Form.jsx; 02 §9.14), styled by components.css. Kept here for the
 * JavaScript budget (see the header); if Field's markup changes, change this with it.
 */
function Select({ id, label, options, ...rest }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <select {...rest} id={id} className="field__input">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function QuickCheck({ w, label, open }) {
  const { lang } = usePage();
  const [car, setCar] = useState({ make: '', year: '', fuel: '' });
  const f = w.form;
  const action = localize('/compatibility', lang);
  const v = verdictFor(car.fuel, car.year);
  const change = (key) => (e) => setCar((c) => ({ ...c, [key]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    const q = new URLSearchParams();
    for (const key of ['make', 'year', 'fuel']) if (car[key]) q.set(key, car[key]);
    const qs = q.toString();
    navigate(qs ? `${action}?${qs}` : action);
  };
  const choose = { value: '', label: f.choose };
  return (
    <form className="qc" action={action} method="get" onSubmit={submit} aria-labelledby="fits-h">
      <div className="qc__fields">
        <Select
          id="qc-make" name="make" label={f.make} value={car.make} onChange={change('make')}
          options={[choose, ...f.makes.map((m) => ({ value: m.toLowerCase(), label: m })), { value: 'other', label: f.otherMake }]}
        />
        <Select
          id="qc-year" name="year" label={f.year} value={car.year} onChange={change('year')}
          options={[choose, ...YEARS.map((y) => ({ value: y, label: y })), { value: 'unknown', label: f.unknownYear }]}
        />
        <Select
          id="qc-fuel" name="fuel" label={f.fuel} value={car.fuel} onChange={change('fuel')}
          options={[choose, ...FUELS.map((k) => ({ value: k, label: f.fuels[k] }))]}
        />
      </div>
      <div className="qc__out" aria-live="polite">
        {v ? (
          <>
            <p className="qc__word"><Status tone={v.tone}>{w.verdict[v.word]}</Status></p>
            <p className="qc__text">{w.verdict[v.text]}</p>
            {v.next ? <p className="qc__more">{w.verdict.next}</p> : null}
          </>
        ) : null}
      </div>
      <p className="t-note">{f.note}</p>
      <Actions>
        {/* The quick check leads while ordering is closed; once it opens, #get's "Buy BYKI OBD" leads and this
            button is the outline (key screen home.html: data-primary-in="closed soldout paused"). */}
        <Button type="submit" variant={open ? 'secondary' : 'primary'} yieldTo={!open}>{label}</Button>
      </Actions>
    </form>
  );
}

export default function Home() {
  const { lang } = usePage();
  const w = useWords('home');
  const s = useWords('site');
  const action = useAction();

  return (
    <>
      {/* 1. Hero: claim, conditions, action (02 §9.4); K1 with the phone and its chip in the picture box (plan
          §4.1 §1). The app.screens note closes the words (columns 1 to 5 from 1024 px), in .hero__note: in the
          picture box it would cover K1 or the phone on phones (Malay at 360 px). */}
      <Hero
        image={device.image} alt={device.alt[lang]} sizes={HERO_SIZES} labelledBy="hero-h"
        aside={(
          <>
            <PhoneFrame
              screen={lang === 'ms' ? screenMs : screenEn} alt={w.hero.screen} tilt={-12} size="lg" eager
              className="hero__phone"
            />
            <FloatChip tone="ok" className="hero__chip">{w.hero.chip}</FloatChip>
          </>
        )}
      >
        <h1 className="hero__title" id="hero-h" lang="ms"><LitLine title={w.hero.title} lit={w.hero.lit} /></h1>
        {w.hero.lead ? <p className="hero__lead t-lead">{keepHyphens(w.hero.lead)}</p> : null}
        <Text as="p" className="hero__req" text={w.hero.req} />
        <Actions stack className="hero__actions">
          <ButtonLink to={action.to}>{action.label}</ButtonLink>
          <ButtonLink to="/demo" variant="secondary">{s.actions.demo}</ButtonLink>
        </Actions>
        {w.hero.note ? <p className="hero__note">{w.hero.note}</p> : null}
      </Hero>

      {/* 2. #why (graphite): the problem, answer first, and the four systems a check covers as HTML pins. */}
      <Chapter id="why" surface="graphite" end labelledBy="why-h">
        <div className="why">
          <div className="flow">
            <h2 className="t-head" id="why-h">{w.why.title}</h2>
            <Text as="p" className="u-t2" text={w.why.text} />
          </div>
          {w.why.pins ? <ul className="why__pins">{w.why.pins.split(' · ').map((p) => <li key={p}>{p}</li>)}</ul> : null}
        </div>
      </Chapter>

      {/* 3. The story (paper): the method line as three columns, each a heading of the method (English on both
          versions until the owner approves the Malay, 03b §3), one line and its proof: the port drawing (M2),
          the teaser's example check (M3) and its code card with the limit line. */}
      <Chapter surface="paper" end className="story">
        <ol className="story__cols">
          {w.story.map((c, i) => (
            <li key={STORY[i]} className="story__col" id={STORY[i]}>
              <h2 className="story__h" lang="en">{c.title}</h2>
              <Text as="p" className="u-t2" text={c.text} />
              <div className="story__fig">
                {i === 0 ? <Connector title={c.port} /> : null}
                {i === 1 ? <Teaser extract="scan" /> : null}
                {i === 2 ? <><Teaser extract="understand" />{c.limit ? <Limit className="code__limit">{c.limit}</Limit> : null}</> : null}
              </div>
            </li>
          ))}
        </ol>
      </Chapter>

      {/* 4. Ask a mechanic: the page's one band (02 §7.4, §9.18), no buttons on it, and on its bright half the
          MessageCard, crossing its lower edge into #fits (C52, C59). The Malay line is ruling 15's sentence in the
          same element (C16), set as a sentence (long). */}
      <Band
        line={w.ask.line} long={w.ask.line.split(' ').length > 5} labelledBy="ask-h"
        aside={<MessageCard words={w.ask.card} className="ask__card" />}
      >
        <h2 className="t-sub" id="ask-h">{keepHyphens(w.ask.title)}</h2>
        <Text as="p" text={w.ask.text} />
      </Band>

      {/* 5. Will it work: the question, the honest rule, the old site's guide link (03 §5.2 keeps
          home.start.link, ruling 4) and the quick check. */}
      <Chapter id="fits" surface="mist" end labelledBy="fits-h">
        <Ledger
          a={(
            <div className="flow">
              <h2 className="t-head" id="fits-h">{keepHyphens(w.fit.title)}</h2>
              <Text as="p" className="u-t2" text={w.fit.text} />
              <p><Link className="link link--standalone" to="/guide">{w.fit.guide}</Link></p>
            </div>
          )}
          b={<QuickCheck w={w.fit} label={s.actions.compatibility} open={action.open} />}
        />
      </Chapter>

      {/* 6. Buy: the compact buy module on paper, its tile crossing up into #fits (bridge, C59), every commerce state (02 §9.10; C29 until the store opens), then
          the two limits in every state (C51, amending C19), which also hold the old #limits id. */}
      <Chapter id="get" surface="paper" end data-aside="">
        <BuyModule variant="compact" bridge />
        <div className="get__limits" id="limits"><Limits /></div>
      </Chapter>

      <NextBar />
    </>
  );
}
