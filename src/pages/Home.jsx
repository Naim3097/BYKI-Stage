// / and /ms: Home, "The reveal" (03b §6.1; 02 §12; key screen docs/revamp/direction/final/home.html).
// Owner: the Home page builder. Contract: docs/revamp/build/contracts.md.
//
// Sections in the key screen's order (ruling C7): the hero; the light is on (#why); the method line;
// chapter 1, plug in (#plug-in); chapter 2, check (#scan); chapter 3, understand (#understand); the band
// (Ask a mechanic); what you get and what BYKI reads (#limits); will it work (#fits); buy (#get); then the
// phone's next-action bar.
// - The hero's primary is the header action for the build's commerce state (03b §6.14): "Check compatibility"
//   until the store opens, "Buy BYKI OBD" after. The device picture comes only through src/data/media.js
//   (ruling 18: no render note).
// - #scan and #understand import the demo's Teaser (ruling C6); the page adds the limit line after the card.
// - #get is the buy module, compact (contracts §6). Every commerce state, and C29's pre-launch block with its
//   BYKI Community primary, is the buy module's own; no price is ever typed here. The next-action bar steps
//   aside while it is in view.
// - The quick check (#fits) sends make, year and fuel to /compatibility as query parameters (03 §3.2). On the
//   page it answers only what 03b §6.3 decides from the fuel or an unknown year; the threshold year and the
//   tested cars live with the full checker (rulings C10 and C20), so no year rule is printed here.
// - Motion: M1 (the hero picture), M2 (the port's pins), M3 (the example check's scan pass), once each.
// - JavaScript budget (07 §14: 75,000 B gzip; Home is the heaviest content page): the quick check's three
//   selects are written here with the exact markup of Form.jsx's <Field as="select">, so Home does not load
//   the whole form kit (radios, checkbox, error summary, notice) for three selects. See request home-004.
import '../styles/pages/home.css';
import { useState } from 'react';
import { Hero } from '../components/Hero.jsx';
import { Chapter, Take, Ledger } from '../components/Sections.jsx';
import { Band } from '../components/Band.jsx';
import { Connector } from '../components/Connector.jsx';
import { Readout, Marks } from '../components/Readout.jsx';
import { Rows, Row, DotRow, Limit, Status } from '../components/Rows.jsx';
import { Actions, Button, ButtonLink } from '../components/Button.jsx';
import { NextBar } from '../components/Bars.jsx';
import { Text } from '../components/Text.jsx';
import { Link, localize, navigate } from '../components/Link.jsx';
import { useAction } from '../components/Header.jsx';
import { Teaser } from '../demo/Teaser.jsx';
import { BuyModule } from '../commerce/BuyModule.jsx';
import { device } from '../data/media.js';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';

/** 06 §3.2, slot H1: the phone band's rendered width (height x 16/9; Home's band is 62vw tall below 768 px,
    see home.css), then the full-bleed stage. */
const HERO_SIZES = '(max-width: 710px) 111vw, (max-width: 781px) 782px, 100vw';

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
      {/* 1. Hero: claim, conditions, action (02 §9.4). */}
      <Hero image={device.image} alt={device.alt[lang]} sizes={HERO_SIZES} labelledBy="hero-h">
        <h1 className="hero__title" id="hero-h" lang="ms"><LitLine title={w.hero.title} lit={w.hero.lit} /></h1>
        {w.hero.lead ? <p className="hero__lead t-lead">{keepHyphens(w.hero.lead)}</p> : null}
        <Text as="p" className="hero__req" text={w.hero.req} />
        {w.hero.limit ? <Limit className="hero__limit">{w.hero.limit}</Limit> : null}
        <Actions stack className="hero__actions">
          <ButtonLink to={action.to}>{action.label}</ButtonLink>
          <ButtonLink to="/demo" variant="secondary">{s.actions.demo}</ButtonLink>
        </Actions>
      </Hero>

      {/* 2. The light is on: the page's one XL readout and its one set of corner marks. */}
      <Chapter id="why" surface="stage" take labelledBy="why-h">
        <Take middle proof={<Marks><Readout xl label={w.light.label} dot="warn" figure={w.light.figure} /></Marks>}>
          <h2 className="t-head" id="why-h">{keepHyphens(w.light.title)}</h2>
          <Text as="p" className="u-t2" text={w.light.text} />
          <p><Link className="link link--standalone" to="/obd2#light">{w.light.link}</Link></p>
        </Take>
      </Chapter>

      {/* The method line, once. English on both versions until N-1 is approved (03b §3). */}
      <div className="stage sec--take">
        <div className="wrap">
          <p className="method__line" lang="en"><LitLine title={w.method} lit={w.methodLit} /></p>
        </div>
      </div>

      {/* 3. Chapter 1: the port drawing; pins 4, 5 and 16 take light once (M2). */}
      <Chapter id="plug-in" surface="stage" take labelledBy="plug-h">
        <Take middle proof={<Connector title={w.plug.port} caption={w.plug.caption} />}>
          <h2 className="t-head" id="plug-h">{keepHyphens(w.plug.title)}</h2>
          <Text as="p" className="u-t2" text={w.plug.text} />
          <p><Link className="link link--standalone" to="/compatibility#port">{w.plug.link}</Link></p>
        </Take>
      </Chapter>

      {/* 4. Chapter 2: the demo teaser's example check (one scan pass, M3), proof on the right. */}
      <Chapter id="scan" surface="stage" take labelledBy="scan-h">
        <Take flip middle proof={<Teaser extract="scan" />}>
          <h2 className="t-head" id="scan-h">{keepHyphens(w.check.title)}</h2>
          <Text as="p" className="u-t2" text={w.check.text} />
          <p><Link className="link link--standalone" to="/guide#check">{w.check.link}</Link></p>
        </Take>
      </Chapter>

      {/* 5. Chapter 3: the code card in the page language with the other language as its subtitle, then the limit. */}
      <Chapter id="understand" surface="stage" take end labelledBy="und-h">
        <Take
          proof={(
            <>
              <Teaser extract="understand" />
              {w.codes.limit ? <Limit className="code__limit">{w.codes.limit}</Limit> : null}
            </>
          )}
        >
          <h2 className="t-head" id="und-h">{keepHyphens(w.codes.title)}</h2>
          <Text as="p" className="u-t2 sec__lead" text={w.codes.lead} />
          <Rows className="codes__facts">
            {w.codes.facts.filter((r) => r.desc).map((r) => <Row key={r.title} title={r.title} desc={r.desc} />)}
          </Rows>
          <p className="links sec__body">
            <Link className="link link--standalone" to="/demo?step=understand">{w.codes.demo}</Link>
            <Link className="link link--quiet link--standalone" to="/obd2#codes">{w.codes.read}</Link>
          </p>
        </Take>
      </Chapter>

      {/* 6. Ask a mechanic: the page's one band (02 §7.4, §9.18), no buttons on it. The Malay line is ruling
          15's sentence in the same element (C16), set as a sentence (long). */}
      <Band line={w.ask.line} long={w.ask.line.split(' ').length > 5} labelledBy="ask-h">
        <h2 className="t-sub" id="ask-h">{keepHyphens(w.ask.title)}</h2>
        <Text as="p" text={w.ask.text} />
        <p><Link className="link link--standalone" to="/app#ask">{w.ask.link}</Link></p>
      </Band>

      {/* 7. What you get and what BYKI reads: a ledger on paper. */}
      <Chapter surface="paper">
        <Ledger
          a={(
            <>
              <h2 className="t-head" id="have-h">{keepHyphens(w.get.title)}</h2>
              <Rows className="ledger__rows" labelledBy="have-h">
                {w.get.rows.filter((r) => r.desc).map((r) => <Row key={r.title} title={r.title} desc={<Text text={r.desc} />} />)}
              </Rows>
            </>
          )}
          b={(
            <>
              <h2 className="t-head" id="limits">{keepHyphens(w.limits.title)}</h2>
              <h3 className="t-sub ledger__h3" id="reads-h">{w.limits.yesTitle}</h3>
              <Rows labelledBy="reads-h">
                {w.limits.yes.filter(Boolean).map((t) => <DotRow key={t} tone="ok">{t}</DotRow>)}
              </Rows>
              <h3 className="t-sub ledger__h3" id="noread-h">{w.limits.noTitle}</h3>
              <Rows labelledBy="noread-h">
                {w.limits.no.filter(Boolean).map((t) => <DotRow key={t} tone="none">{t}</DotRow>)}
              </Rows>
            </>
          )}
        />
      </Chapter>

      {/* 8. Will it work: the question, the honest rule, the old site's guide link (03 §5.2 keeps
          home.start.link, ruling 4) and the quick check. */}
      <Chapter id="fits" surface="paper" labelledBy="fits-h">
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

      {/* 9. Buy: the compact buy module on paper, every commerce state (02 §9.10; C29 until the store opens). */}
      <Chapter id="get" surface="paper" end data-aside="">
        <BuyModule variant="compact" />
      </Chapter>

      <NextBar />
    </>
  );
}
