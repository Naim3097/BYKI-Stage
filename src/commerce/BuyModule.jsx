// The purchase section (ruling C38, amending C29; plan 3.5 "The purchase section"). Owner: BUY (refinement plan 9.1).
// Contract: docs/revamp/build/contracts.md §6 and §14.8.
//
//   <BuyModule variant="compact" />          Home #get, on paper. Ruling C19: no limit lines while there is no price.
//   <BuyModule variant="full" />             /adapter#order, on stage: the page's one XL readout is the status slot.
//   <BuyModule variant="compact" bridge />   the tile crosses 56 px up into the previous section (C59), only where
//                                            that section has a different surface. The page decides.
//   <BuyModule variant="full" />             /community, on stage after the invite: no prop needed. On /community the
//                                            section leaves out its own Community action and members' line (the page
//                                            says both above it; request READ-to-BUY).
//
// Props: { lang, variant: 'compact' | 'full', bridge } (ruling C1). `lang` defaults to the page's language and must
// match it (only that language's words are loaded). The page supplies the surrounding section, its id and its surface.
//
// The same layout in every state (C38): the product tile (K1 through device.image, cropped to the adapter, under a 30%
// overlay while locked), "Get BYKI OBD", one line, what is in the box (hidden while the fact is empty), the platforms
// line; then the status slot (it holds its height), the reason line, the one Buy control and the members' line. Only
// the slot, the reason line, the control and the members' line change with the state, so the tile stays mounted and
// its light fades in at opening (.u-fade, 400 ms). The polite announcement region is BuyLive's (no state changes
// without it).
//
// The locked control is a <button type="button" aria-disabled="true"> named "Buy BYKI OBD" and described by the
// reason line. Pressing it (click, Enter or Space) moves focus to the reason line; it never navigates and never
// submits, and it never carries data-primary (the header's outline logic is unchanged). It has no key that changes,
// so it stays the same element from one locked state to the next.
//
// What this file renders is only what the server render needs (request home-001): the closed view while the commerce
// hint is closed, which is how the site ships, or the loading view ("Checking whether ordering is open", no price, and
// without JavaScript "Ordering needs JavaScript" with a link to Support, 03 §1.3) when the hint is open. With the hint
// open, after hydration, useLive() loads ./BuyLive.jsx and the checkout words; BuyLive asks GET /api/store and renders
// the answer's state in the same frame (./locked.js maps each state to its view). closed, waitlist (ruling 11),
// anything unknown and a chunk that fails to load show the closed view. No price before opening (C39).
import { useEffect, useId, useState } from 'react';
import { ButtonLink, Actions } from '../components/Button.jsx';
import { Text } from '../components/Text.jsx';
import { Limit } from '../components/Rows.jsx';
import { Picture } from '../components/Picture.jsx';
import { device } from '../data/media.js';
import { useWords, loadWords, readWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { commerceHint } from '../lib/env.js';
import './buy-section.css';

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

// The tile's drawn width (ART-to-BUY: object-fit cover at 4:3 draws K1 1.333 times the tile's width): one column of
// the page's width below about 49rem, then the 5fr column (about 40% of the viewport, so 53vw drawn).
const SIZES = '(min-width: 49rem) 53vw, 133vw';

/**
 * The section every state shares. data-store names the state shown (QA, the key screens and the tile's light read it).
 * slot: the status slot's content. why: the reason line (the locked control points to it). act: the control row;
 * without it, the locked control. members: what follows the control. detail: the second column's content, by
 * default the limits in the full variant (null: none). swap: the class the status (slot and reason line) takes after
 * a change (BuyLive); the status is keyed on the state, so it mounts anew and fades in. The lock glyph is drawn in
 * CSS (buy-section.css), from the brand-mark path.
 */
export function BuyFrame({ variant, state, bridge, slot, why, act, members, detail = variant === 'full' && <Limits />, swap = '' }) {
  const w = useWords('commerce').buy;
  const p = w.product;
  const id = useId();
  return (
    <div className={`buy buy--${variant === 'full' ? 'stage' : 'compact'}${bridge ? ' buy--bridge' : ''}`} data-store={state}>
      <div className="buy__in">
        <div className="buy__tile u-fade">
          <Picture image={device.image} alt="" sizes={SIZES} />
        </div>
        <div className="buy__main">
          <h2 className="buy__h">{p.heading}</h2>
          <Text as="p" className="buy__text" text={p.lead} />
          <Text as="p" className="buy__fact" text={p.box} />
          <Text as="p" className="buy__fact" text={p.phones} />
          <div key={state} className={`buy__status ${swap}`}>
            <div className="buy__slot">{slot}</div>
            {why ? <p id={id} className="buy__why" tabIndex={-1}>{why}</p> : null}
          </div>
          {act ?? (
            <Actions>
              <button type="button" className="btn btn--secondary buy__lock" aria-disabled="true" aria-describedby={id} onClick={() => document.getElementById(id).focus()}>
                {w.locked.label}
              </button>
            </Actions>
          )}
          {members}
        </div>
        {detail && <div className="buy__detail">{detail}</div>}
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
export function Closed({ variant, bridge }) {
  return <BuyFrame variant={variant} bridge={bridge} state="closed" why={useWords('commerce').buy.closed.soon} members={<Members />} />;
}

/**
 * The commerce hint is open and /api/store has not answered: the slot holds its room, no price. Without JavaScript
 * nothing answers, so a noscript line says ordering needs it and links to Support (03 §1.3). React writes noscript
 * content only in the server render: the client never renders or hydrates it (its words still load with commerce.js).
 */
export function Loading({ variant, bridge }) {
  const w = useWords('commerce').buy.loading;
  return (
    <BuyFrame
      variant={variant}
      bridge={bridge}
      state="loading"
      why={w.text}
      members={<noscript><Text as="p" className="buy__text" text={w.noscript} /></noscript>}
    />
  );
}

/** What the server renders, and what the live module shows until the store answers (the hint is fixed at build). */
const BuyShell = commerceHint === 'open' ? Loading : Closed;

export function BuyModule({ lang, variant = 'compact', bridge = false }) {
  if (import.meta.env?.DEV) {
    // A build-time constant: development builds always make this call, production builds never do.
    const page = usePage(); // eslint-disable-line react-hooks/rules-of-hooks
    if (lang && lang !== page.lang) console.warn(`<BuyModule lang="${lang}"> differs from the page language (${page.lang}); the page language is used`);
  }
  const m = useLive();
  const v = variant === 'full' ? 'full' : 'compact';
  if (m === 'failed') return <Closed variant={v} bridge={bridge} />;
  return m ? <m.BuyLive variant={v} bridge={bridge} /> : <BuyShell variant={v} bridge={bridge} />;
}
