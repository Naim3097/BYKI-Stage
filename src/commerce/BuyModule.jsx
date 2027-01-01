// The purchase section (ruling C38, amending C29; plan 3.5 "The purchase section"; the visual pass of 31 December,
// DIRECTION 3). Owner: SYSTEM. Contract: docs/revamp/build/contracts.md §6 and §14.8.
//
//   <Chapter id="get" surface="studio" data-from="mist"><BuyModule variant="compact" /></Chapter>   Home #get
//   <Chapter id="order" surface="studio" data-from="paper"><BuyModule variant="full" /></Chapter>   /adapter#order:
//                                            the page's one XL readout is the status slot
//   <BuyModule variant="full" />             /community#order: on /community the section leaves out its own Community
//                                            action and members' line (the page says both above it; request READ-to-BUY).
//
// Props: { lang, variant: 'compact' | 'full' } (ruling C1). `lang` defaults to the page's language and must match it
// (only that language's words are loaded). The page supplies the surrounding section, its id, its surface (studio:
// the warm surface that matches the photo's backdrop) and its data-from (rule T3). `bridge` is still accepted and does
// nothing: nothing crosses a section's edge any more (rule T1).
//
// The same layout in every state (C38): the owner's photo (buyStudio: the adapter floating between two hands, at its
// own ratio, feathered into the studio surface with CSS masks), "Get BYKI OBD", one line, what is in the box (hidden
// while the fact is empty), the platforms line; then the status slot (the price, the opening time or the state's
// heading; while loading it holds the price's room, otherwise it takes only what it shows), the Buy control with its
// reason line, the members' line, and the two limits (requirement and scope) in every state, so pages need no copy of
// their own. From 768 px the photo bleeds to the screen's left edge, so the arms come in from off-screen, and the words
// stand beside it, vertically centred; below 768 px the photo comes first, full width, then the words. Only the slot,
// the control, the reason line and the members' line change with the state; the photo stays mounted and never
// changes. The polite announcement region is BuyLive's (no state changes without it).
//
// The locked control is a <button type="button" aria-disabled="true"> named "Buy BYKI OBD" and described by the
// reason line, which stands right beside it (below it on a narrow screen): a full-contrast outline pill with no glyph
// (the old chevron read as "back") and a not-allowed pointer, never greyed. Pressing it (click, Enter or Space) moves
// focus to the reason line; it never navigates and never submits, and it never carries data-primary (the header's
// outline logic is unchanged). It has no key that changes, so it stays the same element from one locked state to the
// next. Where no Buy can work while the state lasts (paused, sold out, all reserved: act={false}) there is no control;
// the reason line follows the state's heading and the state's own actions follow.
//
// What this file renders is only what the server render needs (request home-001): the closed view while the commerce
// hint is closed, which is how the site ships, or the loading view ("Checking whether ordering is open", no price, and
// without JavaScript "Ordering needs JavaScript" with a link to Support, 03 §1.3) when the hint is open. With the hint
// open, after hydration, useLive() loads ./BuyLive.jsx and the checkout words; BuyLive asks GET /api/store and renders
// the answer's state in the same frame (./locked.js maps each state to its view). closed, waitlist (ruling 11),
// anything unknown and a chunk that fails to load show the closed view. No price before opening (C39).
//
// Ordering on the payment service (R3, the owner's items 5 and 7, 1 January 2027): while src/site.config.js sets the
// payment service and a price (./ordering.js, the developer's rule), the section is open in the server render and in
// every render after it: the price in the slot, Buy to the order form (/order), and on the full variant the delivery
// fees and how payment works among the detail rows. Nothing is asked of /api/store; the code below for the store's
// states stays for later and runs only while ordering is not open.
import { useEffect, useId, useState } from 'react';
import { ButtonLink, Actions } from '../components/Button.jsx';
import { Text, fill } from '../components/Text.jsx';
import { Limit, Rows, Row } from '../components/Rows.jsx';
import { Picture } from '../components/Picture.jsx';
import { Readout } from '../components/Readout.jsx';
import { Link } from '../router/index.jsx';
import { buyStudio } from '../data/media.js';
import { useWords, loadWords, readWords } from '../content/index.js';
import { LaunchOffer } from './LaunchOffer.jsx';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { commerceHint } from '../lib/env.js';
import { orderingOpen, priceSen, deliverySen } from './ordering.js';
import { rm } from './format.js';
import './buy-section.css';

/** Ordering is open (./ordering.js). Fixed when the site is built: the site config does not change in the browser. */
export const OPEN = orderingOpen();

let live = null; // the BuyLive module once its chunk has loaded; shared by every buy module and bar on the page
let pending = null;

function wordsIn(lang) {
  try {
    return Boolean(readWords('checkout', lang));
  } catch {
    return false;
  }
}

function useLiveOpen() {
  const { lang } = usePage();
  const on = useHydrated();
  const ready = on && live && wordsIn(lang);
  const [failed, setFailed] = useState(false);
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!on || ready) return undefined;
    let alive = true;
    pending ??= import('./BuyLive.jsx');
    Promise.all([pending, loadWords('checkout', lang)])
      .then(([m]) => { live = m; if (alive) setTick((n) => n + 1); })
      .catch(() => { pending = null; if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [on, ready, lang]);
  if (ready) return live;
  return failed ? 'failed' : null;
}

/**
 * The live module (./BuyLive.jsx), or null: after hydration, only while the commerce hint is open, once its chunk and
 * this language's checkout words have loaded. A failed load returns 'failed', so the caller can fall back to the
 * closed view (closed is the safe default) instead of the loading line. The hint is fixed when the site is built, so
 * a page always uses the same hook; with the hint closed the bundle keeps none of the loading code.
 */
export const useLive = commerceHint === 'open' ? useLiveOpen : () => null;

// The photo's drawn width: the full screen below 768 px; from 768 px its height is clamp(28rem, 16rem + 26vw, 44rem)
// at its own ratio, so about 34 to 36vw wide (buy-section.css).
const SIZES = '(min-width: 48rem) 36vw, 100vw';

/**
 * The section every state shares. data-store names the state shown (QA and the key screens read it).
 * slot: the status slot's content. why: the reason line (the locked control points to it). act: the control row;
 * null or absent: the locked control; false: no control. members: what follows the control. detail: what follows the
 * words, by default the two limits (null: none). swap: the class the slot and the reason line take after a change
 * (BuyLive); both are keyed on the state, so they mount anew and fade in. The photo is decorative (alt ""): the
 * heading beside it names the product.
 */
export function BuyFrame({ variant, state, slot, why, act, members, detail = <Limits />, swap = '', offer = null }) {
  const w = useWords('commerce').buy;
  const p = w.product;
  const id = useId();
  const locked = act == null;
  const reason = why ? <p key={state} id={id} className={`buy__why ${swap}`} tabIndex={-1}>{why}</p> : null;
  return (
    <div className={`buy buy--${variant === 'full' ? 'full' : 'compact'}`} data-store={state}>
      <div className="buy__in">
        <div className="buy__photo">
          <Picture image={buyStudio} alt="" sizes={SIZES} />
        </div>
        <div className="buy__words">
          <div className="buy__main">
            <div className="buy__intro">
              <h2 className="buy__h">{p.heading}</h2>
              <Text as="p" className="buy__lead t-lead" text={p.lead} />
              <Text as="p" className="buy__fact" text={p.box} />
              <Text as="p" className="buy__fact" text={p.phones} />
              <Text as="p" className="buy__fact" text={p.iphone} />
            </div>
            {slot || state === 'loading' ? <div key={state} className={`buy__slot ${swap}`}>{slot}</div> : null}
            {offer}
            {locked ? (
              <div className="buy__locked">
                <button type="button" className="btn btn--secondary buy__lock" aria-disabled="true" aria-describedby={id} onClick={() => document.getElementById(id).focus()}>
                  {w.locked.label}
                </button>
                {reason}
              </div>
            ) : <>{reason}{act || null}</>}
            {members}
          </div>
          {detail && <div className="buy__detail">{detail}</div>}
        </div>
      </div>
    </div>
  );
}

/** The limits: the car requirement and, unless scope is false, the scope (the phones are in the section above). */
export function Limits({ scope = true }) {
  const w = useWords('commerce');
  return (
    <>
      <Text as="p" className="limit" text={w.buy.requirement} />
      {scope ? <Limit>{w.buy.scope}</Limit> : null}
    </>
  );
}

/**
 * The Community action (C29): every buy intent before opening leads there. Left out on /community itself, where the
 * page's own action ("Join on WhatsApp") stands above the section (request READ-to-BUY).
 */
export function Members() {
  const w = useWords('commerce').buy;
  return usePage().path === '/community' ? null : <Actions><ButtonLink to="/community" yieldTo>{w.closed.primary}</ButtonLink></Actions>;
}

/** closed, waitlist and anything unknown (C29, C38): "Orders open soon." with the Community action; the control locked. */
export function Closed({ variant }) {
  return <BuyFrame variant={variant} state="closed" why={useWords('commerce').buy.closed.soon} members={<Members />} />;
}

/**
 * The commerce hint is open and /api/store has not answered: the slot holds its room, no price. Without JavaScript
 * nothing answers, so a noscript line says ordering needs it and links to Support (03 §1.3). React writes noscript
 * content only in the server render: the client never renders or hydrates it (its words still load with commerce.js).
 */
export function Loading({ variant }) {
  const w = useWords('commerce').buy.loading;
  return (
    <BuyFrame
      variant={variant}
      state="loading"
      why={w.text}
      members={<noscript><Text as="p" className="buy__text" text={w.noscript} /></noscript>}
    />
  );
}

/** What the server renders, and what the live module shows until the store answers (the hint is fixed at build). */
const BuyShell = commerceHint === 'open' ? Loading : Closed;

/**
 * The full section's detail rows while ordering is open: both delivery fees, the total line and how payment works,
 * then the two limits among them (as the store's price states had them).
 */
function OpenDetail() {
  const b = useWords('buy');
  const k = useWords('commerce').buy;
  const fee = (region) => rm(deliverySen(region), { cents: true });
  const items = [
    { key: 'peninsular', node: fill(b.delivery.peninsular, { fee: fee('peninsular') }) },
    { key: 'east', node: fill(b.delivery.east, { fee: fee('east') }) },
    { key: 'total', node: b.total },
    { key: 'pay', node: b.pay },
    { key: 'req', node: k.requirement ? <Text className="limit" text={k.requirement} /> : null },
    { key: 'scope', node: <Limit as="span">{k.scope}</Limit> },
  ].filter((i) => i.node);
  return (
    <Rows>
      {items.map((i) => <Row key={i.key} text>{i.node}</Row>)}
    </Rows>
  );
}

/**
 * Ordering is open: the price in the slot and Buy to the order form, which takes the quantity. The compact section
 * (Home) also links to /adapter; the full one (/adapter, /community) has the detail rows.
 */
export function Open({ variant }) {
  const b = useWords('buy');
  const full = variant === 'full';
  const slot = <Readout xl={full} className="buy__price" label={b.label} figure={rm(priceSen()).slice(2)} unit="RM" unitFirst />;
  const act = (
    <Actions>
      <ButtonLink to="/order" wide={full} yieldTo data-buy="">{b.primary}</ButtonLink>
      {full ? null : <Link className="link link--standalone" to="/adapter">{b.included}</Link>}
    </Actions>
  );
  // The launch offer between the price and Buy (the owner, 1 January 2027, Order page item 4: the perks wherever
  // someone is about to buy, in the Order page's words).
  return <BuyFrame variant={variant} state="open" slot={slot} offer={<LaunchOffer className="buy__offer" />} act={act} detail={full ? <OpenDetail /> : undefined} />;
}

/** The store's states (ordering not open): the server's shell, then the live module once its chunk has loaded. */
function Live({ variant }) {
  const m = useLive();
  if (m === 'failed') return <Closed variant={variant} />;
  return m ? <m.BuyLive variant={variant} /> : <BuyShell variant={variant} />;
}

export function BuyModule({ lang, variant = 'compact' }) {
  if (import.meta.env?.DEV) {
    // A build-time constant: development builds always make this call, production builds never do.
    const page = usePage(); // eslint-disable-line react-hooks/rules-of-hooks
    if (lang && lang !== page.lang) console.warn(`<BuyModule lang="${lang}"> differs from the page language (${page.lang}); the page language is used`);
  }
  const v = variant === 'full' ? 'full' : 'compact';
  return OPEN ? <Open variant={v} /> : <Live variant={v} />;
}
