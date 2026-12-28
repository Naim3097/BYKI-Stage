import road from '../assets/art/road.webp';
import { Button, Facts, Label, Phone, Spec, Statement, TextLink } from '../components/kit.jsx';
import { PageHead } from '../components/page.jsx';
import { useShot } from '../data/screens.js';
import { useLocale, usePage } from '../i18n.jsx';
import { site } from '../site.config.js';

/** One feature of the app: what it does, and the screens that show it. */
function Feature({ id, words, shots, flip, night, children }) {
  const shot = useShot();
  return (
    <section className={`section feature${night ? ` night drive${flip ? '' : ' drive--left'}` : ''}`} id={id}>
      {night && <img className="drive__road" src={road} alt="" width="786" height="837" loading="lazy" />}
      <div className={`wrap split${flip ? ' split--flip' : ''}`}>
        <div className="split__media" data-reveal>
          {shots.length > 1
            ? <div className="pair">{shots.map((s) => <Phone key={s} {...shot(s)} night={night} />)}</div>
            : <Phone {...shot(shots[0])} night={night} />}
        </div>
        <div className="split__text copy" data-reveal style={{ '--delay': '80ms' }}>
          <Label>{words.label}</Label>
          <Statement point={words.h} />
          <p className="lead">{words.text}</p>
          {words.facts && <Facts items={words.facts} />}
          {words.note && <p className="small">{words.note}</p>}
          {children}
        </div>
      </div>
    </section>
  );
}

export default function AppPage() {
  const { c } = useLocale();
  const t = c.app;
  const f = t.features;
  const shot = useShot();
  usePage(t.meta);

  return (
    <>
      <PageHead
        label={t.head.label}
        title={t.head.h}
        lead={t.head.lead}
        media={(
          <div className="pair page-head__pair">
            <Phone {...shot('home')} eager />
            <Phone {...shot('results')} eager />
          </div>
        )}
      >
        <div className="actions">
          {site.playStore
            ? <Button href={site.playStore}>{t.head.play}</Button>
            : <Button to="/adapter#order">{c.site.order}</Button>}
          <Button to="/guide" kind="glass">{t.head.guide}</Button>
        </div>
        {!site.playStore && <p className="small">{t.head.soon}</p>}
      </PageHead>

      <Feature id="check" words={f.check} shots={['checking']} />

      <Feature id="results" words={f.results} shots={['results', 'resultsOpen']} flip />

      <Feature id="codes" words={f.codes} shots={['resultsFault', 'code']}>
        <TextLink to="/obd2#codes">{f.codes.link}</TextLink>
      </Feature>

      <Feature id="live" words={f.live} shots={['live', 'reading']} flip />

      <Feature id="drive" words={f.drive} shots={['drive']} night />

      <Feature id="ask" words={f.ask} shots={['resultsFault']} flip />

      <Feature id="service" words={f.service} shots={['service', 'history']}>
        <span id="history" />
      </Feature>

      <Feature id="tests" words={f.tests} shots={['readiness', 'freeze']} flip>
        <TextLink to="/obd2#tests">{f.tests.link}</TextLink>
      </Feature>

      <Feature id="language" words={f.language} shots={['otherHome', 'otherResults']} />

      <Feature id="privacy" words={f.privacy} shots={['settings']} flip>
        <TextLink to="/privacy">{f.privacy.link}</TextLink>
      </Feature>

      <section className="section section--line" id="specifications">
        <div className="wrap band">
          <div className="copy" data-reveal>
            <Label>{t.spec.label}</Label>
            <Statement point={t.spec.h} />
            <p className="lead">{t.spec.lead}</p>
            <div className="actions">
              <Button to="/compatibility" kind="glass">{t.spec.button}</Button>
            </div>
          </div>
          <div data-reveal style={{ '--delay': '80ms' }}>
            <Spec rows={t.spec.rows} />
          </div>
        </div>
      </section>

      <section className="section section--line">
        <div className="wrap" data-reveal>
          <Statement size="m" point={t.scope.h} />
          <div className="two scope">
            <div>
              <Label>{t.scope.yesLabel}</Label>
              <ul className="plain">
                {t.scope.yes.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </div>
            <div>
              <Label>{t.scope.noLabel}</Label>
              <ul className="plain plain--no">
                {t.scope.no.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
