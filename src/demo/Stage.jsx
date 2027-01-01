// The stage around the demo phone (04 §3, §7): the step panel, the step list, the bar below 960 px and the
// closing band at step 6. Owner: the demo builder. Ported from the key screen (direction/final/flows.js:
// panelHTML, railHTML, renderBar, closingHTML). Stage controls carry data-key, which the controller uses to
// keep focus where the visitor is.
import { useEffect, useState } from 'react';
import { Link, useLocation } from '../router/index.jsx';
import { Text, fill } from '../components/Text.jsx';
import { Picture } from '../components/Picture.jsx';
import { Band } from '../components/Band.jsx';
import { Actions, Button, ButtonLink } from '../components/Button.jsx';
import { commerceHint } from '../lib/env.js';
import { usePage } from '../lib/page.js';
import { device } from '../data/media.js';
import { variant, busy, codeOf, closingAction } from './model.js';

function Choice({ name, options, value, disabled, onChange }) {
  return (
    <div className="seg">
      {options.map(([v, label], i) => (
        <span className="seg__item" key={v}>
          <input
            className="seg__input" type="radio" name={name} id={`${name}-${v}`} value={v} data-key={`${name}-${v}`}
            checked={value === v} disabled={disabled} onChange={() => onChange(v)}
          />
          <label className="seg__opt" htmlFor={`${name}-${v}`} data-label={label}>{label}</label>
          {i < options.length - 1 ? <span className="seg__sep" aria-hidden="true">·</span> : null}
        </span>
      ))}
    </div>
  );
}

/** The sample car's state, from step 2 (04 §5.5). Disabled while a check runs. */
function CarControl({ ctl, withNote }) {
  const { D, S } = ctl;
  if (S.step < 2) return null;
  const cc = D.page.carControl;
  const b = busy(S);
  return (
    <fieldset className="demo-ctl" aria-describedby={b ? 'demo-car-busy' : undefined}>
      <legend>{cc.legend}</legend>
      <Choice name="demo-car" options={cc.options} value={S.car} disabled={b} onChange={(v) => ctl.setCar(v)} />
      {b ? <p className="demo-step__note" id="demo-car-busy">{cc.busy}</p> : withNote ? <p className="demo-step__note">{cc.note}</p> : null}
    </fieldset>
  );
}

/** Step 4: the same check with the engine running or off (04 §7). */
function CompareControl({ ctl }) {
  const { D, S } = ctl;
  const cp = D.page.compare;
  return (
    <fieldset className="demo-ctl">
      <legend>{cp.legend}</legend>
      <Choice name="demo-view" options={cp.options} value={S.view} onChange={(v) => ctl.setView(v)} />
      {S.view === 'off' ? <p className="demo-step__note">{cp.noteOff}</p> : null}
    </fieldset>
  );
}

function ScopeRows({ rows, className }) {
  return (
    <dl className={className}>
      {rows.filter((r) => r[1]).map((r) => (
        <div className="spec__row" key={r[0]}><dt className="spec__k">{r[0]}</dt><dd className="spec__v"><Text text={r[1]} /></dd></div>
      ))}
    </dl>
  );
}

/** "Leave the demo": back to the previous page when it is on this site, else home (04 §5.7). */
function Leave({ ctl, children }) {
  const loc = useLocation();
  return (
    <Link
      className="link link--standalone" to="/" data-key="nav-leave"
      onClick={(e) => {
        ctl.exit('leave');
        const ref = document.referrer;
        const fromSite = loc.action === 'push' || (ref && ref.startsWith(`${window.location.origin}/`));
        if (fromSite && window.history.length > 1) {
          e.preventDefault();
          window.history.back();
        }
      }}
    >
      {children}
    </Link>
  );
}

function StepBody({ ctl, lang }) {
  const { D, S, vars } = ctl;
  const P = D.page;
  const n = S.step;
  const st = P.steps[n - 1];
  const paras = (list, key) => (list ?? []).map((t) => <p className="demo-step__p" key={`${key}${t}`}>{fill(t, vars)}</p>);
  const notes = (list) => (list ?? []).map((t) => <p className="demo-step__note" key={`n${t}`}>{t}</p>);

  if (n === 1) {
    const tries = [['notFound', 'notFound'], ['btOff', 'bluetoothOff'], ['permission', 'permission']];
    return (
      <>
        <ol className="demo-ol" role="list">
          {st.items.map((t, i) => <li key={t}><span className="demo-ol__n" aria-hidden="true">{i + 1}</span><span>{fill(t, vars)}</span></li>)}
        </ol>
        {notes(st.notes)}
        {D.options.devicePicture && device.image ? (
          <Picture image={device.image} alt={device.alt?.[lang] ?? ''} sizes="(min-width: 30rem) 28rem, calc(100vw - 2.5rem)" className="demo-fig" />
        ) : null}
        <h3 className="demo-step__sub">{P.whatIf.title}</h3>
        <ul className="demo-try" role="list">
          {tries.map(([w, k]) => (
            <li key={w}><button className="actrow__btn" type="button" data-key={`whatif-${w}`} onClick={() => ctl.whatIf(w)}>{P.whatIf[k]}</button></li>
          ))}
        </ul>
        {S.systemNote ? <p className="notice"><span className="dot dot--warn" aria-hidden="true" /><span>{P.whatIf.systemNote}</span></p> : null}
      </>
    );
  }
  if (n === 2) {
    return (
      <>
        <ScopeRows className="spec" rows={P.detect.rows.map((r) => [r[0], fill(r[1], vars)])} />
        <p className="demo-step__note">{D.car.named ? D.car.captionNamed : D.car.caption}</p>
        {paras(st.items, 'i')}
        <CarControl ctl={ctl} />
      </>
    );
  }
  if (n === 3) {
    return (
      <>
        {paras(st.items, 'i')}
        {notes(st.notes)}
        <CarControl ctl={ctl} withNote />
        {busy(S) ? (
          <div className="actions demo-btns">
            <button className="btn btn--secondary btn--sm" type="button" data-key="pause" onClick={() => ctl.togglePause()}>
              {S.paused === 'visitor' ? P.nav.resume : P.nav.pause}
            </button>
            {S.screen === 'check.watch'
              ? <button className="btn btn--secondary btn--sm" type="button" data-key="skip" onClick={() => ctl.skip()}>{P.nav.skip}</button>
              : null}
          </div>
        ) : null}
      </>
    );
  }
  if (n === 4) {
    const v = variant(S);
    return (
      <>
        {S.result !== 'stopped' ? <CompareControl ctl={ctl} /> : null}
        <h3 className="demo-step__sub">{P.results.inWordsTitle}</h3>
        <p className="demo-step__p">{v === 'full' ? P.results.inWords : v === 'engineOff' ? P.results.inWordsEngineOff : P.results.inWordsStopped}</p>
        {paras(st.items, 'i')}
        <CarControl ctl={ctl} />
      </>
    );
  }
  if (n === 5) {
    const c = codeOf(D, S.sheet === 'code' && S.sheetCode ? S.sheetCode : 'P0171');
    return (
      <>
        <h3 className="demo-step__sub">{fill(P.understand.decoderTitle, { code: c.code })}</h3>
        <ol className="decoder" role="list">
          {c.decoder.map((d, i) => (
            <li className="decoder__row" key={P.understand.decoderParts[i]}>
              <span className="decoder__fig">{d[0]}</span>
              <span>
                <span className="decoder__label">{P.understand.decoderParts[i]}</span>
                <span className="decoder__name">{d[1]}</span>
                {d[2] ? <span className="decoder__desc">{d[2]}</span> : null}
              </span>
            </li>
          ))}
        </ol>
        {paras(st.items, 'i')}
        <p><Link className="link link--standalone" to="/obd2#codes" data-key="decoder" onClick={() => ctl.exit('decoder')}>{P.understand.decoderLink}</Link></p>
        <CarControl ctl={ctl} />
      </>
    );
  }
  return (
    <>
      <ul className="demo-acts" role="list">
        {P.next.actions.filter((a) => a[0] !== 'ask' || D.options.askMechanic).map((a) => (
          <li className="actrow" key={a[0]}>
            <button className="actrow__btn" type="button" data-key={`act-${a[0]}`} onClick={() => ctl.stageAct(a[0])}>{a[1]}</button>
            <p className="actrow__d">{a[2]}</p>
            {a[0] === 'ask' ? <ul className="actrow__list" role="list">{P.next.askPoints.map((t) => <li key={t}>{t}</li>)}</ul> : null}
          </li>
        ))}
      </ul>
      <p className="demo-step__note">{P.next.alsoInApp}</p>
      <p className="demo-step__note">{P.next.noPrices}</p>
      <CarControl ctl={ctl} />
      <ScopeRows className="spec demo-scope" rows={P.scope} />
    </>
  );
}

/** The panel beside the phone (04 §7): heading, caption, the step's content, then Back and Next from 960 px. */
export function Panel({ ctl, lang }) {
  const { D, S } = ctl;
  const P = D.page;
  const N = P.nav;
  const n = S.step;
  const st = P.steps[n - 1];
  return (
    <div className="demo-step">
      <h2 className="t-head demo-step__h" id="demo-step-h" tabIndex={-1}>{st.heading}</h2>
      <p className="demo-step__cap">{st.caption}</p>
      <StepBody ctl={ctl} lang={lang} />
      <div className="demo__nav">
        <button className="btn btn--secondary" type="button" data-key="nav-back" aria-disabled={n === 1 ? 'true' : undefined} onClick={() => { if (n > 1) ctl.goStep(n - 1, 'back'); }}>{N.back}</button>
        {n < 6
          ? <button className="btn btn--secondary" type="button" data-key="nav-next" onClick={() => ctl.goStep(n + 1, 'next')}>{N.next}</button>
          : <><button className="btn btn--secondary" type="button" data-key="nav-restart" onClick={() => ctl.restart()}>{N.restart}</button><Leave ctl={ctl}>{N.leave}</Leave></>}
      </div>
    </div>
  );
}

/** The step list: six buttons, all clickable (04 §3.4). Current by weight, done with a green dot. */
export function Rail({ ctl }) {
  const { D, S, refs } = ctl;
  const N = D.page.nav;
  return (
    <nav className="demo-rail" aria-labelledby="demo-rail-h" ref={refs.rail}>
      <h2 className="t-sub demo-rail__h" id="demo-rail-h">{N.label}</h2>
      <ol className="demo-rail__list" role="list">
        {D.page.steps.map((st, i) => {
          const n = i + 1;
          const done = n < S.step;
          return (
            <li key={st.id}>
              <button
                className={done ? 'demo-rail__btn is-done' : 'demo-rail__btn'} type="button" data-key={`go-${n}`}
                aria-current={n === S.step ? 'step' : undefined} onClick={() => ctl.goStep(n, 'list')}
              >
                <span className="demo-rail__n">{n}</span>
                <span className="demo-rail__name">{st.name}</span>
                {done ? <><span className="dot dot--ok" aria-hidden="true" /><span className="u-sr">{`, ${N.done}`}</span></> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Below 960 px: the two-row sticky bar under the header, with the full label, the step, Back and Next (C10). */
export function Bar({ ctl }) {
  const { D, S, refs } = ctl;
  const N = D.page.nav;
  return (
    <div className="chapbar chapbar--sim demo__bar" ref={refs.bar}>
      <div className="chapbar__in">
        <p className="simlabel"><span className="dot dot--warn" aria-hidden="true" /><span>{D.label.stage}</span></p>
        <p className="chapbar__step">{ctl.stepText()}</p>
        <div className="chapbar__nav">
          <button className="btn btn--secondary btn--sm" type="button" data-key="bar-back" aria-disabled={S.step === 1 ? 'true' : undefined} onClick={() => { if (S.step > 1) ctl.goStep(S.step - 1, 'back'); }}>{N.back}</button>
          <button className="btn btn--secondary btn--sm" type="button" data-key="bar-next" onClick={() => (S.step < 6 ? ctl.goStep(S.step + 1, 'next') : ctl.restart())}>{S.step < 6 ? N.next : N.restart}</button>
        </div>
      </div>
    </div>
  );
}

/** The store's state from GET /api/store while the commerce hint is open; null on the server, before the answer and
 * while the hint is closed (then no request is made). */
function useStoreStateLive() {
  const { lang } = usePage();
  const [state, setState] = useState(null);
  useEffect(() => {
    let alive = true;
    let stop = null;
    import('../commerce/store.js') // its own chunk, after step 6 renders: nothing added to the page's first load
      .then((m) => {
        if (!alive) return;
        stop = m.watchStore(lang, (e) => setState(e.status === 'ready' ? e.body?.state ?? null : null));
      })
      .catch(() => {}); // the chunk did not load: stay on the pre-launch action
    return () => {
      alive = false;
      stop?.();
    };
  }, [lang]);
  return state;
}
const useStoreState = commerceHint === 'open' ? useStoreStateLive : () => null;

/**
 * Step 6: the closing, the page's one band (02 §9.18, §12.3), rising out of the stage (data-from, rule T3). No prices. Its primary is a buy-intent action (rulings
 * C29 and C30, checked at integration): "Join the BYKI Community" to /community until the store opens, "Order with
 * your code" to the code form on /adapter#order in early access, and "Buy BYKI OBD" to the order form (/order) once open.
 */
export function Closing({ ctl }) {
  const c = ctl.D.page.closing;
  const action = closingAction(useStoreState());
  return (
    <Band line={c.line} long className="demo__close" labelledBy="demo-close-h" data-from="stage">
      <h2 className="t-sub" id="demo-close-h">{c.heading}</h2>
      <p>{c.text}</p>
      <p className="demo__disclose">{c.disclosure}</p>
      <Actions stack>
        <ButtonLink to={action.to} onClick={() => ctl.exit('buy')}>{c[action.label]}</ButtonLink>
        <Button variant="secondary" data-key="close-restart" onClick={() => ctl.restart({ fromClosing: true })}>{c.secondary}</Button>
      </Actions>
      <p className="links">
        <Link className="link link--standalone" to="/guide" onClick={() => ctl.exit('guide')}>{c.guide}</Link>
        <Link className="link link--standalone" to="/obd2#codes" onClick={() => ctl.exit('decoder')}>{c.decoder}</Link>
      </p>
    </Band>
  );
}

/** Without script: the short version and the scope rows (04 §11). */
export function NoScript({ D }) {
  return (
    <noscript>
      <p className="demo__noscript">{D.page.noscript}</p>
      <ScopeRows className="spec demo-scope" rows={D.page.scope} />
    </noscript>
  );
}
