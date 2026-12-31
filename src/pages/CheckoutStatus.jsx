// /checkout/status and /ms/checkout/status: the order status, "The counter" (05 §4.3; 02 §9.20; key screen
// direction/final/status.html). Owner: the commerce UI builder. Contract: docs/revamp/build/contracts.md.
//
// - The link carries the order's public id and its status token: /checkout/status?order=<22 chars>&t=<token>
//   (server/commerce/view.js statusPath). The prerender has no query, so the server render and the first client
//   render show the neutral "Getting the latest status" block (without JavaScript, with a line that the page needs
//   it and a link to Support); after hydration the page reads the query and asks GET /api/orders/{publicId} with the
//   token in X-Order-Token.
// - Every state the server has, each with the customer's next step: created, pending_payment (and, for online
//   payments, the after-2-minutes wording with the way back to the payment page), the bank transfer instructions
//   for the manual provider, paid (and shipped, and a part refund), failed, expired, cancelled, refunded and
//   needs_review. A missing or wrong link, or one the server does not know, is "We cannot find this order". A status
//   this page does not know keeps the order's details, says to contact us with the order number, and links to Support.
// - While the order is open the page asks again: every 3 s for the first minute, then every 10 s, never sooner
//   than the server's checkAgainAfterMs, and not while the tab is hidden. After 5 minutes it stops and offers
//   "Check again". A 429 (too many reads from one address, which carrier NAT shares between many phones) keeps the
//   current view and asks again no sooner than Retry-After; it never shows "We could not reach BYKI".
// - Changes are announced (aria-live). The page moves focus only to give back focus a swap lost: when the block
//   that held it is replaced (the waiting block by the first answer after a navigation, the transfer details by a
//   cancelled order), the new H1 takes it (useKeepFocus); the cancel question takes it when it opens, and "Cancel
//   this order" when the order is kept.
// - Paid and shipped carry the page's one band, with the heading as its line (C11).
// - When this tab placed the order and it is paid, purchase is sent once (analytics is off at launch) and the
//   saved checkout form and order are cleared (src/commerce/session.js).
import '../styles/pages/checkout.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Band } from '../components/Band.jsx';
import { Button, ButtonLink, Actions } from '../components/Button.jsx';
import { Readout } from '../components/Readout.jsx';
import { Rows, Row, Dot, StateHeading } from '../components/Rows.jsx';
import { Notice } from '../components/Form.jsx';
import { Text, fill } from '../components/Text.jsx';
import { ExternalLink, Link } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { useLocation } from '../router/index.jsx';
import { track } from '../lib/track.js';
import { whatsappLink } from '../site.config.js';
import { rm, ringgit, instant, dateMY, timeMY, uuid, dayRange } from '../commerce/format.js';
import { readOrder, clearOrder, clearForm } from '../commerce/session.js';
import { readStatusQuery } from '../commerce/status-link.js';

const FINAL = new Set(['paid', 'expired', 'cancelled', 'refunded', 'needs_review']);
const MINUTE = 60_000;
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/**
 * Gives back focus this page's own swaps lost (WCAG 2.4.3). After a navigation the router focuses the waiting
 * block's H1, and the first answer replaces that block; a cancelled order replaces the transfer details that held
 * the focused button. When the element that last had focus went with the block and nothing else has focus, the new
 * H1 takes it without scrolling, as Layout does after a navigation. Focus the visitor moved elsewhere stays.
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

/** { order, t } from the address, or null when either is missing or malformed (src/commerce/status-link.js). */
export function readQuery(search) {
  return readStatusQuery(search);
}

const https = (url) => {
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
};

async function getOrder(q, signal) {
  const r = await fetch(`/api/orders/${q.order}`, {
    headers: { accept: 'application/json', 'x-order-token': q.t },
    cache: 'no-store',
    credentials: 'same-origin',
    signal,
  });
  if (r.status === 404) return { kind: 'bad' };
  // 429: too many status reads from this address (carrier NAT puts many phones behind one). BYKI answered, so this
  // is not an outage; Retry-After says how many seconds to wait.
  if (r.status === 429) {
    const after = Number(r.headers.get('retry-after'));
    return { kind: 'busy', retryAfter: Number.isFinite(after) && after > 0 ? Math.min(after, 600) : 10 };
  }
  if (!r.ok) return { kind: 'error' };
  const body = await r.json();
  return body && typeof body.status === 'string' ? { kind: 'ok', body } : { kind: 'error' };
}

async function postAction(q, action) {
  const r = await fetch(`/api/orders/${q.order}/${action}`, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'x-order-token': q.t,
      ...(action === 'retry' ? { 'idempotency-key': uuid() } : {}),
    },
    body: '{}',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  let body = null;
  try {
    body = await r.json();
  } catch {
    body = null;
  }
  return { status: r.status, body };
}

/** A row of the transfer details with a Copy button. */
function CopyRow({ title, value, w }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  const canCopy = typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.writeText);
  return (
    <Row
      title={title}
      end={(
        <>
          <span className="st__val">{value}</span>
          {canCopy ? (
            <button
              type="button"
              className="st__copy link"
              aria-label={fill(w.copyLabel, { what: title.toLowerCase() }) ?? w.copy}
              onClick={() => { navigator.clipboard.writeText(value).then(() => setCopied(true), () => {}); }}
            >
              {copied ? w.copied : w.copy}
            </button>
          ) : null}
        </>
      )}
    />
  );
}

/** The manual provider's transfer instructions (05 §4.3 "Bank transfer"). */
function Transfer({ body, w, lang, onCancel, cancelling }) {
  const t = body.transfer ?? {};
  const total = rm(t.amountSen ?? body.totalSen, { cents: true });
  const payBy = instant(t.payBy ?? body.expiresAt);
  const [asking, setAsking] = useState(false);
  // Opening or closing the question replaces the focused button, so focus follows: to the question when it opens,
  // back to "Cancel this order" when the order is kept (WCAG 2.4.3).
  const turned = useRef(false);
  const box = useRef(null);
  useEffect(() => {
    if (!turned.current) return;
    turned.current = false;
    box.current?.querySelector(asking ? '.st__q' : 'button')?.focus();
  }, [asking]);
  const turn = (open) => { turned.current = true; setAsking(open); };
  const rows = [
    [w.accountName, t.accountName],
    [w.bank, t.bankName],
    [w.accountNo, t.accountNo],
    [w.duitnow, t.duitnowId],
    [w.reference, t.reference],
    [w.amount, total],
  ].filter(([, v]) => typeof v === 'string' && v);
  return (
    <>
      <Text
        as="p"
        className="st__text"
        text={w.text}
        values={{ total, reference: t.reference, time: timeMY(payBy, lang), date: dateMY(payBy, lang) }}
      />
      {t.test ? <Notice tone="warn" role="note" className="st__test">{w.test}</Notice> : null}
      <h2 className="st__sub">{w.details}</h2>
      <Rows className="st__rows st__transfer">
        {rows.map(([title, value]) => <CopyRow key={title} title={title} value={value} w={w} />)}
      </Rows>
      <p className="st__note">{w.after}</p>
      {body.actions?.cancel ? (
        <div ref={box}>
          {asking ? (
            <div className="st__ask" role="group" aria-label={w.cancel}>
              <p className="st__q" tabIndex={-1}>{fill(w.ask, { orderNo: body.orderNo })}</p>
              <Actions>
                <Button variant="secondary" busy={cancelling} busyLabel={w.busy} onClick={onCancel}>{w.yes}</Button>
                <Button variant="secondary" onClick={() => turn(false)}>{w.no}</Button>
              </Actions>
            </div>
          ) : (
            <Actions className="st__actions">
              <Button variant="secondary" onClick={() => turn(true)}>{w.cancel}</Button>
            </Actions>
          )}
        </div>
      ) : null}
    </>
  );
}

/** The heading, tone and text for a status answer (05 §4.3). */
function describe(body, w, lang, now) {
  const num = body.orderNo;
  const email = body.emailMasked;
  const at = (v) => {
    const ms = instant(v);
    return ms === null ? {} : { time: timeMY(ms, lang), date: dateMY(ms, lang) };
  };
  const manual = body.provider === 'manual';
  switch (body.status) {
    case 'created':
      if (manual) return { kind: 'transfer', tone: 'warn', heading: fill(w.transfer.heading, { total: rm(body.totalSen, { cents: true }) }) };
      return { kind: 'created', tone: 'warn', heading: w.created.heading, text: w.created.text };
    case 'pending_payment': {
      if (manual) return { kind: 'transfer', tone: 'warn', heading: fill(w.transfer.heading, { total: rm(body.totalSen, { cents: true }) }) };
      const since = instant(body.pendingSince) ?? instant(body.createdAt);
      if (since !== null && now - since > 2 * MINUTE) {
        return { kind: 'slow', tone: 'warn', heading: w.slow.heading, text: fill(w.slow.text, { email }) };
      }
      return { kind: 'pending', tone: 'warn', heading: w.pending.heading, text: w.pending.text };
    }
    case 'paid':
      if (body.fulfilment === 'shipped' && body.shipment) {
        const s = body.shipment;
        return {
          kind: 'shipped', tone: 'ok', band: true, heading: w.shipped.heading,
          text: fill(w.shipped.text, { date: at(s.shippedAt).date, courier: s.courier, tracking: s.trackingNo }),
        };
      }
      return { kind: 'paid', tone: 'ok', band: true, heading: w.paid.heading, text: fill(w.paid.text, { orderNo: num, email }) };
    case 'failed':
      return { kind: 'failed', tone: 'bad', heading: w.failed.heading, text: fill(w.failed.text, { orderNo: num }) };
    case 'expired':
      return {
        kind: 'expired', tone: 'none', heading: w.expired.heading,
        text: manual ? fill(w.expired.transfer, { ...at(body.expiresAt), orderNo: num }) : w.expired.online,
      };
    case 'cancelled':
      return { kind: 'cancelled', tone: 'none', heading: w.cancelled.heading, text: fill(w.cancelled.text, { orderNo: num, date: at(body.cancelledAt).date }) };
    case 'refunded':
      return {
        kind: 'refunded', tone: 'none', heading: w.refunded.heading,
        text: fill(w.refunded.text, { amount: rm(body.refundedSen, { cents: true }), date: at(body.refundedAt).date }),
      };
    case 'needs_review':
      return { kind: 'review', tone: 'warn', heading: w.review.heading, text: fill(w.review.text, { orderNo: num }) };
    default:
      // A status this page does not know (a newer server): the details stay, with the way to ask about the order.
      return { kind: 'unknown', tone: 'warn', heading: w.title, text: fill(w.unknown, { orderNo: num }) };
  }
}

/**
 * The order number, the lines, delivery and the total (status.html .st-rest). An order placed in the other language
 * shows the product's name in this page's language once the answer carries its SKU (request commerce-ui-005); until
 * then, and for a SKU these words do not name, the name stored with the order.
 */
function Summary({ body, w, zones, lang }) {
  const items = Array.isArray(body.items) ? body.items : [];
  const nameOf = (i) => {
    const named = body.locale && body.locale !== lang && typeof i.sku === 'string' ? w.products?.[i.sku] : null;
    return typeof named === 'string' ? named : i.name;
  };
  return (
    <>
      <Readout className="st__ro" label={w.order} figure={body.orderNo} />
      <Rows className="st__rows">
        {items.map((i) => (
          <Row
            key={`${i.name}-${i.quantity}`}
            title={fill(w.rows.line, { name: nameOf(i), qty: i.quantity })}
            end={rm(i.unitPriceSen * i.quantity, { cents: true })}
          />
        ))}
        {Number.isInteger(body.deliverySen) ? (
          <Row title={fill(w.rows.delivery, { zone: zones[body.deliveryZone] }) ?? w.rows.deliveryPlain} end={rm(body.deliverySen, { cents: true })} />
        ) : null}
        <Row className="st__sum" title={w.rows.total} end={rm(body.totalSen, { cents: true })} />
      </Rows>
    </>
  );
}

export default function CheckoutStatus() {
  const { lang } = usePage();
  const w = useWords('checkout-status');
  const hydrated = useHydrated();
  const loc = useLocation();
  const q = useMemo(() => (hydrated ? readQuery(loc.search) : undefined), [hydrated, loc.search]);
  const [view, setView] = useState({ phase: 'loading', body: null });
  const [stopped, setStopped] = useState(false);
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState(null); // 'retry' | 'cancel'
  const [note, setNote] = useState(null);
  const [now, setNow] = useState(0);
  const sent = useRef(new Set());
  const phase = useRef(view.phase); // the phase on screen, for the polling below
  useEffect(() => { phase.current = view.phase; });
  useKeepFocus();

  // Ask for the order, and again while it is open (05 §4.3).
  useEffect(() => {
    if (q === undefined) return undefined;
    if (q === null) {
      setView({ phase: 'bad', body: null });
      return undefined;
    }
    let alive = true;
    let timer = null;
    const ctl = new AbortController();
    const started = Date.now();
    setStopped(false);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', onVisible);
      run();
    };
    async function run() {
      if (!alive) return;
      if (document.visibilityState === 'hidden') {
        document.addEventListener('visibilitychange', onVisible);
        return;
      }
      let res;
      try {
        res = await getOrder(q, ctl.signal);
      } catch {
        res = { kind: 'error' };
      }
      if (!alive) return;
      setNow(Date.now());
      if (res.kind === 'bad') {
        setView({ phase: 'bad', body: null });
        return;
      }
      const limited = res.kind === 'busy';
      if (res.kind === 'ok') setView({ phase: 'ready', body: res.body });
      // A 429 keeps what the page shows: "Getting the latest status" stays true, a shown order stays, and the page
      // never says it could not reach BYKI. Anything else that failed: the offline block, unless an order is shown.
      else if (limited) setView((v) => (v.phase === 'offline' ? { phase: 'loading', body: null } : v));
      else setView((v) => (v.phase === 'ready' ? v : { phase: 'offline', body: null }));
      const body = res.kind === 'ok' ? res.body : null;
      if (body && body.checkAgainAfterMs == null) return; // a final state: nothing more to ask
      const age = Date.now() - started;
      // After 5 minutes the page stops and offers Check again, except while a 429 keeps it on "Getting the latest
      // status": that line has no Check again, so it keeps asking at the server's pace.
      if (age > 5 * MINUTE && !(limited && phase.current !== 'ready')) {
        setStopped(true);
        return;
      }
      const delay = Math.max(age < MINUTE ? 3000 : 10_000, Number(body?.checkAgainAfterMs) || 0, limited ? res.retryAfter * 1000 : 0);
      timer = setTimeout(run, delay);
    }
    run();
    return () => {
      alive = false;
      clearTimeout(timer);
      ctl.abort();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [q, round]);

  const body = view.phase === 'ready' ? view.body : null;

  // Once per order and tab: the purchase event, and the saved form and order cleared (session.js).
  useEffect(() => {
    if (!body || sent.current.has(`${body.orderNo}:${body.status}`)) return;
    sent.current.add(`${body.orderNo}:${body.status}`);
    const mine = readOrder()?.orderNo === body.orderNo;
    if (body.status === 'paid' && mine) {
      track('purchase', { transaction_id: body.orderNo, value: ringgit(body.totalSen), currency: 'MYR' });
      clearForm();
    }
    if (body.status === 'failed') track('payment_failed', { reason: 'bank' });
    if (mine && FINAL.has(body.status)) clearOrder();
  }, [body]);

  async function retry() {
    if (!q || busy) return;
    setBusy('retry');
    setNote(null);
    try {
      const r = await postAction(q, 'retry');
      const url = r.body?.next?.type === 'redirect' ? https(r.body.next.url) : null;
      if ((r.status === 200 || r.status === 201) && url) {
        track('checkout_redirect', { value: ringgit(body?.totalSen), method: 'fpx' });
        window.location.assign(url);
        return;
      }
      if (r.status === 429) setNote(w.tooMany);
      else if (r.status !== 409 && !(r.status === 200 || r.status === 201)) setNote(w.actionFailed);
      setRound((n) => n + 1);
    } catch {
      setNote(w.actionFailed);
    }
    setBusy(null);
  }

  async function cancel() {
    if (!q || busy) return;
    setBusy('cancel');
    setNote(null);
    try {
      const r = await postAction(q, 'cancel');
      if (r.status === 200 && r.body?.status) setView({ phase: 'ready', body: r.body });
      else if (r.status === 429) setNote(w.tooMany);
      else setNote(w.actionFailed);
      if (r.status !== 200) setRound((n) => n + 1);
    } catch {
      setNote(w.actionFailed);
    }
    setBusy(null);
  }

  const checkAgain = <Button variant="secondary" onClick={() => setRound((n) => n + 1)}>{w.actions.check}</Button>;

  // Before hydration, and until the first answer: the neutral block (no order data in the HTML). Without JavaScript
  // nothing answers, so a noscript line says the page needs it and links to Support (as the buy module, 03 §1.3).
  if (view.phase === 'loading') {
    return (
      <div className="wrap wrap--read st st-rest">
        <h1 className="st__h">{w.title}</h1>
        <p className="st__text" role="status">{w.loading}</p>
        <noscript><Text as="p" className="st__note" text={w.noscript} /></noscript>
      </div>
    );
  }

  if (view.phase === 'bad' || view.phase === 'offline') {
    const bad = view.phase === 'bad';
    const t = bad ? w.bad : w.offline;
    return (
      <div className="wrap wrap--read st st-rest" aria-live="polite">
        <StateHeading className="st__h" tone={bad ? 'none' : 'warn'}>{t.heading}</StateHeading>
        <p className="st__text">{t.text}</p>
        <Actions className="st__actions">
          {bad ? <ButtonLink to="/support#contact">{w.bad.support}</ButtonLink> : checkAgain}
        </Actions>
      </div>
    );
  }

  const d = describe(body, w, lang, now || Date.now());
  const zones = w.zones;
  const manualOpen = d.kind === 'transfer';
  const canRetry = Boolean(body.actions?.retry);
  const resume = d.kind === 'slow' ? https(body.actions?.resumeUrl) : null;
  const restart = ['failed', 'expired', 'cancelled'].includes(d.kind) && !canRetry;
  const wa = whatsappLink(fill(w.whatsappText, { orderNo: body.orderNo }) ?? '');
  // The server sends dispatchWorkingDays as [min, max] or null (server/commerce/config.js): "1 to 2", or "2" when both
  // ends agree; no line until the owner sets it (F5, the purchase review).
  const dispatchDays = dayRange(body.dispatchWorkingDays, w.paid.range);
  const dispatch = dispatchDays ? fill(w.paid.dispatch, { days: dispatchDays }) : null;
  const partial = d.kind === 'paid' && body.refundedSen > 0
    ? fill(w.paid.partial, { amount: rm(body.refundedSen, { cents: true }), date: dateMY(instant(body.refundedAt), lang) })
    : null;
  const tracking = d.kind === 'shipped' ? https(body.shipment?.trackingUrl) : null;

  return (
    <div className="st-page" data-status={body.status}>
      <div className="st-live" aria-live="polite">
        {d.band ? (
          <Band className="st-band" lineAs="h1" line={<><Dot tone="ok" /><span>{d.heading}</span></>} />
        ) : null}
        <div className={d.band ? 'wrap wrap--read st st--after' : 'wrap wrap--read st'}>
          {d.band ? null : <StateHeading className="st__h" tone={d.tone}>{d.heading}</StateHeading>}
          {manualOpen ? null : <Text as="p" className="st__text" text={d.text} />}
          {partial ? <p className="st__note">{partial}</p> : null}
        </div>
      </div>

      <div className="wrap wrap--read st-rest">
        {manualOpen ? (
          <Transfer body={body} w={w.transfer} lang={lang} onCancel={cancel} cancelling={busy === 'cancel'} />
        ) : null}

        <Summary body={body} w={w} zones={zones} lang={lang} />

        {d.kind === 'unknown' ? (
          <Actions className="st__actions">
            <ButtonLink to="/support#contact">{w.bad.support}</ButtonLink>
          </Actions>
        ) : null}
        {canRetry && ['created', 'failed'].includes(d.kind) ? (
          <Actions className="st__actions">
            <Button busy={busy === 'retry'} busyLabel={w.actions.retryBusy} onClick={retry}>{w.actions.retry}</Button>
          </Actions>
        ) : null}
        {resume ? (
          <Actions className="st__actions">
            <a className="btn btn--primary" href={resume} rel="noopener noreferrer" data-primary="">{w.slow.resume}</a>
          </Actions>
        ) : null}
        {restart ? (
          <Actions className="st__actions">
            <ButtonLink to="/checkout">{w.actions.again}</ButtonLink>
          </Actions>
        ) : null}
        {note ? <Notice tone="bad" role="alert" className="st__note">{note}</Notice> : null}
        {stopped && body.checkAgainAfterMs != null ? (
          <div className="st__stopped">
            <p className="st__note">{w.stopped}</p>
            <Actions>{checkAgain}</Actions>
          </div>
        ) : null}

        {d.kind === 'paid' && (dispatch || w.paid.change) ? (
          <div className="st__more">
            <h2>{w.paid.next}</h2>
            {dispatch ? <p>{dispatch}</p> : null}
            <Text as="p" text={w.paid.change} />
          </div>
        ) : null}
        {d.kind === 'paid' ? (
          <div className="st__more">
            <h2>{w.paid.wait}</h2>
            <p><Link className="link link--standalone" to="/guide#start">{w.paid.port}</Link></p>
            {w.paid.play ? (
              <p><ExternalLink className="link link--standalone" href={w.paid.play} event="play_store_click">{w.paid.app}</ExternalLink></p>
            ) : null}
          </div>
        ) : null}
        {d.kind === 'shipped' ? (
          <div className="st__more">
            {tracking ? <p><a className="link link--standalone" href={tracking} rel="noopener noreferrer">{w.shipped.track}</a></p> : null}
            <h2>{w.shipped.arrive}</h2>
            <Text as="p" text={w.shipped.arriveText} />
          </div>
        ) : null}

        <Text as="p" className="st__contact" text={w.questions} />
        {wa ? (
          <p className="st__contact">
            <ExternalLink className="link" href={wa} event="whatsapp_click">{w.whatsapp}</ExternalLink>
          </p>
        ) : null}
      </div>
    </div>
  );
}
