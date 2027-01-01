// /order/<order number> and /ms/order/<order number>: where the payment service sends the buyer after paying
// (server/src/orders.js builds `${SITE_URL}${lang === 'ms' ? '/ms' : ''}/order/${ref}`). Owner: PAY (R3; the owner's
// items 5 and 7). Our status page's layout and parts ("The counter", checkout.css), his service and rules (his
// src/pages/OrderStatus.jsx):
//
// - vercel.json serves the prerendered shell /order/status for every order number; the server render and the first
//   client render show "Checking your payment" with no order data, so hydration matches whatever the number is.
// - After hydration the page asks GET {site.pay}/orders/<ref> every 3 s for two minutes. Coming back here proves
//   nothing by itself: the service asks Lean.x, and only Lean.x's own answer makes an order paid.
//     paid      Payment received, in the page's one band
//     failed    Payment not completed, with Order again
//     expired   This order has expired, with Order again (still matched if the money arrives later)
//     pending   after two minutes still pending: Payment not confirmed yet, with Continue to payment (the service's
//               payUrl, sent only while the order is pending) and Check again
//     404       Order not found
//     no answer We could not check your order, with Check again
//   A paid amount that is not the order's total ('review') is answered as pending by the service itself.
// - The router writes every path in lower case (src/router/path.js); an order number is upper case (server/src/orders.js
//   REF), so the page asks for it in upper case.
// - The order's number, its lines, delivery and total show once the service has answered; nothing names the buyer.
import '../styles/pages/checkout.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Band } from '../components/Band.jsx';
import { Button, ButtonLink, Actions } from '../components/Button.jsx';
import { Readout } from '../components/Readout.jsx';
import { Rows, Row, Dot, StateHeading } from '../components/Rows.jsx';
import { Text, fill } from '../components/Text.jsx';
import { ExternalLink } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import { useLocation } from '../router/index.jsx';
import { site, whatsappLink } from '../site.config.js';
import { ringgit } from '../lib/order.js';
import { clearForm } from '../commerce/session.js';

const EVERY = 3000;
const TRIES = 40; // two minutes of asking, then the buyer is told it is not confirmed yet (his OrderStatus.jsx)
// An order number as the payment service writes it (server/src/orders.js REF).
const REF = /^BYKI-[0-9A-Z]{6,12}-[0-9A-F]{12}$/;

/** RM96.30, from sen. */
const money = (sen) => (Number.isInteger(sen) ? `RM${ringgit(sen)}` : '');

/** The service's payUrl for an order still pending, http or https only. */
const pageUrl = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null);

/** The order number in the address, in upper case: '/ms/order/byki-mjxyz12-0123456789ab' gives 'BYKI-MJXYZ12-0123456789AB'. */
export const refFrom = (pathname) => decodeURIComponent(String(pathname ?? '').split('/').filter(Boolean).pop() ?? '').toUpperCase();

function Details({ order, w }) {
  return (
    <>
      <Readout className="st__ro" label={w.ref} figure={order.ref} />
      <Rows className="st__rows">
        <Row title={fill(w.line, { qty: order.qty })} end={money(order.items)} />
        <Row title={w.delivery} end={money(order.delivery)} />
        <Row className="st__sum" title={w.total} end={money(order.total)} />
      </Rows>
    </>
  );
}

function Contact({ w, number }) {
  const wa = whatsappLink(fill(w.whatsappText, { ref: number }) ?? '');
  return wa ? (
    <p className="st__contact">
      <ExternalLink className="link" href={wa} event="whatsapp_click">{w.whatsapp}</ExternalLink>
    </p>
  ) : null;
}

export default function OrderStatus() {
  const w = useWords('order-status');
  const loc = useLocation();
  const ref = refFrom(loc.pathname);
  // 'checking' | 'paid' | 'pending' | 'failed' | 'expired' | 'missing' | 'offline'
  const [view, setView] = useState('checking');
  const [order, setOrder] = useState(null);
  const run = useRef(0);

  const check = useCallback(async () => {
    const mine = ++run.current;
    setView('checking');
    for (let i = 0; i < TRIES; i += 1) {
      let res;
      try {
        // The shell's own address (/order/status) and anything else that is not an order number (server/src/orders.js REF)
        // are not asked about.
        if (!site.pay || !REF.test(ref)) return setView('missing');
        res = await fetch(`${site.pay}/orders/${encodeURIComponent(ref)}`);
      } catch {
        if (mine === run.current) setView('offline');
        return undefined;
      }
      if (mine !== run.current) return undefined;
      // Every answer is read to its end, so the request is finished (an unread body keeps it open).
      const body = await res.json().catch(() => null);
      if (mine !== run.current) return undefined;
      if (res.status === 404) return setView('missing');
      const data = res.ok ? body : null;
      if (data) {
        setOrder(data);
        if (data.status === 'paid') return setView('paid');
        if (data.status === 'failed' || data.status === 'expired') return setView(data.status);
      }
      await new Promise((r) => { setTimeout(r, EVERY); });
      if (mine !== run.current) return undefined;
    }
    setView('pending');
    return undefined;
  }, [ref]);

  useEffect(() => {
    check();
    return () => { run.current += 1; };
  }, [check]);

  // A paid order: the details this tab kept for the form are no longer needed (src/commerce/session.js).
  useEffect(() => {
    if (view === 'paid') clearForm();
  }, [view]);

  const support = <ButtonLink to="/support#contact" variant="secondary">{w.actions.support}</ButtonLink>;

  // Before the first answer (and in the prerendered shell), and when there is no order to show.
  if (view === 'checking' || view === 'missing' || view === 'offline') {
    const t = w[view];
    return (
      <div className="wrap wrap--read st st-rest" aria-live="polite">
        {view === 'checking' ? <h1 className="st__h">{t.heading}</h1> : <StateHeading className="st__h" tone={view === 'offline' ? 'warn' : 'none'}>{t.heading}</StateHeading>}
        <p className="st__text" role={view === 'checking' ? 'status' : undefined}>{t.text}</p>
        {view === 'checking' ? null : (
          <Actions className="st__actions">
            {view === 'offline' ? <Button onClick={check}>{w.actions.check}</Button> : null}
            {support}
          </Actions>
        )}
      </div>
    );
  }

  const t = w[view];
  const resume = view === 'pending' ? pageUrl(order?.payUrl) : null;
  return (
    <div className="st-page" data-status={view}>
      <div className="st-live" aria-live="polite">
        {view === 'paid' ? <Band className="st-band" lineAs="h1" line={<><Dot tone="ok" /><span>{t.heading}</span></>} /> : null}
        <div className={view === 'paid' ? 'wrap wrap--read st st--after' : 'wrap wrap--read st'}>
          {view === 'paid' ? null : <StateHeading className="st__h" tone={view === 'pending' ? 'warn' : view === 'failed' ? 'bad' : 'none'}>{t.heading}</StateHeading>}
          <Text as="p" className="st__text" text={t.text} />
        </div>
      </div>

      <div className="wrap wrap--read st-rest">
        {order ? <Details order={order} w={w} /> : null}
        <Actions className="st__actions">
          {view === 'paid' ? <ButtonLink to="/">{w.actions.home}</ButtonLink> : null}
          {resume ? <a className="btn btn--primary" href={resume} data-primary="">{w.actions.resume}</a> : null}
          {view === 'pending' ? <Button variant={resume ? 'secondary' : 'primary'} onClick={check}>{w.actions.check}</Button> : null}
          {view === 'failed' || view === 'expired' ? <ButtonLink to="/order">{w.actions.again}</ButtonLink> : null}
          {view === 'paid' ? null : support}
        </Actions>
        <Contact w={w} number={order?.ref ?? ref} />
      </div>
    </div>
  );
}
