// The order form. The buyer fills in where the adapter goes and picks a bank or e-wallet;
// the payment service (site.pay) makes the bill and gives the Lean.x page to pay on.
// The total shown here is worked out again by the payment service, which is the one that counts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Label, TextLink } from '../components/kit.jsx';
import { orderingOpen } from '../components/Order.jsx';
import { PageHead } from '../components/page.jsx';
import { useLocale, usePage } from '../i18n.jsx';
import { LIMITS, STATES, parseOrder, priceOf, ringgit } from '../lib/order.js';
import { site } from '../site.config.js';

const empty = { name: '', email: '', phone: '', address1: '', address2: '', postcode: '', city: '', state: '', bank: '' };

export default function Checkout() {
  const { c, lang } = useLocale();
  const t = c.checkout;
  usePage(t.meta);
  const open = orderingOpen();

  const [values, setValues] = useState(empty);
  const [qty, setQty] = useState(1);
  // undefined while the list is being read, null when it could not be.
  const [banks, setBanks] = useState(undefined);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const form = useRef(null);

  const set = (name) => (e) => {
    setError('');
    setValues((v) => ({ ...v, [name]: e.target.value }));
  };

  const loadBanks = useCallback(async () => {
    setBanks(undefined);
    try {
      const res = await fetch(`${site.pay}/banks`);
      const data = res.ok ? await res.json() : null;
      setBanks(Array.isArray(data?.banks) && data.banks.length ? data.banks : null);
    } catch {
      setBanks(null);
    }
  }, []);

  useEffect(() => {
    if (open) loadBanks();
  }, [open, loadBanks]);

  if (!open) {
    return (
      <PageHead label={t.head.label} title={t.closed.h} lead={t.closed.text}>
        <div className="actions"><Button to="/adapter">{t.closed.back}</Button></div>
      </PageHead>
    );
  }

  const price = priceOf({ qty, state: values.state });
  const region = STATES.find(([name]) => name === values.state)?.[1];

  const fail = (field) => {
    setError(t.errors[field] ?? t.errors.send);
    form.current?.elements[field]?.focus();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const payload = { ...values, qty, lang };
    const parsed = parseOrder(payload);
    if (!parsed.ok) return fail(parsed.field);
    setError('');
    setSending(true);
    try {
      const res = await fetch(`${site.pay}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && typeof data?.payUrl === 'string') {
        // Off to the bank. The button stays busy until the page changes.
        window.location.assign(data.payUrl);
        return;
      }
      if (data?.error === 'invalid_order' && t.errors[data.field]) fail(data.field);
      else setError(res.status === 429 ? t.errors.busy : t.errors.send);
    } catch {
      setError(t.errors.send);
    }
    setSending(false);
  };

  const groups = [['bank', t.form.banks], ['wallet', t.form.wallets]]
    .map(([type, name]) => [name, (banks ?? []).filter((b) => b.type === type)])
    .filter(([, list]) => list.length);

  return (
    <>
      <PageHead label={t.head.label} title={t.head.h} lead={t.head.lead} />
      <section className="checkout">
        <div className="wrap">
          <form className="checkout__form" onSubmit={submit} noValidate ref={form}>
            <fieldset className="checkout__group">
              <legend className="label">{t.form.contact}</legend>
              <label className="field">
                <Label as="span">{t.form.name}</Label>
                <input name="name" value={values.name} maxLength={LIMITS.name} autoComplete="name" required onChange={set('name')} />
              </label>
              <label className="field">
                <Label as="span">{t.form.email}</Label>
                <input name="email" type="email" inputMode="email" value={values.email} maxLength={LIMITS.email}
                  placeholder={t.form.emailHint} autoComplete="email" required onChange={set('email')} />
              </label>
              <label className="field">
                <Label as="span">{t.form.phone}</Label>
                <input name="phone" type="tel" inputMode="tel" value={values.phone} maxLength={20}
                  placeholder={t.form.phoneHint} autoComplete="tel" required onChange={set('phone')} />
              </label>
            </fieldset>

            <fieldset className="checkout__group">
              <legend className="label">{t.form.address}</legend>
              <label className="field">
                <Label as="span">{t.form.address1}</Label>
                <input name="address1" value={values.address1} maxLength={LIMITS.address} autoComplete="address-line1" required onChange={set('address1')} />
              </label>
              <label className="field">
                <Label as="span">{t.form.address2}</Label>
                <input name="address2" value={values.address2} maxLength={LIMITS.address} autoComplete="address-line2" onChange={set('address2')} />
              </label>
              <div className="checkout__pair">
                <label className="field">
                  <Label as="span">{t.form.postcode}</Label>
                  <input name="postcode" inputMode="numeric" value={values.postcode} maxLength={5} autoComplete="postal-code" required onChange={set('postcode')} />
                </label>
                <label className="field">
                  <Label as="span">{t.form.city}</Label>
                  <input name="city" value={values.city} maxLength={LIMITS.city} autoComplete="address-level2" required onChange={set('city')} />
                </label>
              </div>
              <label className="field">
                <Label as="span">{t.form.state}</Label>
                <select name="state" value={values.state} autoComplete="address-level1" required onChange={set('state')}>
                  <option value="" disabled>{t.form.stateChoose}</option>
                  {STATES.map(([name]) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
            </fieldset>

            <fieldset className="checkout__group">
              <legend className="label">{t.form.pay}</legend>
              <label className="field">
                <Label as="span">{t.form.qty}</Label>
                <select name="qty" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                  {Array.from({ length: LIMITS.qty }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
                </select>
              </label>
              {banks === null ? (
                <div className="checkout__banks" role="alert">
                  <p className="form-error">{t.form.banksFailed}</p>
                  <Button kind="glass" small onClick={loadBanks}>{t.form.retry}</Button>
                </div>
              ) : (
                <label className="field">
                  <Label as="span">{t.form.bank}</Label>
                  <select name="bank" value={values.bank} required disabled={!banks} onChange={set('bank')}>
                    <option value="" disabled>{banks ? t.form.bankChoose : t.form.banksLoading}</option>
                    {groups.map(([name, list]) => (
                      <optgroup key={name} label={name}>
                        {list.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </label>
              )}
            </fieldset>

            <div className="checkout__sum" aria-live="polite">
              <Label>{t.summary.h}</Label>
              <dl>
                <div>
                  <dt>{t.summary.item(qty)}</dt>
                  <dd className="num">RM{ringgit(price.items)}</dd>
                </div>
                <div>
                  <dt>{region ? t.summary.deliveryTo[region] : t.summary.delivery}</dt>
                  <dd className="num">{price.delivery === null ? t.summary.choose : `RM${ringgit(price.delivery)}`}</dd>
                </div>
                <div className="checkout__total">
                  <dt>{t.summary.total}</dt>
                  <dd className="num">{price.total === null ? `RM${ringgit(price.items)} +` : `RM${ringgit(price.total)}`}</dd>
                </div>
              </dl>
            </div>

            {error && <p className="form-error" role="alert">{error}</p>}

            <div className="actions">
              <Button type="submit" disabled={sending || !banks}>
                {sending ? t.form.sending : price.total === null ? t.form.submitPlain : t.form.submit(ringgit(price.total))}
              </Button>
            </div>
            <p className="small">{t.form.note}</p>
            <TextLink to="/privacy#ordering">{t.form.privacy}</TextLink>
          </form>
        </div>
      </section>
    </>
  );
}
