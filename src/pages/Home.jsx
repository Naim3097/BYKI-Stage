import { useState } from 'react';
import adapter from '../assets/art/adapter.webp';
import road from '../assets/art/road.webp';
import Instrument from '../components/Instrument.jsx';
import {
  Button, ChevRight, Chevrons, Facts, Figures, Label, Phone, PhoneStack, Rows, Statement, Steps, TextLink,
} from '../components/kit.jsx';
import { useShot } from '../data/screens.js';
import { Go, useLocale, usePage } from '../i18n.jsx';

// The other features, in the order the wording files list them: the screen each shows, and where it leads.
const more = [
  ['service', '/app#service'],
  ['history', '/app#history'],
  ['readiness', '/app#tests'],
  ['freeze', '/app#tests'],
  ['otherHome', '/app#language'],
  ['settings', '/app#privacy'],
];

function More({ t }) {
  const shot = useShot();
  const [active, setActive] = useState(0);
  return (
    <div className="wrap split split--flip">
      <div className="split__text copy" data-reveal>
        <Label>{t.label}</Label>
        <Statement point={t.h} />
        <ul className="rows">
          {t.rows.map(([name, note], i) => (
            <li key={name}>
              <Go className={`row${i === active ? ' is-on' : ''}`} to={more[i][1]}
                onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}>
                <span className="row__name">{name}</span>
                <span className="row__note">{note}</span>
                <ChevRight className="row__chev" />
              </Go>
            </li>
          ))}
        </ul>
      </div>
      <div className="split__media" data-reveal style={{ '--delay': '80ms' }}>
        <PhoneStack screens={more.map(([name]) => shot(name))} active={active} />
      </div>
    </div>
  );
}

const rows = (items) => items.map(([name, note]) => ({ name, note }));

export default function Home() {
  const { c } = useLocale();
  const t = c.home;
  const shot = useShot();
  usePage(t.meta);

  return (
    <>
      {/* The hero: BYKI's line, then what BYKI is. */}
      <section className="hero">
        <div className="wrap hero__in">
          <div className="copy hero__copy">
            <Label>{t.hero.label}</Label>
            <Statement as="h1" size="xl" quiet={t.hero.quiet} point={t.hero.point} />
            <p className="lead">{t.hero.lead}</p>
            <div className="actions">
              <Button to="/adapter#order">{c.site.order}</Button>
              <Button to="/app" kind="glass">{t.hero.app}</Button>
            </div>
            <p className="small">{t.hero.note}</p>
          </div>
          <div className="hero__stage">
            <div className="hero__unit">
              <Chevrons count={4} from={0.62} to={0} />
              <img src={adapter} alt={c.site.adapterAlt} width="434" height="561" />
            </div>
            <Phone {...shot('home')} eager />
          </div>
        </div>
      </section>

      {/* Check my car. */}
      <section className="section section--line">
        <div className="wrap split">
          <div className="split__media" data-reveal>
            <Phone {...shot('checking')} />
          </div>
          <div className="split__text copy" data-reveal style={{ '--delay': '80ms' }}>
            <Label>{t.check.label}</Label>
            <Statement point={t.check.h} />
            <p className="lead">{t.check.lead}</p>
            <Rows items={rows(t.check.rows)} />
            <TextLink to="/app#check">{t.check.link}</TextLink>
          </div>
        </div>
      </section>

      {/* Fault codes. */}
      <section className="section section--flush">
        <div className="wrap split split--flip">
          <div className="split__text copy" data-reveal>
            <Label>{t.codes.label}</Label>
            <Statement point={t.codes.h} />
            <p className="lead">{t.codes.lead}</p>
            <Facts items={t.codes.facts} />
            <TextLink to="/obd2#codes">{t.codes.link}</TextLink>
          </div>
          <div className="split__media" data-reveal style={{ '--delay': '80ms' }}>
            <Phone {...shot('code')} />
          </div>
        </div>
        <div className="wrap home__figures" data-reveal>
          <Figures items={t.codes.figures} />
        </div>
      </section>

      {/* Live Data: the panel is the picture. */}
      <section className="section section--line">
        <div className="wrap live">
          <div className="copy" data-reveal>
            <Label>{t.live.label}</Label>
            <Statement point={t.live.h} />
            <p className="lead">{t.live.lead}</p>
            <TextLink to="/app#live">{t.live.link}</TextLink>
          </div>
          <div data-reveal style={{ '--delay': '80ms' }}>
            <Instrument />
          </div>
        </div>
      </section>

      {/* Drive Mode: the one part of the page at night. */}
      <section className="section night drive">
        <img className="drive__road" src={road} alt="" width="786" height="837" loading="lazy" />
        <div className="wrap split split--flip">
          <div className="split__text copy" data-reveal>
            <Label>{t.drive.label}</Label>
            <Statement point={t.drive.h} />
            <p className="lead">{t.drive.lead}</p>
            <Rows items={rows(t.drive.rows)} />
            <p className="small">{t.drive.note}</p>
          </div>
          <div className="split__media" data-reveal style={{ '--delay': '80ms' }}>
            <Phone night {...shot('drive')} />
          </div>
        </div>
      </section>

      {/* Ask a mechanic. */}
      <section className="section">
        <div className="wrap split">
          <div className="split__media" data-reveal>
            <Phone {...shot('resultsFault')} />
          </div>
          <div className="split__text copy" data-reveal style={{ '--delay': '80ms' }}>
            <Label>{t.ask.label}</Label>
            <Statement point={t.ask.h} />
            <p className="lead">{t.ask.lead}</p>
            <TextLink to="/app#ask">{t.ask.link}</TextLink>
          </div>
        </div>
      </section>

      {/* The other features. */}
      <section className="section section--line">
        <More t={t.more} />
      </section>

      {/* The adapter. */}
      <section className="section section--line">
        <div className="wrap split">
          <div className="split__media adapter-stage" data-reveal>
            <Chevrons count={3} from={0.5} to={0} className="adapter-stage__chevrons" />
            <img src={adapter} alt={c.site.adapterAlt} width="434" height="561" loading="lazy" />
          </div>
          <div className="split__text copy" data-reveal style={{ '--delay': '80ms' }}>
            <Label>{t.adapter.label}</Label>
            <Statement point={t.adapter.h} />
            <p className="lead">{t.adapter.lead}</p>
            <Facts items={t.adapter.facts} />
            <div className="actions">
              <Button to="/adapter#order">{c.site.order}</Button>
              <Button to="/adapter#specifications" kind="glass">{t.adapter.spec}</Button>
            </div>
          </div>
        </div>
      </section>

      {/* Getting started. */}
      <section className="section section--line">
        <div className="wrap start">
          <div className="copy" data-reveal>
            <Label>{t.start.label}</Label>
            <Statement point={t.start.h} />
            <p className="lead">{t.start.lead}</p>
            <div className="actions">
              <Button to="/compatibility" kind="glass">{t.start.check}</Button>
            </div>
          </div>
          <div data-reveal style={{ '--delay': '80ms' }}>
            <Steps items={t.start.steps} />
            <div className="start__link"><TextLink to="/guide">{t.start.link}</TextLink></div>
          </div>
        </div>
      </section>

      {/* The close. */}
      <section className="section section--line close">
        <div className="wrap close__in" data-reveal>
          <div className="copy">
            <Statement point={t.close.h} />
            <p className="lead">{t.close.text}</p>
          </div>
          <div className="actions">
            <Button to="/adapter#order">{c.site.order}</Button>
            <Button to="/support" kind="glass">{t.close.support}</Button>
          </div>
        </div>
      </section>
    </>
  );
}
