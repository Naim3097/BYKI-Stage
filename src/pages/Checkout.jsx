// /checkout and /ms/checkout: "The counter" (05 §3.1 and §3.2; 02 §12.2; key screen direction/final/checkout.html;
// checkout chrome, 03 §2.9). Owner: the commerce UI builder. Contract: docs/revamp/build/contracts.md.
//
// What shows depends on GET /api/store (src/commerce/store.js), asked after hydration:
// - The server render and the first client render: while the commerce hint is closed (how the site ships), the
//   closed page; while it is open, "Checkout" with "Checking whether ordering is open" and, without JavaScript only,
//   "Ordering needs JavaScript" with a link to Support (03 §1.3). No price in the HTML.
// - closed, before_open, waitlist, anything unknown and a failed request: the closed page (05 §3.1) with C29's
//   pre-launch lines, "Join the BYKI Community" and "Check compatibility". Never a form.
// - paused, sold_out, all_reserved: the state's words, "You have not been charged for anything", no form.
// - early_access without an accepted code: the code form first (ruling C30). With one, the order form, which sends
//   the code as accessCode.
// - open: the order form, in 05 §3.2's order: heading and one-line summary; the product with the quantity; before
//   you buy (C37's requirement block: the car and the phones, the Android line, and the iPhone line, hidden while
//   app.ios is empty; nothing depends on the visitor's device); your details; the delivery address and the delivery
//   result; the order summary with the total; the requirement confirmation; the agreement text; the one primary;
//   the lines under it; the honeypot. On phones the pay bar shows while the form's own button is out of view.
// - Errors: each field after it loses focus and on submit, with the summary above the form taking focus; the
//   server's answers (05 §3.2 table) above the form, each saying whether money moved. A 429 names what was limited:
//   this connection (the per-address limits) or this email address (scope 'email', the per-email limit).
// - The required controls carry aria-required. When a block is replaced and takes the focused element with it (the
//   waiting block, the code form after a right code), the H1 takes focus (useKeepFocus).
// - The form and the quantity are kept for this tab (session.js), so a customer who leaves to check their car, or
//   comes back from the payment page, finds them again. The last order placed in this tab gives "You have an order
//   in progress" with its status link.
// - Every price, fee and limit comes from /api/store (brief gate 14); the total sent is checked by the server, which
//   answers price_changed if it moved.
import '../styles/pages/checkout.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, ButtonLink, Actions } from '../components/Button.jsx';
import { Field, Check, ErrorSummary, Notice } from '../components/Form.jsx';
import { Qty } from '../components/Controls.jsx';
import { PayBar } from '../components/Bars.jsx';
import { Picture } from '../components/Picture.jsx';
import { Readout } from '../components/Readout.jsx';
import { Rows, Row, Dot } from '../components/Rows.jsx';
import { Text, fill } from '../components/Text.jsx';
import { Link, navigate } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { commerceHint } from '../lib/env.js';
import { track } from '../lib/track.js';
import { site } from '../site.config.js';
import { device } from '../data/media.js';
import { useStore, refresh } from '../commerce/store.js';
import { EarlyAccessForm } from '../commerce/EarlyAccess.jsx';
import {
  rm, ringgit, when, windowEnd, dayRange, methodWords, checkForm, formZone, postcodeZone, tidy, uuid,
} from '../commerce/format.js';
import { readForm, saveForm, readAccess, clearAccess, readOrder, saveOrder } from '../commerce/session.js';
import { demoOn } from '../lib/demo.js';

const FIELDS = ['name', 'email', 'phone', 'line1', 'line2', 'postcode', 'city', 'state', 'confirm'];
const SERVER_FIELDS = {
  'customer.name': 'name', 'customer.email': 'email', 'customer.phone': 'phone', 'address.line1': 'line1',
  'address.line2': 'line2', 'address.postcode': 'postcode', 'address.city': 'city', 'address.state': 'state',
  requirementsConfirmed: 'confirm',
};
const HALTED = { paused: 'paused', sold_out: 'soldOut', all_reserved: 'allReserved' };
// The eight required controls say so to screen readers before a submit. Not the `required` attribute, which would
// bring the browser's own messages in place of the error summary (02 §9.14).
const REQUIRED = { 'aria-required': 'true' };
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/**
 * Gives back focus this page's own swaps lost (WCAG 2.4.3). When a block is replaced (the waiting block once the
 * store answers after a navigation, the code form once a code is accepted) and the element that last had focus went
 * with it, the page's H1 takes focus without scrolling, as Layout does after a navigation. Focus the visitor moved
 * elsewhere stays where it is. Runs after every render of the component that calls it.
 */
function useKeepFocus() {
  const last = useRef(null);
  useEffect(() => {
    const onIn = (e) => { last.current = e.target; };
    document.addEventListener('focusin', onIn);
    return () => document.removeEventListener('focusin', onIn);
  }, []);
  useEffect(() => {
    const active = document.activeElement;
    if (!last.current || last.current.isConnected || (active && active !== document.body && active.isConnected)) return;
    const h1 = document.querySelector('#main h1');
    if (!h1) return;
    if (!h1.matches(FOCUSABLE)) h1.setAttribute('tabindex', '-1');
    h1.focus({ preventScroll: true });
  });
}

const https = (url) => {
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
};

/** A served zone has a fee in the store's answer. */
const served = (body, zone) => Boolean(zone && Number.isInteger(body?.shipping?.[zone]?.feeSen));

/** "You have an order in progress: BYK-7K3M9Q. See its status" (05 §3.2), from this tab's last order. */
function InProgress({ order, w }) {
  if (!order) return null;
  return (
    <p className="co__progress">
      <Dot tone="warn" />
      <span>
        {fill(w.inProgress, { orderNo: order.orderNo })}
        {' '}
        <Link className="link" to={order.url}>{w.inProgressLink}</Link>
      </span>
    </p>
  );
}

/** The server's answer above the form or page: a heading, a sentence, and focus so it is read first. */
function ServerAlert({ alert }) {
  const ref = useRef(null);
  useEffect(() => {
    if (alert) ref.current?.focus();
  }, [alert]);
  if (!alert) return null;
  return (
    <div className="errsum co__errsum co__alert" role="alert" tabIndex={-1} ref={ref}>
      <p className="errsum__h"><Dot />{alert.heading}</p>
      {alert.text ? <p className="co__alert-text">{alert.text}</p> : null}
    </div>
  );
}

/** The closed page (05 §3.1, C29): no price, no fee, no payment methods. `body` gives the opening times. */
function Closed({ body, alert, order }) {
  const w = useWords('checkout');
  const c = useWords('commerce');
  const { lang } = usePage();
  const opens = body?.state === 'before_open' ? when(body.opensAt ?? null, lang) : null;
  const earlyAt = body?.state === 'before_open' ? when(body.earlyAccessAt ?? null, lang) : null;
  return (
    <div className="co co__closed" data-store={body?.state ?? 'closed'}>
      <div className="wrap wrap--read">
        <ServerAlert alert={alert} />
        <h1>{w.closed.heading}</h1>
        <p className="t-lead head__lead">{w.closed.text}</p>
        <p className="co__when">
          <strong>{opens ? fill(w.buy.opening.when, opens) : c.buy.closed.soon}</strong>
          {earlyAt ? ` ${fill(w.buy.opening.early, earlyAt)}` : null}
        </p>
        <Text as="p" className="co__note" text={w.closed.note} />
        <Actions>
          <ButtonLink to="/community">{c.buy.closed.primary}</ButtonLink>
          <ButtonLink to="/compatibility" variant="secondary">{w.buy.stateActions.primary}</ButtonLink>
        </Actions>
        <InProgress order={order} w={w} />
      </div>
    </div>
  );
}

/** Paused, sold out, all reserved: the state's words and "You have not been charged" (05 §3.1). */
function Halted({ state, alert, order }) {
  const w = useWords('checkout');
  const s = w.buy[HALTED[state]];
  const contact = state === 'paused' && Boolean(site.email || site.phone || site.whatsapp);
  return (
    <div className="co co__closed" data-store={state}>
      <div className="wrap wrap--read">
        <ServerAlert alert={alert} />
        <h1>{s.heading}</h1>
        <p className="t-lead head__lead">{`${s.text} ${w.notCharged}`}</p>
        {contact ? <Text as="p" className="co__note" text={s.contact} /> : null}
        <Actions>
          <ButtonLink to="/compatibility">{w.buy.stateActions.primary}</ButtonLink>
          {demoOn() ? <ButtonLink to="/demo" variant="secondary">{w.buy.stateActions.secondary}</ButtonLink> : null}
        </Actions>
        <InProgress order={order} w={w} />
      </div>
    </div>
  );
}

/**
 * Before the store answers, with the commerce hint open: the heading and one line. Without JavaScript nothing answers,
 * so a noscript line says ordering needs it and links to Support (03 §1.3), as in the buy module.
 */
function Loading() {
  const w = useWords('checkout');
  const c = useWords('commerce');
  return (
    <div className="co" data-store="loading">
      <div className="wrap wrap--read">
        <h1>{w.title}</h1>
        <p className="co__sumline" role="status">{c.buy.loading.text}</p>
        <noscript><Text as="p" className="co__sumline" text={c.buy.loading.noscript} /></noscript>
      </div>
    </div>
  );
}

/** early_access without an accepted code: the code form first (C30). */
function EarlyGate({ body, onAccepted, refused, order }) {
  const w = useWords('checkout');
  return (
    <div className="co" data-store="early_access">
      <div className="wrap wrap--read">
        <h1>{w.title}</h1>
        <EarlyAccessForm store={body} onAccepted={onAccepted} as="h2" className="co__early" refused={refused} />
        <InProgress order={order} w={w} />
      </div>
    </div>
  );
}

/** Words for each error code of format.js checkForm, plus the zone the store does not deliver to. */
function errorTexts(w) {
  const e = w.errors;
  return {
    name: e.name, email: e.email, phone: e.phone, line1: e.line1, line2: e.line2, postcode: e.postcode, city: e.city,
    state: e.state, zoneEast: e.zoneEast, zoneWest: e.zoneWest, confirm: e.confirm,
    noEast: w.delivery.noEast, noWest: w.delivery.noWest,
  };
}

/** The order form (05 §3.2). `accepted`: an early access code was accepted in this view, so the form says so (C30). */
function OrderForm({ body, code, accepted, onCodeRefused, alert, setAlert, order }) {
  const { lang } = usePage();
  const w = useWords('checkout');
  const p = body.product;
  const manual = body.payment?.provider === 'manual';
  const maxQty = Number.isInteger(p.maxQty) && p.maxQty > 0 ? p.maxQty : 1;
  const saved = useMemo(() => readForm(), []);
  const [cap, setCap] = useState(null); // fewer units left than the limit (qty_unavailable)
  const max = cap ? Math.max(1, Math.min(cap, maxQty)) : maxQty;
  const [qty, setQty] = useState(() => Math.min(Math.max(saved.qty ?? 1, 1), maxQty));
  const [f, setF] = useState(() => ({
    name: '', email: '', phone: '', line1: '', line2: '', postcode: '', city: '', state: '', ...saved, confirm: false,
  }));
  const [shown, setShown] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [hp, setHp] = useState('');
  const key = useRef(null); // { key, sig }: one Idempotency-Key per distinct order (05 §9.3)
  const payRef = useRef(null);
  const texts = errorTexts(w);

  // Zone and money (S5, the purchase review): no delivery fee and no total until the postcode and state agree on a
  // zone the store delivers to. Before that, the delivery row says it shows after them, Pay shows no figure and the
  // phone pay bar shows the item line, so no total ever includes a fee the customer's state may not have.
  const zone = formZone(f);
  const fee = served(body, zone) ? body.shipping[zone].feeSen : null;
  const subtotal = p.priceSen * qty;
  const total = fee === null ? null : subtotal + fee;
  const money = (sen) => rm(sen, { cents: true });

  /** The errors for the current values, as words, in the order of the form. */
  function errorsFor(values) {
    const codes = checkForm(values);
    const z = formZone(values);
    if (z && !served(body, z) && !codes.state) codes.state = z === 'east' ? 'noEast' : 'noWest';
    const out = {};
    for (const k of FIELDS) if (codes[k]) out[k] = texts[codes[k]];
    return out;
  }

  const firstValue = useRef(ringgit(subtotal));
  useEffect(() => { track('begin_checkout', { value: firstValue.current, currency: 'MYR' }); }, []);
  useEffect(() => { if (zone) track('add_shipping_info', { zone }); }, [zone]);
  useEffect(() => { if (qty > max) setQty(max); }, [qty, max]);

  function change(field, value) {
    const next = { ...f, [field]: value };
    setF(next);
    if (field !== 'confirm') saveForm({ [field]: value });
    // While typing, an error shown before may go away; a new one waits for blur or submit (02 §9.14).
    const now = errorsFor(next);
    setShown((s) => {
      const out = { ...s };
      if (s[field] && !now[field]) out[field] = null;
      if ((field === 'postcode' || field === 'state') && s.state && !now.state) out.state = null;
      if (field === 'confirm') out[field] = now[field] ?? null; // a tick is a choice, not typing
      return out;
    });
  }

  function blur(field) {
    const now = errorsFor(f);
    setShown((s) => {
      const out = { ...s, [field]: now[field] ?? null };
      if (field === 'postcode' && 'state' in s) out.state = now.state ?? null;
      return out;
    });
  }

  function changeQty(n) {
    setQty(n);
    saveForm({ qty: n });
    if (shown.qty) setShown((s) => ({ ...s, qty: null }));
  }

  /** The words of a refused order (05 §3.2), and what the page does about it. */
  function refusal(status, data, payload, replayed) {
    const s = w.server;
    const err = data?.error;
    if (err === 'invalid') {
      const fields = data.fields ?? {};
      const next = {};
      for (const [k, v] of Object.entries(fields)) {
        if (k === 'accessCode') { onCodeRefused(); return null; }
        if (k === 'quantity') next.qty = fill(w.errors.qty, { max });
        const field = SERVER_FIELDS[k];
        if (!field) continue;
        if (v === 'postcode_zone_mismatch') next.state = postcodeZone(f.postcode) === 'east' ? texts.zoneEast : texts.zoneWest;
        else next[field] = texts[field];
      }
      if (Object.keys(next).length) {
        setShown((sh) => ({ ...sh, ...next }));
        setFocusKey((k) => k + 1);
        return null;
      }
      return s.other;
    }
    if (err === 'early_access_code') { onCodeRefused(); return null; }
    if (err === 'idempotency_conflict' && !replayed) {
      key.current = { key: uuid(), sig: JSON.stringify(payload) };
      return 'resend';
    }
    if (err === 'price_changed') {
      refresh(lang);
      const sum = data.summary ?? {};
      const totalNow = money(sum.totalSen);
      const end = sum.launchEndedAt ? windowEnd(sum.launchEndedAt, lang) : null;
      const unit = sum.items?.[0]?.unitPriceSen;
      const text = sum.priceRule === 'regular' && end && Number.isInteger(unit)
        ? fill(s.priceChanged.launch, { time: end.time, date: end.date, price: rm(unit), total: totalNow })
        : fill(s.priceChanged.other, { total: totalNow });
      return { heading: s.priceChanged.heading, text };
    }
    if (err === 'sold_out') { refresh(lang); return s.soldOut; }
    if (err === 'qty_unavailable') {
      const n = Number.isInteger(data.available) ? data.available : 0;
      if (n < 1) { refresh(lang); return s.soldOut; }
      setCap(n);
      return { heading: s.fewer.heading, text: fill(s.fewer.text, { n }) };
    }
    if (err === 'customer_limit') {
      const capN = Number.isInteger(data.cap) ? data.cap : null;
      const n = capN !== null && Number.isInteger(data.remaining) ? capN - data.remaining : null;
      return { heading: s.limit.heading, text: fill(s.limit.text, { cap: capN, n }) };
    }
    if (err === 'closed') { refresh(lang); return s.closed; }
    if (err === 'zone_not_served') return s.zone;
    if (err === 'provider_unavailable') {
      if (data.orderNo && data.statusUrl) saveOrder(data.orderNo, data.statusUrl);
      return s.provider; // the same key is kept: pressing Pay again retries this order (05 §9.3)
    }
    if (err === 'rate_limited' || status === 429) {
      // scope 'email': too many orders for this email address in the hour; the same connection can still order
      // with another address, so those words never blame the connection. Without a scope: the per-address limits.
      const words = data?.scope === 'email' ? s.rateEmail : s.rate;
      const minutes = Math.max(1, Math.ceil((Number(data?.retryAfterSeconds) || 60) / 60));
      return { heading: words.heading, text: fill(minutes === 1 ? words.textOne : words.text, { minutes }) };
    }
    return s.other;
  }

  async function send(payload, replayed) {
    let r;
    let data = null;
    try {
      r = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', 'idempotency-key': key.current.key },
        body: JSON.stringify(payload),
        credentials: 'same-origin',
        cache: 'no-store',
      });
      data = await r.json().catch(() => null);
    } catch {
      setBusy(false);
      setAlert(w.server.network); // the key is kept: a second press cannot make a second order
      return;
    }
    if ((r.status === 201 || r.status === 200) && data?.orderNo) {
      saveOrder(data.orderNo, data.statusUrl);
      const url = data.next?.type === 'redirect' ? https(data.next.url) : null;
      if (url) {
        track('checkout_redirect', { value: ringgit(payload.expectedTotalSen), method: 'fpx' });
        window.location.assign(url); // the button stays busy while the payment page opens
        return;
      }
      key.current = null;
      setBusy(false);
      navigate(data.statusUrl);
      return;
    }
    const out = refusal(r.status, data, payload, replayed);
    if (out === 'resend') {
      await send(payload, true);
      return;
    }
    setBusy(false);
    if (out) setAlert(out);
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setAlert(null);
    setSubmitted(true);
    const errs = errorsFor(f);
    setShown(errs);
    if (Object.keys(errs).length || total === null) {
      setFocusKey((k) => k + 1);
      return;
    }
    const line2 = tidy(f.line2);
    const payload = {
      sku: p.sku,
      quantity: qty,
      locale: lang === 'ms' ? 'ms' : 'en',
      customer: { name: tidy(f.name), email: f.email.trim(), phone: f.phone.trim() },
      address: {
        line1: tidy(f.line1), ...(line2 ? { line2 } : {}), postcode: f.postcode.replace(/\s/g, ''), city: tidy(f.city), state: f.state,
      },
      requirementsConfirmed: true,
      expectedTotalSen: total,
      ...(code ? { accessCode: code } : {}),
      website: hp,
    };
    const sig = JSON.stringify(payload);
    if (!key.current || key.current.sig !== sig) key.current = { key: uuid(), sig };
    setBusy(true);
    await send(payload, false);
  }

  const summaryErrors = submitted
    ? [...(shown.qty ? [{ id: 'co-qty-label', text: shown.qty }] : []), ...FIELDS.filter((k) => shown[k]).map((k) => ({ id: `co-${k}`, text: shown[k] }))]
    : [];
  const zoneWords = w.delivery.zones;
  const deliveryOk = zone && served(body, zone)
    ? [
      fill(w.delivery[zone], { fee: money(body.shipping[zone].feeSen) }),
      (() => { const d = dayRange(body.shipping[zone].days, w.delivery.range); return d ? fill(w.delivery.days, { days: d }) : null; })(),
    ].filter(Boolean).join(' ')
    : null;
  const methods = methodWords(body.payment?.methods, w.methods);
  const payline = methods ? fill(manual ? w.payline.transfer : w.payline.online, { methods }) : null;
  const payLabel = manual ? w.pay.transfer : total === null ? w.pay.onlineNoTotal : fill(w.pay.online, { total: money(total) });
  const busyLabel = manual ? w.pay.busyTransfer : w.pay.busyOnline;
  const field = (name, rest) => ({
    id: `co-${name}`,
    name,
    value: f[name],
    onChange: (e) => change(name, e.target.value),
    onBlur: () => blur(name),
    error: shown[name] ?? undefined,
    ...rest,
  });

  return (
    <div className="co" data-store={body.state}>
      <div className="wrap wrap--read">
        <h1>{w.title}</h1>
        {accepted ? <Notice tone="ok" className="co__when">{w.early.accepted}</Notice> : null}
        <Text as="p" className="co__sumline" text={w.sumLine} values={{ qty, name: p.name, total: total === null ? null : money(total) }} />
        <InProgress order={order} w={w} />
        <ServerAlert alert={alert} />
        <ErrorSummary className="co__errsum" heading={w.errors.heading} errors={summaryErrors} focusKey={focusKey} />

        <form className="co__form" id="co-form" noValidate onSubmit={submit}>
          <section className="co__product" aria-labelledby="co-pname">
            <Picture image={device.thumb} alt="" sizes="88px" imgClassName="co__thumb" />
            <div>
              <h2 className="co__pname" id="co-pname">{p.name}</h2>
              <p className="co__price">{money(p.priceSen)}</p>
            </div>
            <div className="co__qty">
              <span className="co__qty-label" id="co-qty-label" tabIndex={-1}>{w.buy.open.qty}</span>
              <Qty value={qty} min={1} max={max} onChange={changeQty} labelledBy="co-qty-label" fewer={w.buy.open.fewer} more={w.buy.open.more} />
              <span className="co__hint">{fill(w.buy.open.max, { max: maxQty })}</span>
              {shown.qty ? <p className="field__error" role="alert">{shown.qty}</p> : null}
            </div>
          </section>

          <section className="co__block" aria-labelledby="co-before-h">
            <h2 className="co__h" id="co-before-h">{w.before.heading}</h2>
            <div className="co__before">
              <Text as="p" text={w.before.text} />
              <Text as="p" text={w.before.android} />
              <Text as="p" text={w.before.iphone} />
              <p><Link className="link" to="/compatibility">{w.before.link}</Link></p>
            </div>
          </section>

          <fieldset className="co__block co__fields">
            <legend className="co__h">{w.details.heading}</legend>
            <Field {...field('name', { label: w.details.name, hint: w.details.nameHint, type: 'text', autoComplete: 'name', maxLength: 100, ...REQUIRED })} />
            <Field {...field('email', { label: w.details.email, hint: w.details.emailHint, type: 'email', inputMode: 'email', spellCheck: false, autoCapitalize: 'off', autoComplete: 'email', maxLength: 254, ...REQUIRED })} />
            <Field {...field('phone', { label: w.details.phone, hint: w.details.phoneHint, type: 'tel', inputMode: 'tel', autoComplete: 'tel', maxLength: 20, ...REQUIRED })} />
          </fieldset>

          <fieldset className="co__block co__fields">
            <legend className="co__h">{w.address.heading}</legend>
            <Field {...field('line1', { label: w.address.line1, type: 'text', autoComplete: 'address-line1', maxLength: 120, ...REQUIRED })} />
            <Field {...field('line2', { label: w.address.line2, optional: true, type: 'text', autoComplete: 'address-line2', maxLength: 120 })} />
            <div className="co__pair">
              <Field {...field('postcode', { label: w.address.postcode, type: 'text', inputMode: 'numeric', autoComplete: 'postal-code', maxLength: 5, ...REQUIRED })} />
              <Field {...field('city', { label: w.address.city, type: 'text', autoComplete: 'address-level2', maxLength: 60, ...REQUIRED })} />
            </div>
            <Field
              {...field('state', { label: w.address.state, autoComplete: 'address-level1', ...REQUIRED })}
              as="select"
              options={[{ value: '', label: w.address.choose }, ...w.states]}
            />
            {deliveryOk ? <p className="field__ok co__delivery" role="status">{deliveryOk}</p> : null}
            <Text as="p" className="co__why" text={w.why} />
          </fieldset>

          {/* The form's end: the summary, the confirmation and Pay. A plain block on phones and tablets; from
              1024 px the right column that stays in view (visual pass, checkout.css). Order and logic unchanged. */}
          <div className="co__side">
            <section className="co__block" aria-labelledby="co-sum-h">
              <h2 className="co__h" id="co-sum-h">{w.summary.heading}</h2>
              <Rows>
                <Row title={fill(w.summary.line, { name: p.name, qty })} end={money(subtotal)} />
                <Row
                  title={served(body, zone) ? fill(w.summary.deliveryTo, { zone: zoneWords[zone] }) : w.summary.delivery}
                  end={fee === null ? w.summary.deliveryLater : money(fee)}
                />
              </Rows>
              {total !== null ? <Readout className="co__total" label={w.summary.total} figure={money(total)} /> : null}
              <p className="co__taxes">{w.summary.taxes}</p>
              {payline ? <p className="co__payline">{payline}</p> : null}
              <p className="co__payline">{manual ? w.change.transfer : w.change.online}</p>
            </section>

            <Check
              id="co-confirm"
              className="co__confirm"
              label={w.confirm}
              checked={f.confirm}
              onChange={(e) => change('confirm', e.target.checked)}
              error={shown.confirm ?? undefined}
              {...REQUIRED}
            />

            <Text as="p" className="co__agree" text={manual ? w.agree.transfer : w.agree.online} />

            <div className="co__payrow" ref={payRef}>
              <Button type="submit" className="co__pay" busy={busy} busyLabel={busyLabel}>{payLabel}</Button>
            </div>

            {manual ? null : <p className="co__under">{w.under}</p>}
            <Text as="p" className="co__under" text={w.questions} />
          </div>

          <div className="co__hp" aria-hidden="true">
            <label htmlFor="co-website">{w.hp}</label>
            <input id="co-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
          </div>
        </form>
      </div>

      <PayBar label={total === null ? fill(w.summary.line, { name: p.name, qty }) : w.summary.total} figure={money(total ?? subtotal)} watch={payRef}>
        <button className="btn btn--primary" type="submit" form="co-form" aria-busy={busy ? 'true' : undefined}>
          {busy ? busyLabel : payLabel}
        </button>
      </PayBar>
    </div>
  );
}

/**
 * open and early_access: the code gate (C30) or the order form. After a right code the form replaces the gate with
 * "Code accepted. You can order now." under its H1, and the H1 takes the focus the gate's field or button had.
 */
function Counter({ body, alert, setAlert, order }) {
  const early = body.state === 'early_access';
  const [code, setCode] = useState(() => (early ? readAccess() : null));
  const [refused, setRefused] = useState(false);
  const [accepted, setAccepted] = useState(false);
  useKeepFocus();
  if (early && !code) {
    return <EarlyGate body={body} order={order} refused={refused} onAccepted={(v) => { setRefused(false); setAccepted(true); setCode(v); }} />;
  }
  return (
    <OrderForm
      body={body}
      code={early ? code : null}
      accepted={accepted}
      onCodeRefused={() => { clearAccess(); setRefused(true); setAccepted(false); setCode(null); }}
      alert={alert}
      setAlert={setAlert}
      order={order}
    />
  );
}

export default function Checkout() {
  const store = useStore();
  const hydrated = useHydrated();
  const [alert, setAlert] = useState(null);
  const [order, setOrder] = useState(null);
  useEffect(() => { if (hydrated) setOrder(readOrder()); }, [hydrated]);
  useKeepFocus();

  if (store.status === 'idle' || store.status === 'loading') {
    return commerceHint === 'open' ? <Loading /> : <Closed body={null} alert={null} order={null} />;
  }
  const body = store.body ?? { state: 'closed' };
  if ((body.state === 'open' || body.state === 'early_access') && Number.isInteger(body.product?.priceSen)
    && typeof body.product?.sku === 'string') {
    return <Counter body={body} alert={alert} setAlert={setAlert} order={order} />;
  }
  if (HALTED[body.state]) return <Halted state={body.state} alert={alert} order={order} />;
  return <Closed body={body} alert={alert} order={order} />;
}
