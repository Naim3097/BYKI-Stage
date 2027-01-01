// /iphone and /ms/iphone: BYKI for iPhone, the tester programme (the owner, 1 January 2027, item 11). "The
// invitation", as /community: one paper section with the head and what happens next on the left from 1024 px and the
// form on the right; one column below that, in the order head, form, what happens next. Then the Android line, so
// Android users go on to the app as usual.
//
// - The form: Full name, Email address, Phone number (the owner's three fields) and "Join as a tester". The checks
//   are src/lib/tester.js (the order form's rules), run here and again by api/ios-testers.js. Errors show as on the
//   order form: under a field once it loses focus with something in it, and on submit, when the error summary above
//   the form lists every wrong field, takes focus and links to each.
// - Sending: POST /api/ios-testers { name, email, phone, lang }. Only 200 { ok: true, status: 'added' | 'duplicate' }
//   counts, and the function answers that only once the owner's Google Sheet has the row, or already had that email
//   or phone (the owner: "users should never see a success message if the data was not saved"). A 400 with a field
//   shows that field's error; anything else (503 not_configured or busy, 502 save_failed, no network, an answer that
//   is not JSON) shows the send error with a WhatsApp link, and the details stay in the form for another try.
// - While sending, the button is busy and a second tap sends nothing; after a success the form gives way to the
//   confirmation, so the same details cannot be sent twice by accident. The sheet also refuses a second row for an
//   email or phone it already has ("duplicate"), which covers a second tab or a later visit.
// - The confirmation takes focus, so a screen reader reads it at once.
// - Before hydration and without JavaScript the button is off; a noscript line says why (as /beta-review).
import '../styles/pages/iphone.css';
import { useEffect, useRef, useState } from 'react';
import { Chapter } from '../components/Sections.jsx';
import { Button } from '../components/Button.jsx';
import { Field, ErrorSummary } from '../components/Form.jsx';
import { Dot } from '../components/Rows.jsx';
import { Steps } from '../components/Steps.jsx';
import { Text, fill } from '../components/Text.jsx';
import { ExternalLink } from '../components/Link.jsx';
import { NextBar } from '../components/Bars.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { whatsappLink } from '../site.config.js';
import { FIELDS, LIMITS, parseTester, wrongFields } from '../lib/tester.js';

const EMPTY = { name: '', email: '', phone: '' };

/** The send error: an alert that takes focus, with the WhatsApp way to reach BYKI. `n` counts the tries. */
function SendAlert({ n, w }) {
  const ref = useRef(null);
  useEffect(() => {
    if (n) ref.current?.focus();
  }, [n]);
  if (!n) return null;
  const wa = whatsappLink(w.whatsappText);
  return (
    <div className="errsum ios__alert" role="alert" tabIndex={-1} ref={ref} key={n}>
      <p className="errsum__h"><Dot />{w.send.heading}</p>
      <p>{w.send.text}</p>
      {wa ? <p className="ios__help">{w.help} <ExternalLink className="link" href={wa}>{w.whatsapp}</ExternalLink></p> : null}
    </div>
  );
}

export default function Iphone() {
  const { lang } = usePage();
  const w = useWords('iphone');
  const hydrated = useHydrated();

  const [values, setValues] = useState(EMPTY);
  const [shown, setShown] = useState({}); // the error shown under each field, or nothing
  const [submitted, setSubmitted] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [alert, setAlert] = useState(0);
  const [done, setDone] = useState(null); // { status: 'added' | 'duplicate', name, email }
  const heading = useRef(null);

  useEffect(() => {
    if (done) heading.current?.focus();
  }, [done]);

  const errorOf = (f) => w.errors[f];

  function change(field, value) {
    setValues((v) => ({ ...v, [field]: value }));
    // While typing, an error shown before goes once the field is right; a new one waits for blur or submit.
    if (shown[field] && !wrongFields({ ...values, [field]: value }).includes(field)) {
      setShown((s) => ({ ...s, [field]: null }));
    }
  }

  function blur(field) {
    if (!submitted && !values[field]) return;
    const wrong = wrongFields(values).includes(field);
    setShown((s) => ({ ...s, [field]: wrong ? errorOf(field) : null }));
  }

  async function submit(e) {
    e.preventDefault();
    if (sending) return;
    setAlert(0);
    setSubmitted(true);
    const parsed = parseTester({ ...values, lang });
    if (!parsed.ok) {
      setShown(Object.fromEntries(wrongFields(values).map((f) => [f, errorOf(f)])));
      setFocusKey((k) => k + 1);
      return;
    }
    setShown({});
    setSending(true);
    try {
      const res = await fetch('/api/ios-testers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.tester),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok === true && (data.status === 'added' || data.status === 'duplicate')) {
        setDone({ status: data.status, name: parsed.tester.name, email: parsed.tester.email });
        return;
      }
      if (res.status === 400 && FIELDS.includes(data?.field)) {
        setShown({ [data.field]: errorOf(data.field) });
        setFocusKey((k) => k + 1);
      } else {
        setAlert((n) => n + 1);
      }
    } catch {
      setAlert((n) => n + 1);
    } finally {
      setSending(false);
    }
  }

  const field = (name, rest) => ({
    id: `ios-${name}`,
    name,
    value: values[name],
    onChange: (e) => change(name, e.target.value),
    onBlur: () => blur(name),
    error: shown[name] ?? undefined,
    'aria-required': 'true',
    ...rest,
  });
  const summary = submitted ? FIELDS.filter((f) => shown[f]).map((f) => ({ id: `ios-${f}`, text: shown[f] })) : [];
  const d = done ? w.done[done.status] : null;

  return (
    <>
      <Chapter surface="paper" className="ios" end labelledBy="ios-h">
        <div className="grid ios__grid">
          <div className="ios__head">
            <h1 className="t-display" id="ios-h">{w.head.title}</h1>
            <p className="t-lead head__lead">{w.head.lead}</p>
          </div>

          <div className="mist ios__card" data-state={done ? done.status : 'form'}>
            {d ? (
              <div className="ios__done">
                <h2 className="t-sub ios__done-h" ref={heading} tabIndex={-1}><Dot tone="ok" />{d.title}</h2>
                <p className="ios__done-text">{fill(d.text, { name: done.name, email: done.email })}</p>
              </div>
            ) : (
              <>
                <h2 className="t-sub ios__form-h" id="ios-form-h">{w.form.title}</h2>
                <ErrorSummary className="ios__errsum" heading={w.errors.heading} errors={summary} focusKey={focusKey} />
                <form className="ios__form" method="post" noValidate onSubmit={submit} aria-labelledby="ios-form-h">
                  <Field {...field('name', { label: w.form.name, type: 'text', autoComplete: 'name', maxLength: LIMITS.name })} />
                  <Field {...field('email', { label: w.form.email, hint: w.form.emailHint, type: 'email', inputMode: 'email', spellCheck: false, autoCapitalize: 'off', autoComplete: 'email', maxLength: LIMITS.email })} />
                  <Field {...field('phone', { label: w.form.phone, hint: w.form.phoneHint, type: 'tel', inputMode: 'tel', autoComplete: 'tel', maxLength: LIMITS.phone })} />
                  <SendAlert n={alert} w={w.errors} />
                  <div className="ios__send">
                    <Button type="submit" busy={sending} busyLabel={w.form.sending} disabled={!hydrated}>{w.form.submit}</Button>
                    <noscript><p className="ios__note">{w.form.noscript}</p></noscript>
                  </div>
                  <Text as="p" className="ios__note" text={w.form.note} />
                </form>
              </>
            )}
          </div>

          <div className="ios__next">
            <h2 className="t-sub ios__next-h">{w.next.title}</h2>
            <Steps className="ios__steps" items={w.next.steps} />
          </div>
        </div>
      </Chapter>

      <Chapter surface="mist" className="ios-android" data-from="paper" end labelledBy="ios-android-h">
        <div className="ios-android__in">
          <h2 className="t-sub" id="ios-android-h">{w.android.title}</h2>
          <Text as="p" className="ios-android__text" text={w.android.text} />
        </div>
      </Chapter>

      <NextBar />
    </>
  );
}
