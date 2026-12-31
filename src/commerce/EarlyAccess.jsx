// The early access code form for the BYKI Community (ruling C30). Owner: the commerce UI builder.
// Used by the full buy module on /adapter#order and by /checkout while GET /api/store answers early_access.
//
//   <EarlyAccessForm store={body} onAccepted={(code) => ...} as="h3" />
//   refused: the order was refused because the kept code no longer works; the form opens with the wrong-code line
//   and the code field takes focus, so the line is read with it.
//   community={false}: no "Join the BYKI Community" link (the purchase section on /community itself).
//
// - A plain text field, not a password field, with autocomplete off (C30). The code goes only into the body of
//   POST /api/early-access and, once accepted, into sessionStorage for this tab (session.js), from where checkout
//   sends it as accessCode. Never into a URL, localStorage, a cookie, a log line or analytics.
// - 200: the code is kept and onAccepted runs, so the quantity and the buy button replace the form.
//   403 (wrong code), 429 (too many wrong tries; a 429 with Retry-After: 1 is asked again first, up to three
//   times), anything else or no answer: one sentence under the field.
//   409 (the window has ended or not started): the store is asked again past the CDN's cache (store.js fresh), and
//   the module follows its answer. If that answer still says early_access, or none comes, the "could not check"
//   sentence shows, never nothing.
// - Every failed press is read out, the same words again included: the sentence is an alert, renewed on each
//   try (Field live).
// - data-buy marks "Use code" as the Buy control of this state: the purchase section moves focus here if the locked
//   control it replaced had focus (BuyLive.jsx).
// - The event early_access_unlock carries the page's language only (C30; request commerce-ui-001 adds it to the
//   allow-list; analytics is off at launch).
import { useEffect, useId, useState } from 'react';
import { Button, ButtonLink, Actions } from '../components/Button.jsx';
import { Field } from '../components/Form.jsx';
import { Text } from '../components/Text.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { track } from '../lib/track.js';
import { when } from './format.js';
import { saveAccess } from './session.js';
import { refresh } from './store.js';

export function EarlyAccessForm({ store, onAccepted, as: H = 'h3', className, refused = false, community = true }) {
  const w = useWords('checkout').early; // loaded with /checkout, and with the buy module's live chunk elsewhere
  const { lang } = usePage();
  const id = useId();
  const [code, setCode] = useState('');
  const [error, setError] = useState(refused ? w.wrong : null);
  const [tries, setTries] = useState(0); // failed presses: each one renews the error line, so it is read again
  const [busy, setBusy] = useState(false);
  const opens = when(store?.opensAt ?? null, lang);
  const field = `${id}-code`;

  // Mounted because checkout refused the kept code: the field takes focus and its wrong-code line is read with it.
  // The whole field (label, box, line) is brought into view, not only the box, so the label is not under the header.
  useEffect(() => {
    const el = refused ? document.getElementById(field) : null;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.closest('.field')?.scrollIntoView({ block: 'nearest' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fail = (words) => {
    setError(words);
    setTries((n) => n + 1);
  };

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const value = code.trim();
    if (!value) {
      fail(w.empty);
      return;
    }
    setBusy(true);
    setError(null);
    let next = w.offline;
    try {
      const ask = () => fetch('/api/early-access', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ code: value }),
        credentials: 'same-origin',
        cache: 'no-store',
      });
      let r = await ask();
      // 429 with Retry-After: 1 means other tries from the same address were in flight (carrier NAT at 7 am),
      // not too many wrong codes: ask again, up to three times, before saying anything (contracts §13.3).
      for (let again = 0; r.status === 429 && again < 3 && Number(r.headers.get('retry-after')) === 1; again += 1) {
        await new Promise((done) => { setTimeout(done, 1000 + Math.random() * 1000); });
        r = await ask();
      }
      if (r.ok) {
        saveAccess(value);
        track('early_access_unlock', { language: lang });
        setCode('');
        setBusy(false);
        onAccepted?.(value);
        return;
      }
      if (r.status === 403 || r.status === 400) next = w.wrong;
      else if (r.status === 429) next = w.tooMany;
      else if (r.status === 409) {
        // The window changed, but the CDN may still hold the old answer for about 30 s (contracts §13.1): ask past it.
        // The page follows the new state; if it is still early access, the offline line shows.
        const now = await refresh(lang, { fresh: true });
        if (now && now.state !== 'early_access') next = null;
      }
    } catch {
      next = w.offline;
    }
    setBusy(false);
    if (next) fail(next);
  }

  return (
    <form className={['buy__main', 'early', className].filter(Boolean).join(' ')} onSubmit={submit} noValidate>
      <H className="t-sub early__h">{w.heading}</H>
      <Text as="p" className="buy__text" text={w.text} values={opens ?? undefined} />
      <Field
        id={field}
        className="early__field"
        label={w.field}
        type="text"
        name="early-access"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        maxLength={64}
        value={code}
        onChange={(e) => { setCode(e.target.value); if (error) setError(null); }}
        error={error}
        live={tries}
      />
      <Actions>
        <Button type="submit" busy={busy} busyLabel={w.busy} yieldTo data-buy="">{w.button}</Button>
        {community ? <ButtonLink to="/community" variant="secondary">{w.secondary}</ButtonLink> : null}
      </Actions>
    </form>
  );
}
