// /order and /ms/order: the order form, on the developer's payment service (origin/main 531d404 and 1ee3fc6;
// server/README.md). Owner: PAY (R3; the owner's items 5 and 7, 1 January 2027). Our layout and parts ("The counter",
// checkout.css), his service, calls and rules (his src/pages/Checkout.jsx):
//
// - Ordering is open when src/site.config.js sets `pay` and `adapter.price` (src/commerce/ordering.js). Otherwise the
//   page says so, with no form.
// - After hydration the form asks GET {site.pay}/banks: { banks: [{ id, name, type: 'bank' | 'wallet' }] }. Until it
//   answers, the bank list is disabled and so is Pay (without JavaScript nothing can be sent); if it fails, a line
//   with Try again.
// - Every check is his src/lib/order.js (copied byte for byte): each field is checked on its own by parseOrder, so the
//   error summary lists every wrong field at once, in the form's order; the order sent is parsed once more before it
//   goes. The price, the delivery fee of the chosen state and the total are his priceOf(), shown in ringgit; the
//   service works the amount out again by itself, and that is what is charged.
// - Pay sends POST {site.pay}/orders with his fields (name, email, phone, address1, address2, postcode, city, state,
//   qty, bank, lang) as JSON. { ref, payUrl }: the page goes to the payment page and the button stays busy. 400
//   { error: 'invalid_order', field }: that field's error, kept until the field changes, and focus on the error
//   summary (a refused bank: the list is read again and the choice cleared). 429: too many attempts. Anything else, or no answer: the
//   payment page did not open. None of these has taken money, and the words say so.
// - The details are kept for this tab only (src/commerce/session.js), so a buyer back from the payment page finds them.
// - On phones the pay bar shows the total and Pay while the form's own button is out of view.
// - The launch offer (the owner, 1 January 2027, Order page item 1) sits under the heading, before the form, as one
//   panel with the order counter (src/commerce/LaunchOffer.jsx, OrderCounter.jsx: shown only with a real count from
//   the payment service); the summary repeats it as one row beside the total.
import '../styles/pages/checkout.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, ButtonLink, Actions } from '../components/Button.jsx';
import { Field, ErrorSummary } from '../components/Form.jsx';
import { Qty } from '../components/Controls.jsx';
import { PayBar } from '../components/Bars.jsx';
import { Picture } from '../components/Picture.jsx';
import { Readout } from '../components/Readout.jsx';
import { Rows, Row, Dot } from '../components/Rows.jsx';
import { Text, fill } from '../components/Text.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { site } from '../site.config.js';
import { device } from '../data/media.js';
import { LIMITS, STATES, parseOrder, priceOf, ringgit } from '../lib/order.js';
import { orderingOpen, priceSen } from '../commerce/ordering.js';
import { LaunchOffer } from '../commerce/LaunchOffer.jsx';
import { OrderCounter } from '../commerce/OrderCounter.jsx';
import { readForm, saveForm } from '../commerce/session.js';

// The fields in the form's order, as the payment service names them.
const FIELDS = ['name', 'email', 'phone', 'address1', 'address2', 'postcode', 'city', 'state', 'bank'];
// An order every check passes: each field is checked on its own by putting it into this one (his parseOrder stops
// at the first wrong field).
const VALID = {
  name: 'A', email: 'a@b.co', phone: '0123456789', address1: 'A', address2: '', postcode: '50000', city: 'A',
  state: 'Selangor', qty: 1, bank: 'a', lang: 'en',
};
// session.js keeps the address lines under its own names.
const SAVED = { address1: 'line1', address2: 'line2' };

/** The fields his checks refuse, in the form's order. */
function wrongFields(order) {
  return [...FIELDS.slice(0, 8), 'qty', 'bank'].filter((f) => {
    const one = parseOrder({ ...VALID, [f]: order[f] });
    return !one.ok && one.field === f;
  });
}
/** RM89.00 or RM96.30, from sen (the developer's ringgit()). */
/** RM89 or RM96.30, from sen. */
const money = (sen) => (Number.isInteger(sen) ? `RM${ringgit(sen)}` : '');

/** A page to send the buyer to: the payment service's payUrl, http or https only. */
const pageUrl = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null);

function Closed({ w }) {
  return (
    <div className="co co__closed">
      <div className="wrap wrap--read">
        <h1>{w.closed.heading}</h1>
        <p className="t-lead head__lead">{w.closed.text}</p>
        <Actions>
          <ButtonLink to="/adapter">{w.closed.back}</ButtonLink>
        </Actions>
      </div>
    </div>
  );
}

/** The payment service's answer above the form: a heading, a sentence, and focus so it is read first. */
function ServerAlert({ alert }) {
  const ref = useRef(null);
  useEffect(() => {
    if (alert) ref.current?.focus();
  }, [alert]);
  if (!alert) return null;
  return (
    <div className="errsum co__errsum co__alert" role="alert" tabIndex={-1} ref={ref}>
      <p className="errsum__h"><Dot />{alert.heading}</p>
      <p className="co__alert-text">{alert.text}</p>
    </div>
  );
}

function OrderForm({ w, b }) {
  const { lang } = usePage();
  const hydrated = useHydrated();
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((f) => [f, ''])));
  const [qty, setQty] = useState(1);
  // undefined while the list is being read, null when it could not be (his Checkout.jsx).
  const [banks, setBanks] = useState(undefined);
  const [shown, setShown] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const [alert, setAlert] = useState(null);
  const [sending, setSending] = useState(false);
  const payRef = useRef(null);
  const form = useRef(null);
  // Fields whose value the payment service refused: that error stays until the buyer changes the field (his
  // Checkout.jsx keeps it until set()), even though the browser check finds nothing wrong with the value.
  const refused = useRef({});

  // The details this tab kept, once hydrated (the server render and the first client render are empty, so they match).
  useEffect(() => {
    if (!hydrated) return;
    const saved = readForm();
    setValues((v) => {
      const next = { ...v };
      for (const f of FIELDS) {
        const kept = saved[SAVED[f] ?? f];
        if (f !== 'bank' && typeof kept === 'string' && !next[f]) next[f] = kept;
      }
      return next;
    });
    if (Number.isInteger(saved.qty)) setQty(Math.min(Math.max(saved.qty, 1), LIMITS.qty));
  }, [hydrated]);

  const loadBanks = useCallback(async () => {
    setBanks(undefined);
    try {
      const res = await fetch(`${site.pay}/banks`);
      const data = await res.json().catch(() => null); // read to its end in every case, so the request is finished
      setBanks(res.ok && Array.isArray(data?.banks) && data.banks.length ? data.banks : null);
    } catch {
      setBanks(null);
    }
  }, []);

  useEffect(() => {
    if (hydrated) loadBanks();
  }, [hydrated, loadBanks]);

  const price = priceOf({ qty, state: values.state }) ?? { unit: null, items: null, delivery: null, total: null };
  const region = STATES.find(([name]) => name === values.state)?.[1] ?? null;
  const errorOf = (f) => w.errors[f];

  function change(field, value) {
    delete refused.current[field];
    setValues((v) => ({ ...v, [field]: value }));
    if (field !== 'bank') saveForm({ [SAVED[field] ?? field]: value });
    // While typing, an error shown before goes once the field is right; a new one waits for blur or Pay.
    if (shown[field] && !wrongFields({ ...values, qty, [field]: value }).includes(field)) {
      setShown((s) => ({ ...s, [field]: null }));
    }
  }

  function blur(field) {
    if (refused.current[field]) return; // the service's answer stands until the value changes
    if (!submitted && !values[field]) return;
    const wrong = wrongFields({ ...values, qty }).includes(field);
    setShown((s) => ({ ...s, [field]: wrong ? errorOf(field) : null }));
  }

  function changeQty(n) {
    setQty(n);
    saveForm({ qty: n });
  }

  /**
   * One field the service refused: its error, and focus on the error summary, which links to the field (as on an
   * empty Pay). A refused bank has gone offline since the list was read: the list is read again and the choice cleared.
   */
  function fail(field) {
    setShown((s) => ({ ...s, [field]: errorOf(field) }));
    setFocusKey((k) => k + 1);
    if (field === 'bank') {
      setValues((v) => ({ ...v, bank: '' }));
      loadBanks();
    } else {
      refused.current[field] = true;
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (sending) return;
    setAlert(null);
    setSubmitted(true);
    const payload = { ...values, qty, lang };
    const wrong = wrongFields(payload);
    if (wrong.length) {
      setShown(Object.fromEntries(wrong.map((f) => [f, errorOf(f)])));
      setFocusKey((k) => k + 1);
      return;
    }
    const parsed = parseOrder(payload);
    if (!parsed.ok) {
      fail(parsed.field);
      return;
    }
    setShown({});
    setSending(true);
    try {
      const res = await fetch(`${site.pay}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      const next = res.ok ? pageUrl(data?.payUrl) : null;
      if (next) {
        // Off to the bank. The button stays busy until the page changes.
        window.location.assign(next);
        return;
      }
      if (data?.error === 'invalid_order' && errorOf(data.field)) fail(data.field);
      else setAlert(res.status === 429 ? w.server.busy : w.server.send);
    } catch {
      setAlert(w.server.send);
    }
    setSending(false);
  }

  const summaryErrors = submitted
    ? [...FIELDS.slice(0, 8), 'qty', 'bank'].filter((f) => shown[f]).map((f) => ({ id: f === 'qty' ? 'or-qty-label' : `or-${f}`, text: shown[f] }))
    : [];
  const groups = [['bank', w.payment.banks], ['wallet', w.payment.wallets]]
    .map(([type, name]) => [name, (banks ?? []).filter((x) => x.type === type)])
    .filter(([, list]) => list.length);
  const stateOptions = useMemo(() => [{ value: '', label: w.address.choose, disabled: true }, ...STATES.map(([name]) => ({ value: name, label: name }))], [w]);
  const payLabel = price.total === null ? w.submitPlain : fill(w.submit, { total: money(price.total) });
  const field = (name, rest) => ({
    id: `or-${name}`,
    name,
    value: values[name],
    onChange: (e) => change(name, e.target.value),
    onBlur: () => blur(name),
    error: shown[name] ?? undefined,
    ...rest,
  });

  return (
    <div className="co" data-store="open">
      <div className="wrap wrap--read">
        <h1>{w.title}</h1>
        <p className="t-lead head__lead co__lead">{w.lead}</p>
        <LaunchOffer variant="panel" className="mist co__offer"><OrderCounter w={w.counter} /></LaunchOffer>
        <ServerAlert alert={alert} />
        <ErrorSummary className="co__errsum" heading={w.errors.heading} errors={summaryErrors} focusKey={focusKey} />

        <form className="co__form" id="or-form" method="post" noValidate onSubmit={submit} ref={form}>
          <section className="co__product" aria-labelledby="or-pname">
            <Picture image={device.thumb} alt="" sizes="88px" imgClassName="co__thumb" />
            <div>
              <h2 className="co__pname" id="or-pname">{w.product}</h2>
              <p className="co__price">{money(price.unit)}</p>
            </div>
            <div className="co__qty">
              <span className="co__qty-label" id="or-qty-label" tabIndex={-1}>{w.qty.label}</span>
              <Qty value={qty} min={1} max={LIMITS.qty} onChange={changeQty} labelledBy="or-qty-label" fewer={w.qty.fewer} more={w.qty.more} />
              <span className="co__hint">{fill(w.qty.max, { max: LIMITS.qty })}</span>
            </div>
          </section>

          <fieldset className="co__block co__fields">
            <legend className="co__h">{w.details.heading}</legend>
            <Field {...field('name', { label: w.details.name, hint: w.details.nameHint, type: 'text', autoComplete: 'name', maxLength: LIMITS.name, 'aria-required': 'true' })} />
            <Field {...field('email', { label: w.details.email, hint: w.details.emailHint, type: 'email', inputMode: 'email', spellCheck: false, autoCapitalize: 'off', autoComplete: 'email', maxLength: LIMITS.email, 'aria-required': 'true' })} />
            <Field {...field('phone', { label: w.details.phone, hint: w.details.phoneHint, type: 'tel', inputMode: 'tel', autoComplete: 'tel', maxLength: 20, 'aria-required': 'true' })} />
          </fieldset>

          <fieldset className="co__block co__fields">
            <legend className="co__h">{w.address.heading}</legend>
            <Field {...field('address1', { label: w.address.address1, type: 'text', autoComplete: 'address-line1', maxLength: LIMITS.address, 'aria-required': 'true' })} />
            <Field {...field('address2', { label: w.address.address2, optional: true, type: 'text', autoComplete: 'address-line2', maxLength: LIMITS.address })} />
            <div className="co__pair">
              <Field {...field('postcode', { label: w.address.postcode, type: 'text', inputMode: 'numeric', autoComplete: 'postal-code', maxLength: 5, 'aria-required': 'true' })} />
              <Field {...field('city', { label: w.address.city, type: 'text', autoComplete: 'address-level2', maxLength: LIMITS.city, 'aria-required': 'true' })} />
            </div>
            <Field {...field('state', { label: w.address.state, autoComplete: 'address-level1', 'aria-required': 'true' })} as="select" options={stateOptions} />
          </fieldset>

          <fieldset className="co__block co__fields">
            <legend className="co__h">{w.payment.heading}</legend>
            {banks === null ? (
              <div className="co__banks" role="alert">
                <p className="co__alert-text">{w.payment.failed}</p>
                <Actions>
                  <Button variant="secondary" onClick={loadBanks}>{w.payment.retry}</Button>
                </Actions>
              </div>
            ) : (
              <Field {...field('bank', { label: w.payment.bank, disabled: !banks, 'aria-required': 'true' })} as="select">
                <option value="" disabled>{banks ? w.payment.choose : w.payment.loading}</option>
                {groups.map(([name, list]) => (
                  <optgroup key={name} label={name}>
                    {list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </optgroup>
                ))}
              </Field>
            )}
          </fieldset>

          {/* The form's end: the summary and Pay. From 1024 px the right column that stays in view (checkout.css). */}
          <div className="co__side">
            <section className="co__block" aria-labelledby="or-sum-h" aria-live="polite">
              <h2 className="co__h" id="or-sum-h">{w.summary.heading}</h2>
              <Rows>
                <Row title={fill(w.summary.line, { qty })} end={money(price.items)} />
                <Row title={region ? w.summary.deliveryTo[region] : w.summary.delivery} end={price.delivery === null ? w.summary.later : money(price.delivery)} />
                {b.offer?.title ? <Row title={b.offer.row} end={b.offer.included} dot="ok" /> : null}
              </Rows>
              {price.total !== null ? <Readout className="co__total" label={w.summary.total} figure={money(price.total)} /> : null}
              <p className="co__payline">{b.pay}</p>
            </section>

            <Text as="p" className="co__agree" text={w.agree} />

            <div className="co__payrow" ref={payRef}>
              <Button type="submit" className="co__pay" busy={sending} busyLabel={w.sending} disabled={!banks}>{payLabel}</Button>
            </div>
            <p className="co__under">{w.under}</p>
          </div>
        </form>
      </div>

      <PayBar label={price.total === null ? fill(w.summary.line, { qty }) : w.summary.total} figure={money(price.total ?? price.items)} watch={payRef}>
        <button className="btn btn--primary" type="submit" form="or-form" disabled={!banks || undefined} aria-busy={sending ? 'true' : undefined}>
          {sending ? w.sending : payLabel}
        </button>
      </PayBar>
    </div>
  );
}

export default function Order() {
  const w = useWords('order');
  const b = useWords('buy');
  if (!orderingOpen() || priceSen() === null) return <Closed w={w} />;
  return <OrderForm w={w} b={b} />;
}
