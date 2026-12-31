// The purchase section's live states, loaded after hydration by BuyModule.jsx (its own chunk, so Home's first load stays
// small: request home-001). Owner: BUY (refinement plan 9.1). Contract: docs/revamp/build/contracts.md §6; states from
// GET /api/store (server/commerce/view.js storeBody); the view of each state from ./locked.js (ruling C38, plan 3.5):
//
//   loading                            the slot keeps its room; "Checking whether ordering is open."; locked
//   error (the request failed)         "We could not check whether ordering is open." with Try again; locked
//   closed, waitlist, unknown          "Orders open soon." with the Community action; locked (rulings 11 and C29)
//   before_open                        the opening time in the slot, "Orders open at {time} MYT on {date}." and, while
//                                      early access is on, the members' line (C30); locked. No price (C39), unless
//                                      site.sale.showPriceBeforeOpen is true.
//   early_access                       the price in the slot (C30). Without an accepted code, the code form (full) or
//                                      "Order with your code" to /adapter#order (compact); with one, the live control.
//   open                               the price, the launch or ended line, the quantity and "Buy BYKI OBD" to
//                                      /checkout (full), or to /adapter#order (compact)
//   paused, sold_out, all_reserved     the state's heading in the slot and its text; locked; Check compatibility and
//                                      Try the demo
//
// Every state renders the same BuyFrame, so the tile stays mounted: its overlay fades out and its light pool fades in
// over 400 ms at opening (.u-fade; instant under reduced motion), the slot and the reason line swap with --dur-swap
// (useSwap), and a change between two answers makes one polite announcement ("Early access has started." or "Ordering
// is open."). If the focused element goes with a change (the code form at 9:00), focus moves to the Buy control
// ([data-buy]). Presentation only: the store's states, requests and timers are store.js's and the server's.
//
// Every price, date, fee and limit comes from the answer (brief gate 14). The store is asked again at stateUntil, so a
// page open at 7 or 9 am on the opening day changes by itself (store.js).
//
// Words: the product lines, the closed view and the limits from commerce.js (loaded with the page); everything else
// from checkout.js, which useLive() (BuyModule.jsx) loads with this chunk.
//
// BuyBarLive is the next-action bar's open state (request adapter-002, part 1; BuyBar.jsx).
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { NextBar } from '../components/Bars.jsx';
import { Button, ButtonLink, Actions } from '../components/Button.jsx';
import { Link } from '../router/index.jsx';
import { Text, fill } from '../components/Text.jsx';
import { Readout } from '../components/Readout.jsx';
import { Qty } from '../components/Controls.jsx';
import { Notice } from '../components/Form.jsx';
import { Rows, Row, Limit } from '../components/Rows.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { track } from '../lib/track.js';
import { site } from '../site.config.js';
import { BuyFrame, Limits, Members } from './BuyModule.jsx';
import { EarlyAccessForm } from './EarlyAccess.jsx';
import { useStore, refresh } from './store.js';
import { rm, ringgit, when, windowEnd, dayRange, methodWords } from './format.js';
import { readAccess, readForm, saveQty } from './session.js';
import { view, announcement } from './locked.js';

/** The launch line, the ended line, or null (03b §6.2 states C and D). */
export function priceLine(body, w, lang) {
  const p = body?.product ?? {};
  if (p.priceRule === 'launch' && p.priceUntil) {
    const end = windowEnd(p.priceUntil, lang);
    if (!end) return null;
    const nextPrice = Number.isInteger(p.nextPriceSen) ? rm(p.nextPriceSen) : null;
    return nextPrice ? fill(w.launch, { ...end, nextPrice }) : fill(w.launchOnly, end);
  }
  if (body?.launchEndedAt) {
    const end = windowEnd(body.launchEndedAt, lang);
    return end ? fill(w.ended, end) : null;
  }
  return null;
}

/** The delivery sentences, one per zone, from the answer's shipping (05 §3.1). */
export function deliveryLines(body, c) {
  const s = body?.shipping ?? {};
  if (!s.west && !s.east) return [];
  const out = [];
  for (const zone of ['west', 'east']) {
    const z = s[zone];
    if (z && Number.isInteger(z.feeSen)) {
      const days = dayRange(z.days, c.delivery.range);
      out.push([fill(c.delivery[zone], { fee: rm(z.feeSen) }), days ? fill(c.delivery.days, { days }) : null].filter(Boolean).join(' '));
    } else {
      out.push(zone === 'east' ? c.delivery.noEast : c.delivery.noWest);
    }
  }
  if (typeof body.deliveryNotice === 'string' && body.deliveryNotice.trim()) out.push(body.deliveryNotice.trim());
  return out.filter(Boolean);
}

/** "Pay by FPX online banking, on our payment provider's page. ..." or the transfer line, or null. */
export function payLine(body, c) {
  const methods = methodWords(body?.payment?.methods, c.methods);
  if (!methods) return null;
  return fill(body.payment.provider === 'manual' ? c.buy.rows.payTransfer : c.buy.rows.payOnline, { methods });
}

const HALTED = { paused: 'paused', sold_out: 'soldOut', all_reserved: 'allReserved' };

// The price before opening (C39): site.sale.showPriceBeforeOpen, off by default. Written as a conditional so the build
// folds it to a constant and the switch adds nothing to the entry chunk every page loads.
const SHOW_PRICE = site.sale?.showPriceBeforeOpen === true ? true : false; // eslint-disable-line no-unneeded-ternary

/** The detail rows of the full section in a price state (product.html #order). */
function Detail({ body }) {
  const c = useWords('checkout');
  const k = useWords('commerce').buy;
  const rows = c.buy.rows;
  const items = [
    ...deliveryLines(body, c).map((s) => ({ key: s, node: s })),
    { key: 'total', node: [rows.total, rows.taxes].filter(Boolean).join(' ') },
    { key: 'req', node: <Text className="limit" text={k.requirement} /> },
    { key: 'scope', node: <Limit as="span">{k.scope}</Limit> },
    { key: 'warranty', node: <Text text={rows.warranty} /> },
    { key: 'pay', node: payLine(body, c) },
    { key: 'refund', node: rows.refund ? <Text text={rows.refund} /> : null },
  ].filter((i) => i.node);
  return (
    <Rows>
      {items.map((i) => <Row key={i.key} text>{i.node}</Row>)}
    </Rows>
  );
}

/**
 * The live control of the price states (early_access and open): the code form, or the quantity and the Buy link. It
 * stays mounted from 7:00 through 9:00, so an accepted code and the quantity last. `sweep`: the store opened while the
 * page was open, so the Buy link gets its one sweep (C38).
 */
function PricedAct({ variant, body, sweep }) {
  const c = useWords('checkout');
  const w = c.buy.open;
  const { lang, path } = usePage();
  const here = path === '/community'; // the Community links are left out on /community itself (request READ-to-BUY)
  const full = variant === 'full';
  const early = body.state === 'early_access';
  const p = body.product ?? {};
  const max = Number.isInteger(p.maxQty) && p.maxQty > 0 ? p.maxQty : 1;
  const [qty, setQty] = useState(() => Math.min(Math.max(readForm().qty ?? 1, 1), max));
  const [code, setCode] = useState(() => (early ? readAccess() : null));
  const [justAccepted, setJustAccepted] = useState(false);
  const accepted = useRef(null);
  const qtyLabel = useId();
  const price = rm(p.priceSen);
  const go = sweep ? 'buy__go u-sweep is-in' : undefined;

  useEffect(() => {
    if (full && price) track('view_item', { item_id: 'byki-obd', price: ringgit(p.priceSen), currency: 'MYR' });
  }, [full, price, p.priceSen]);
  useEffect(() => { if (qty > max) setQty(max); }, [qty, max]);
  // A right code removes the form that held focus: focus moves once to "Code accepted", so it is read.
  useEffect(() => { if (justAccepted) accepted.current?.focus(); }, [justAccepted]);

  const locked = early && !code;
  const opens = early ? when(body.opensAt ?? null, lang) : null;

  if (full && locked) {
    return <EarlyAccessForm store={body} community={!here} onAccepted={(v) => { setCode(v); setJustAccepted(true); }} />;
  }
  if (full) {
    return (
      <>
        {early && justAccepted ? <Notice tone="ok" tabIndex={-1} ref={accepted}>{c.early.accepted}</Notice> : null}
        <div className="buy__qty">
          <span className="buy__qty-label" id={qtyLabel}>{w.qty}</span>
          <Qty value={qty} min={1} max={max} onChange={setQty} labelledBy={qtyLabel} fewer={w.fewer} more={w.more} />
          <span className="buy__hint">{fill(w.max, { max })}</span>
        </div>
        <Actions>
          <ButtonLink to="/checkout" wide yieldTo data-buy="" className={go} onClick={() => saveQty(qty)}>{w.primary}</ButtonLink>
        </Actions>
      </>
    );
  }
  if (locked) {
    return (
      <>
        <Text as="p" className="buy__text" text={c.early.text} values={opens ?? undefined} />
        <Actions>
          <ButtonLink to="/adapter#order" yieldTo data-buy="">{c.early.order}</ButtonLink>
          {here ? null : <Link className="link link--standalone" to="/community">{c.early.secondary}</Link>}
        </Actions>
      </>
    );
  }
  return (
    <Actions>
      <ButtonLink to="/adapter#order" yieldTo data-buy="" className={go}>{w.primary}</ButtonLink>
      <Link className="link link--standalone" to="/adapter">{w.included}</Link>
    </Actions>
  );
}

export function BuyLive({ variant, bridge }) {
  const store = useStore();
  const { lang, path } = usePage();
  const c = useWords('checkout');
  const k = useWords('commerce').buy;
  const full = variant === 'full';
  const v = view(store, { showPrice: SHOW_PRICE });
  const body = store.body ?? {};
  // The swap fade (src/lib/swap.js's rule, kept here so the purchase section adds no shared chunk): '' until the
  // state first changes, then 'u-swap' on every later status, which is keyed on the state.
  const first = useRef(v.state);
  if (first.current !== v.state) first.current = NaN;
  const swap = first.current === v.state ? '' : 'u-swap';
  const focused = useRef(null); // [the element, its section] while focus is inside the purchase section
  const last = useRef(null);
  const [say, setSay] = useState('');
  const [opened, setOpened] = useState(false);

  // One polite announcement per change between two answers (C38); none for the first answer.
  useEffect(() => {
    if (store.status !== 'ready') return;
    const a = announcement(last.current, v.state);
    last.current = v.state;
    if (a) setSay(c.buy.announce[a]);
    if (a === 'open') setOpened(true);
  }, [store.status, v.state]); // eslint-disable-line react-hooks/exhaustive-deps

  // If the focused element went with the change (the code form at 9:00, the locked control at 7:00), focus moves to
  // the Buy control in its place; focus elsewhere on the page is left alone (deferred item 36). Focus leaving for
  // nothing (a click on the page) forgets the element, but only if it is still in the page afterwards: the browser
  // may send the same event while React removes the element, and that one must not count.
  useEffect(() => {
    const into = (e) => { const s = e.target.closest?.('.buy'); focused.current = s ? [e.target, s] : null; };
    const out = (e) => {
      const t = e.target;
      if (!e.relatedTarget) queueMicrotask(() => { if (t.isConnected && focused.current?.[0] === t) focused.current = null; });
    };
    document.addEventListener('focusin', into);
    document.addEventListener('focusout', out);
    return () => { document.removeEventListener('focusin', into); document.removeEventListener('focusout', out); };
  }, []);
  useLayoutEffect(() => {
    const [el, section] = focused.current ?? [];
    const a = document.activeElement;
    if (el && !el.isConnected && section.isConnected && (!a || a === document.body)) {
      focused.current = null;
      section.querySelector('[data-buy], .buy__lock')?.focus({ preventScroll: true });
    }
  }, [v.state]);

  const opens = when(body.opensAt ?? null, lang);
  let slot = null;
  if (v.slot === 'price') {
    const w = c.buy.open;
    slot = <Readout xl={full} className="buy__price" label={w.label} figure={rm(body.product.priceSen).slice(2)} unit="RM" unitFirst cond={priceLine(body, w, lang)} />;
  } else if (v.slot === 'time' && opens) {
    slot = <Readout xl={full} className="buy__price" figure={opens.time} unit="MYT" cond={opens.date} />;
  } else if (v.slot === 'state') {
    slot = <p className="buy__state t-sub">{c.buy[HALTED[v.state]].heading}</p>;
  }

  const halted = v.why === 'halted' ? c.buy[HALTED[v.state]] : null;
  const why = {
    loading: k.loading.text,
    error: c.buy.locked.error,
    soon: k.closed.soon,
    when: opens ? fill(c.buy.opening.when, opens) : k.closed.soon,
    halted: halted ? <Text text={halted.text} /> : null,
  }[v.why] ?? null;

  let members = null;
  if (v.members === 'join') members = <Members />;
  else if (v.members === 'early') {
    // The members' line (C30), then the Community action; on /community the invite above says both (READ-to-BUY).
    const earlyAt = path === '/community' ? null : when(body.earlyAccessAt ?? null, lang);
    members = <>{earlyAt ? <p className="buy__text">{fill(c.buy.opening.early, earlyAt)}</p> : null}<Members /></>;
  } else if (v.members === 'retry') {
    members = (
      <>
        <Actions><Button variant="secondary" onClick={() => { refresh(lang); }}>{c.buy.locked.retry}</Button></Actions>
        <Members />
      </>
    );
  } else if (v.members === 'actions') {
    const contact = v.state === 'paused' && Boolean(site.email || site.phone || site.whatsapp);
    members = (
      <>
        {contact ? <Text as="p" className="buy__text" text={halted.contact} /> : null}
        <Actions>
          <ButtonLink to="/compatibility" yieldTo>{c.buy.stateActions.primary}</ButtonLink>
          <ButtonLink to="/demo" variant="secondary">{c.buy.stateActions.secondary}</ButtonLink>
        </Actions>
      </>
    );
  }

  // The second column: the frame's default (the limits, full variant only) while locked; the detail rows with a price.
  let detail; // undefined: the frame's default
  if (!v.locked) detail = full ? <Detail body={body} /> : <Limits />;
  else if (v.why === 'halted') detail = v.state === 'paused' ? null : <Limits scope={false} />;

  return (
    <>
      <BuyFrame
        variant={variant}
        bridge={bridge}
        state={v.state}
        slot={slot}
        why={why}
        act={v.locked ? null : <PricedAct variant={variant} body={body} sweep={opened} />}
        members={members}
        detail={detail}
        swap={swap}
      />
      {/* The one polite announcement per change (C38). Mounted with the live module, well before any change. */}
      <p className="u-sr" aria-live="polite">{say}</p>
    </>
  );
}

/** The next-action bar in the open state: the price pill and the demo (BuyBar.jsx). Otherwise its default. */
export function BuyBarLive() {
  const store = useStore();
  const c = useWords('checkout').buy;
  const body = store.status === 'ready' ? store.body : null;
  const price = body?.state === 'open' ? rm(body.product?.priceSen) : null;
  if (!price) return <NextBar />;
  return (
    <NextBar>
      <Link className="btn btn--primary" to="/adapter#order">{fill(c.open.bar, { price })}</Link>
      <Link className="btn btn--secondary" to="/demo">{c.stateActions.secondary}</Link>
    </NextBar>
  );
}
