// /adapter and /ms/adapter: BYKI OBD, the product and buy page, "The object study" (03b §6.2; 02 §12; key screen
// direction/final/product.html; the visual pass of 31 December, DIRECTION 1.1 to 1.5 and 3). Owner: PRODUCT.
//
// Sections (visual pass order): the hero (#overview), the chapter row, Why buy BYKI OBD, Will it work with my car
// (#fitting), What BYKI reads (#reads), Buy (#order), Specifications, Warranty, Questions, then the phone's
// next-action bar. The chapter row follows the same order (the words' meta.chapters). Pictures and words take
// turns: K1, words, A4, words, the studio photo, words.
// - Surfaces (rules T1 to T3): the darks together, then the lights. The hero, Why buy and #fitting share the stage;
//   #reads starts with the long ramp from it (data-from="stage"), then the purchase section on the studio surface
//   (data-from="paper": light to light, no stage-to-studio change), then paper again from #specifications
//   (data-from="studio"). One change between dark and light before the footer.
// - Pictures (rules I1 to I3): K1 once, the hero's (device.image through src/data/media.js; ruling 18: no render
//   note). #fitting shows A4, the adapter in its port, on the stage it was lit for, its edges feathered into the
//   stage by a mask (nothing baked into the file), with no caption (R3, the owner's item 4, 1 January 2027: his
//   own example, "Ilustrasi: kedudukan biasa. ..."; the #warranty text line went too). The purchase section shows the owner's
//   studio photo (SYSTEM's buy module); K1 is never the purchase picture.
// - R1+ (plan §4.2): #box is gone. Its rows live in the purchase section (BUY's "In the box: {fact:adapter.box}."
//   line, in every state) and in the sections below; the alias sends /adapter#box to #order. #reads holds the
//   ledger's content: the scope, the four systems of a check and what BYKI does not read, as rows with status dots
//   in the surface's ink roles. #questions: at most 6, each answer at most 40 words; #iphone is the iPhone answer.
// - #lights stays out until the owner confirms the retail unit's lights (Q7; 06 A3), and so does its chapter.
// - The buy module renders every commerce state; this page gives it its section, id, surface and ramp (contracts §6).
// - Every value in the specifications is a fact; rows, lines and table rows whose fact is empty are left out
//   (ruling 16, C10), so nothing in brackets ever shows.
// - Type (rule Y): the H1 in the display role (the hero's page title), H2s in the head role, the ledger's list
//   headings in the sub role, captions in the note role.
// - Motion: none. The hero passes no `sweep` (DIRECTION I3: no light sweeps over the pictures). The second
//   "Check compatibility" (#fitting) yields to an earlier primary in view (02 §12.3).
// - Until the store opens (ruling C29) nothing on this page sells: #order is the buy module's pre-launch block,
//   whose primary leads to /community, and the hero's primary is the header's state action (useAction():
//   "Check compatibility" while the commerce hint is closed, "Buy BYKI OBD" to #order once it is open; request
//   adapter-002 covers the hours between an open deployment and the opening), so no other link is a buy link.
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
import { demoOn } from '../lib/demo.js';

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
 * The A4 picture's drawn width (adapter.css): the full width of the screen below 1024 px, brought 1.35 times closer
 * (135vw); then columns 7 to 12 and the right margin, 1.12 times closer (about 58vw), which stops growing with the
 * 1920 px wrap.
 */
const FIT_SIZES = '(min-width: 120rem) 1120px, (min-width: 64rem) 58vw, 135vw';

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
          {demoOn() ? <ButtonLink to="/demo" variant="secondary">{s.actions.demo}</ButtonLink> : null}
        </Actions>
      </Hero>

      <Chapters items={chapters} />

      <Chapter surface="stage" labelledBy="why-h" className="why">
        <Ledger
          a={(
            <>
              <h2 className="t-head" id="why-h">{w.why.title}</h2>
              <Text as="p" className="t-lead why__lead" text={w.why.lead} />
            </>
          )}
          b={(
            <Rows className="why__rows">
              <Row big title={w.why.connects.title} desc={rich(w.why.connects.desc)} />
              <Row big title={w.why.warranty.title} desc={rich(w.why.warranty.desc)} />
              {contact ? <Row big title={w.why.help.title} desc={rich(w.why.help.desc)} /> : null}
              {w.why.certified.desc ? <Row big title={w.why.certified.title} desc={rich(w.why.certified.desc)} /> : null}
            </Rows>
          )}
        />
      </Chapter>

      {/* Will it work with my car: the H2, the picture, then the words on phones and tablets; the words left and the
          picture right from 1024 px. A4 was lit on black, so it stands on the stage, feathered into it on every side. */}
      <Chapter id="fitting" surface="stage" end labelledBy="fit-h">
        <div className="grid fit">
          <h2 className="t-head fit__h" id="fit-h">{w.fitting.title}</h2>
          <figure className="fit__fig">
            <Picture image={fitted} alt={w.fitting.figure.alt} sizes={FIT_SIZES} className="fit__pic" imgClassName="fit__img" />
          </figure>
          <div className="fit__words">
            <Text as="p" className="t-lead fit__text" text={w.fitting.text} />
            <Text as="p" className="fit__port" text={w.fitting.port} />
            <Actions className="fit__actions">
              {/* A primary while the store is closed (product.html: data-primary-in closed, sold out, paused). */}
              <ButtonLink to="/compatibility" variant={action.open ? 'secondary' : 'primary'} yieldTo={!action.open}>
                {s.actions.compatibility}
              </ButtonLink>
              <Link className="link link--standalone" to="/compatibility#port">{w.fitting.portLink}</Link>
            </Actions>
          </div>
        </div>
      </Chapter>

      {/* What BYKI reads (R1+): the scope, the four systems of a check, then what it does not read. Dots use the
          surface's roles, so on paper they are the ink tokens. */}
      <Chapter id="reads" surface="paper" end data-from="stage" labelledBy="reads-h">
        <h2 className="t-head" id="reads-h">{w.reads.title}</h2>
        <Text as="p" className="t-lead reads__lead" text={w.reads.lead} />
        <Ledger
          className="reads__body"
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

      {/* Buy: every commerce state (02 §9.10) on the studio surface, after a light section (DIRECTION 3), as a chapter
          of its own (--section above it; SYSTEM's answer P-S1). The next-action bar steps aside while it is in view. */}
      <Chapter id="order" surface="studio" end data-from="paper" data-aside="">
        <BuyModule variant="full" />
      </Chapter>

      <Chapter id="specifications" surface="paper" data-from="studio" labelledBy="spec-h">
        <div className="spec-col">
          <h2 className="t-head" id="spec-h">{w.spec.title}</h2>
          <Spec className="spec-col__rows" rows={w.spec.rows.map((r) => ({ id: r.k, k: r.k, v: r.v, note: rich(r.note) }))} />
        </div>
      </Chapter>

      {/* The warranty reads as part of the product's sheet: a take after the specifications (--take above it, not
          --section), still its own chapter in the chapter row. */}
      <Chapter id="warranty" surface="paper" take labelledBy="war-h">
        <div className="spec-col">
          <h2 className="t-head" id="war-h">{w.warranty.title}</h2>
          <p className="links war__links">
            <Link className="link link--standalone" to="/warranty">{w.warranty.terms}</Link>
            <Link className="link link--standalone" to="/warranty#claim">{w.warranty.claim}</Link>
          </p>
        </div>
      </Chapter>

      <Chapter id="questions" surface="paper" end labelledBy="faq-h">
        <div className="faq-col">
          <h2 className="t-head" id="faq-h">{w.faq.title}</h2>
          <Questions className="faq-col__list" items={faq} />
          <Link className="link link--standalone faq-col__more" to="/guide#start">{w.faq.install}</Link>
        </div>
      </Chapter>

      <BuyBar />
    </>
  );
}
