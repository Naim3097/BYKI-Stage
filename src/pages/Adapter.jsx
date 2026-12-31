// /adapter and /ms/adapter: BYKI OBD, the product and buy page, "The object study" (03b §6.2; 02 §12;
// key screen direction/final/product.html). Owner: the adapter page builder.
//
// Sections in the key screen's order (ruling C7): the hero (#overview), the chapter row, Buy (#order),
// What BYKI reads (#reads), Will it work with my car (#fitting), Why buy BYKI OBD, Specifications, Warranty,
// Questions, then the phone's next-action bar.
// - R1+ (plan §4.2): #box is gone. Its rows live in the purchase section (BUY's "In the box: {fact:adapter.box}."
//   line, in every state) and in the sections below; the alias sends /adapter#box to #order. #reads holds the
//   ledger's content: the scope, the four systems of a check and what BYKI does not read, as rows with status dots
//   in the surface's ink roles. #questions: at most 6, each answer at most 40 words; #iphone is the iPhone answer.
//   Word cuts toward 430 words (head 45, #reads 70, #specifications 60 with no lead, #questions 90).
// - #lights stays out until the owner confirms the retail unit's lights (Q7; 06 A3), and so does its chapter.
// - The buy module renders every commerce state; this page gives it its section, id and surface (contracts §6).
// - Device pictures come only through src/data/media.js (ruling 18: no render note).
// - Every value in the specifications is a fact; rows, lines and table rows whose fact is empty are left out
//   (ruling 16, C10), so nothing in brackets ever shows.
// - Motion: M1 on the hero picture only (02 §12). The second "Check compatibility" (#fitting) yields to an
//   earlier primary in view (02 §12.3).
// - Until the store opens (ruling C29) nothing on this page sells: #order is the buy module's pre-launch block,
//   whose primary leads to /community, and the hero's primary is the header's state action (useAction():
//   "Check compatibility" while the commerce hint is closed, "Buy BYKI OBD" to #order once it is open; request
//   adapter-002 covers the hours between an open deployment and the opening), so no other link is a buy link.
// - #fitting carries the A4 picture (generated/manifest.md §1): a framed figure on paper with its C22
//   caption, beside the words from 1024 px (a 16:9 crop of the same file) and under the H2 on phones (3:2).
import '../styles/pages/adapter.css';
import { Hero } from '../components/Hero.jsx';
import { Chapters } from '../components/Chapters.jsx';
import { Chapter, Ledger } from '../components/Sections.jsx';
import { Rows, Row, DotRow, Limit } from '../components/Rows.jsx';
import { Spec } from '../components/Spec.jsx';
import { Questions } from '../components/Questions.jsx';
import { Actions, ButtonLink } from '../components/Button.jsx';
import { BuyBar } from '../commerce/BuyBar.jsx';
import { Picture } from '../components/Picture.jsx';
import { Text } from '../components/Text.jsx';
import { Link } from '../components/Link.jsx';
import { useAction } from '../components/Header.jsx';
import { BuyModule } from '../commerce/BuyModule.jsx';
import { device } from '../data/media.js';
import fitted from '../assets/img/adapter/adapter-plugged-three-quarter.js';
import { site } from '../site.config.js';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';

/** Old fragments this page still answers to (03 §3.2; ruling C7): care moved to the Guide, box to the purchase section. */
export const aliases = { care: '/guide#care', box: '/adapter#order' };

/**
 * The questions, in 03b §6.2's order, at most 6 (plan §4.2). The open-only ones (delivery, payment, refund) wait for
 * the store; the warranty claim is #warranty's own link.
 */
const QUESTIONS = ['car', 'phones', 'iphone', 'free', 'carWarranty', 'parked'];

/** A words line that may hold a link or **strong**, or null when its fact is empty. */
const rich = (text) => (text ? <Text text={text} /> : null);

/**
 * The A4 figure's rendered width: the column below 1024 px (the page margin is 20 px to 5vw a side), then
 * the ledger's right half (columns 8 to 12 of 12: 36vw), which stops growing with the 1920 px wrap.
 */
const FIT_SIZES = '(min-width: 120rem) 692px, (min-width: 64rem) 36vw, 90vw';

export default function Adapter() {
  const { lang } = usePage();
  const w = useWords('adapter');
  const s = useWords('site');
  // The state's one action, exactly as the header shows it (03 §1.3; C29): "Check compatibility" while the
  // commerce hint is closed, "Buy BYKI OBD" to #order once it is open.
  const action = useAction();

  const chapters = w.meta.chapters.map(({ id, label, short }) => ({ id, label, ...(short && short !== label ? { short } : {}) }));
  // "Help in your language" promises an answer, so it waits for a way to ask (03b §6.2).
  const contact = Boolean(site.email || site.phone || site.whatsapp);

  const faq = QUESTIONS.map((key) => {
    const item = w.faq[key];
    return {
      id: key === 'iphone' ? 'iphone' : undefined, // the #iphone anchor (plan §4.2; contracts 14.3)
      q: item.q,
      a: (
        <>
          <Text as="p" text={item.a} />
          {key === 'car' ? (
            <p><Link className="link link--standalone" to="/compatibility">{s.actions.compatibility}</Link></p>
          ) : null}
        </>
      ),
    };
  });

  return (
    <>
      <Hero image={device.image} alt={device.alt[lang]} id="overview" labelledBy="hero-h">
        <h1 className="hero__title hero__title--page" id="hero-h">{w.hero.title}</h1>
        <Text as="p" className="hero__lead t-lead" text={w.hero.lead} />
        <Text as="p" className="hero__req" text={w.hero.req} />
        {w.hero.limit ? <Limit className="hero__limit">{w.hero.limit}</Limit> : null}
        <Actions stack className="hero__actions">
          <ButtonLink to={action.to}>{action.label}</ButtonLink>
          <ButtonLink to="/demo" variant="secondary">{s.actions.demo}</ButtonLink>
        </Actions>
      </Hero>

      <Chapters items={chapters} />

      {/* Buy: every commerce state (02 §9.10). The next-action bar steps aside while it is in view. */}
      <Chapter id="order" surface="stage" take data-aside="">
        <BuyModule variant="full" />
      </Chapter>

      {/* What BYKI reads (R1+): the scope, the four systems of a check, then what it does not read. Dots use the
          surface's roles, so on paper they are the ink tokens. */}
      <Chapter id="reads" surface="paper" labelledBy="reads-h">
        <h2 className="t-head" id="reads-h">{w.reads.title}</h2>
        <Text as="p" className="u-t2 sec__lead" text={w.reads.lead} />
        <Ledger
          className="sec__body"
          a={(
            <>
              <h3 className="t-sub reads__h3" id="reads-yes">{w.reads.yesTitle}</h3>
              <Rows labelledBy="reads-yes">
                {w.reads.yes.filter(Boolean).map((t) => <DotRow key={t} tone="ok"><Text text={t} /></DotRow>)}
              </Rows>
            </>
          )}
          b={(
            <>
              <h3 className="t-sub reads__h3" id="reads-no">{w.reads.noTitle}</h3>
              <Rows labelledBy="reads-no">
                {w.reads.no.filter(Boolean).map((t) => <DotRow key={t} tone="none">{t}</DotRow>)}
              </Rows>
            </>
          )}
        />
      </Chapter>

      {/* The H2, then the picture, then the words on phones; the words left and the picture right from 1024 px. */}
      <Chapter id="fitting" surface="paper" end labelledBy="fit-h">
        <div className="grid fit">
          <h2 className="t-head fit__h" id="fit-h">{w.fitting.title}</h2>
          <div className="fit__fig">
            <Picture
              image={fitted}
              alt={w.fitting.figure.alt}
              caption={w.fitting.figure.caption}
              sizes={FIT_SIZES}
              imgClassName="fit__img"
            />
          </div>
          <div className="fit__words flow">
            <Text as="p" className="u-t2" text={w.fitting.text} />
            <Text as="p" text={w.fitting.port} />
            <Actions>
              {/* A primary while the store is closed (product.html: data-primary-in closed, sold out, paused). */}
              <ButtonLink to="/compatibility" variant={action.open ? 'secondary' : 'primary'} yieldTo={!action.open}>
                {s.actions.compatibility}
              </ButtonLink>
              <Link className="link link--standalone" to="/compatibility#port">{w.fitting.portLink}</Link>
            </Actions>
          </div>
        </div>
      </Chapter>

      <Chapter surface="stage" end labelledBy="why-h">
        <Ledger
          a={(
            <div className="flow">
              <h2 className="t-head" id="why-h">{w.why.title}</h2>
              <Text as="p" className="u-t2" text={w.why.lead} />
            </div>
          )}
          b={(
            <Rows>
              <Row big title={w.why.connects.title} desc={rich(w.why.connects.desc)} />
              <Row big title={w.why.warranty.title} desc={rich(w.why.warranty.desc)} />
              {contact ? <Row big title={w.why.help.title} desc={rich(w.why.help.desc)} /> : null}
              {w.why.certified.desc ? <Row big title={w.why.certified.title} desc={rich(w.why.certified.desc)} /> : null}
            </Rows>
          )}
        />
      </Chapter>

      <Chapter id="specifications" surface="paper" labelledBy="spec-h">
        <div className="spec-col">
          <h2 className="t-head" id="spec-h">{w.spec.title}</h2>
          <Spec className="sec__body" rows={w.spec.rows.map((r) => ({ id: r.k, k: r.k, v: r.v, note: rich(r.note) }))} />
        </div>
      </Chapter>

      <Chapter id="warranty" surface="paper" labelledBy="war-h">
        <div className="spec-col flow">
          <h2 className="t-head" id="war-h">{w.warranty.title}</h2>
          <Text as="p" className="u-t2" text={w.warranty.text} />
          <p className="links">
            <Link className="link link--standalone" to="/warranty">{w.warranty.terms}</Link>
            <Link className="link link--standalone" to="/warranty#claim">{w.warranty.claim}</Link>
          </p>
        </div>
      </Chapter>

      <Chapter id="questions" surface="paper" end labelledBy="faq-h">
        <div className="faq-col">
          <h2 className="t-head" id="faq-h">{w.faq.title}</h2>
          <Questions className="sec__body" items={faq} />
          <Link className="link link--standalone" to="/guide#start">{w.faq.install}</Link>
        </div>
      </Chapter>

      <BuyBar />
    </>
  );
}
