// The demo phone (04 §4, §6): its frame, the app screens and the sheets. Owner: the demo builder.
// Ported from the key screen (direction/final/flows.js: screenHTML, resultsHTML, sheetHTML). Every word comes
// from the demo words (src/content/<lang>/demo.js, generated from src/demo/sample-data.json).
// Phone controls carry data-key="act:<action>:<row or code>", which the controller uses to keep focus.
// Positions on the range scale and the progress fill are set with style.setProperty in layout effects (the
// CSP allows no style attributes, 07 §4.8).
import { Fragment, useEffect, useLayoutEffect, useRef } from 'react';
import { fill } from '../components/Text.jsx';
import lightArrow from '../assets/img/demo/light-arrow.js';
import { variant, sysOf, readingOf, codeOf, signed, shownSystems, summaryText } from './model.js';

const useIsoLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const srcset = (list) => list.map(([w, url]) => `${url} ${w}w`).join(', ');

// ---------------------------------------------------------------- Icons (04 §4.3)
const STEP_ICON = {
  done: <path d="M3.5 9.5l3.6 3.6L14.5 5" stroke="#0EA54A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />,
  checking: (
    <>
      <circle cx="9" cy="9" r="6.6" stroke="#C3CEDF" strokeWidth="2" />
      <path d="M9 2.4a6.6 6.6 0 0 1 6.6 6.6" stroke="#0EA54A" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  waiting: <circle cx="9" cy="9" r="6.6" stroke="#C3CEDF" strokeWidth="2" />,
  stopped: <path d="M5 5l8 8M13 5l-8 8" stroke="#F08A0B" strokeWidth="2.2" strokeLinecap="round" />,
};
const Svg = ({ children, width = '1.9', className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const BackIcon = () => <Svg><path d="M14.5 6l-6 6 6 6" /></Svg>;
const CopyIcon = () => (
  <Svg width="1.8">
    <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
    <path d="M15.5 8.5V7A2.5 2.5 0 0 0 13 4.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5" />
  </Svg>
);
const CloseIcon = () => <Svg width="2"><path d="M7 7l10 10M17 7L7 17" /></Svg>;
const RightIcon = () => <Svg width="2" className="app__chev"><path d="M9.5 6l6 6-6 6" /></Svg>;
const DownIcon = () => <Svg width="2" className="app__chev"><path d="M6 9.5l6 6 6-6" /></Svg>;

// ---------------------------------------------------------------- Parts
function Btn({ ctl, act, arg, className, children, ...rest }) {
  return (
    <button {...rest} className={className} type="button" data-key={`act:${act}:${arg ?? ''}`} onClick={(e) => ctl.act(act, e.currentTarget, arg)}>
      {children}
    </button>
  );
}

function Dock({ ctl, btns }) {
  return (
    <div className="app__dock">
      {btns.map(([act, label, kind]) => <Btn key={act} ctl={ctl} act={act} className={`app__btn app__btn--${kind}`}>{label}</Btn>)}
    </div>
  );
}

function Head({ ctl, back, title, tag, copy }) {
  const W = ctl.D.words;
  return (
    <div className="app__hdr">
      {back ? <Btn ctl={ctl} act="back" className="app__round" aria-label={W.back}><BackIcon /></Btn> : null}
      {title ? <h3 className="app__title" tabIndex={-1} data-title="">{title}</h3> : <span className="app__title" />}
      {tag ? <span className="app__tag">{ctl.D.label.phone}</span> : null}
      {copy ? <Btn ctl={ctl} act="summary" className="app__round" aria-label={W.copySummary}><CopyIcon /></Btn> : null}
    </div>
  );
}

const Body = ({ children }) => <div className="app__body">{children}</div>;

function Stmt({ lines, vars, title }) {
  const Tag = title ? 'h3' : 'p';
  return (
    <Tag className="app__stmt" tabIndex={title ? -1 : undefined} data-title={title ? '' : undefined}>
      <span className="app__stmt-a">{fill(lines[0], vars)}</span> <span className="app__stmt-b">{fill(lines[1], vars)}</span>
    </Tag>
  );
}

function StepIcon({ kind, W }) {
  const label = { done: W.stepDone, checking: W.stepChecking, waiting: W.stepWaiting, stopped: W.stepStopped }[kind];
  return <svg className="app__ico" viewBox="0 0 18 18" fill="none" role="img" aria-label={label}>{STEP_ICON[kind]}</svg>;
}

function Item({ W, kind, label, value, note }) {
  return (
    <li className="app__item">
      {kind === 'hollow'
        ? <span className="app__icoslot"><span className="app__dot app__dot--hollow" aria-hidden="true" /></span>
        : <StepIcon kind={kind} W={W} />}
      <span className="app__item-label">{label}</span>
      {value ? <span className={note ? 'app__val app__val--note' : 'app__val'}>{value}</span> : null}
    </li>
  );
}

const Note = ({ text, gap }) => (text ? <p className={gap ? 'app__note app__note--gap' : 'app__note'}>{text}</p> : null);
const Unit = ({ children }) => <span className="app__unit">{`\u00A0${children}`}</span>;

function Reading({ D, id }) {
  const r = readingOf(D, id);
  return <>{signed(r.value, id === 'fuelTrim')}<Unit>{D.units[r.unit]}</Unit></>;
}

function Progress({ ctl, label, valueText }) {
  const ref = useRef(null);
  const to = ctl.S.progress / 8;
  useIsoLayout(() => {
    const el = ref.current;
    if (!el) return;
    if (ctl.lastFill !== to) {
      el.style.setProperty('transform', `scaleX(${ctl.lastFill})`);
      el.getBoundingClientRect(); // start the transition from the last value
    }
    el.style.setProperty('transform', `scaleX(${to})`);
    ctl.lastFill = to;
  }, [to, ctl]);
  return (
    <div className="app__prog" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(to * 100)} aria-valuetext={valueText}>
      <span className="app__prog-fill" ref={ref} />
    </div>
  );
}

function Scale({ D, sy }) {
  const band = useRef(null);
  const mark = useRef(null);
  const rg = D.ranges[sy.range];
  const r = readingOf(D, sy.reading);
  const span = rg.scaleMax - rg.scaleMin;
  const pos = (x) => Math.max(0, Math.min(100, ((x - rg.scaleMin) / span) * 100));
  const left = pos(rg.normalMin);
  const width = pos(rg.normalMax) - left;
  const at = pos(r.value);
  useIsoLayout(() => {
    band.current?.style.setProperty('left', `${left.toFixed(2)}%`);
    band.current?.style.setProperty('width', `${width.toFixed(2)}%`);
    mark.current?.style.setProperty('left', `${at.toFixed(2)}%`);
  }, [left, width, at]);
  const end = (x) => `${signed(x, sy.range === 'fuelTrim')}\u00A0${D.units[r.unit]}`;
  return (
    <div className="app__scale" role="img" aria-label={sy.scaleLabel}>
      <div className="app__track"><span className="app__band" ref={band} /><span className="app__mark" ref={mark} /></div>
      <div className="app__ends" aria-hidden="true"><span>{end(rg.scaleMin)}</span><span>{end(rg.scaleMax)}</span></div>
    </div>
  );
}

// ---------------------------------------------------------------- Results (04 §6.10)
function ResultRow({ ctl, sy, v }) {
  const { D, S } = ctl;
  const W = D.words;
  const id = `app-row-${sy.id}`;
  if (sy.id === 'engine') {
    const open = Boolean(S.openRows.engine);
    return (
      <li>
        <Btn ctl={ctl} act="row" arg="engine" className="app__rbtn" aria-expanded={open} aria-controls={id}>
          <span className="app__dot app__dot--red" aria-hidden="true" />
          <span className="app__rlabel">{sy.name}</span>
          <span className="app__val">{sy.valueText}</span>
          <DownIcon />
        </Btn>
        <div className="app__open app__open--codes" id={id} hidden={!open}>
          <ul>
            {D.codes.map((c) => (
              <li key={c.code}>
                <Btn ctl={ctl} act="code" arg={c.code} className="app__codebtn">
                  <span className={`app__dot app__dot--${c.dot === 'red' ? 'red' : 'hollow'}`} aria-hidden="true" />
                  <span className="app__code-id">{c.code}</span>
                  <span className="app__code-t">
                    {c.rowTitle}
                    {c.rowTitle.toLowerCase().includes(c.statusWord.toLowerCase()) ? null : <span className="u-sr">{`, ${c.statusWord}`}</span>}
                  </span>
                  <RightIcon />
                </Btn>
              </li>
            ))}
          </ul>
        </div>
      </li>
    );
  }
  if (v !== 'full' && sy.needsEngine) {
    return (
      <li>
        <div className="app__rstatic">
          <span className="app__dot app__dot--hollow" aria-hidden="true" />
          <span className="app__rlabel">{sy.name}</span>
          <span className="app__rnote">{v === 'engineOff' ? W.needsEngine : W.notRead}</span>
        </div>
      </li>
    );
  }
  const open = Boolean(S.openRows[sy.id]);
  return (
    <li>
      <Btn ctl={ctl} act="row" arg={sy.id} className="app__rbtn" aria-expanded={open} aria-controls={id}>
        <span className="app__dot app__dot--green" aria-hidden="true" />
        <span className="app__rlabel">{sy.name}<span className="u-sr">{`, ${sy.stateWord}`}</span></span>
        <span className="app__val"><Reading D={D} id={sy.reading} /></span>
        <DownIcon />
      </Btn>
      <div className="app__open" id={id} hidden={!open}>
        <p className="app__state app__state--green">{sy.stateWord}</p>
        <Scale D={D} sy={sy} />
        <dl className="app__grid">
          <dt>{W.saw}</dt><dd>{sy.line}</dd>
          <dt>{W.normalRange}</dt><dd>{sy.rangeText}</dd>
          <dt>{W.meaning}</dt><dd>{sy.meaning}</dd>
          <dt>{W.todo}</dt><dd>{sy.todo}</dd>
        </dl>
      </div>
    </li>
  );
}

function Results({ ctl }) {
  const { D, S } = ctl;
  const r = D.screens.results;
  const W = D.words;
  const v = variant(S);
  const pick = (full, engineOff, stopped) => (v === 'engineOff' ? engineOff : v === 'stopped' ? stopped : full);
  const lead = pick('', r.engineOffLead, r.stoppedLead);
  return (
    <>
      <Head ctl={ctl} back title={r.title} copy />
      <Body>
        <div className="app__hero">
          {v === 'stopped' ? (
            <span className="app__badge app__badge--grey" aria-hidden="true">
              <svg viewBox="0 0 18 18" fill="none"><path d="M5 9h8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" /></svg>
            </span>
          ) : (
            <span className="app__badge" aria-hidden="true">
              <svg viewBox="0 0 18 18" fill="none"><path d="M9 4v6" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" /><circle cx="9" cy="13.6" r="1.4" fill="#FFFFFF" /></svg>
            </span>
          )}
          <div>
            {lead ? <p className="app__hero-lead">{lead}</p> : null}
            <p className="app__hero-h">{pick(r.headline, r.engineOffHeadline, r.stoppedHeadline)}</p>
            <p className="app__hero-sub">{pick(r.light, r.engineOffSub, r.stoppedSub)}</p>
          </div>
        </div>
        <p className="app__caps app__caps--gap">{`${pick(W.checkedJustNow, W.checkedEngineOff, W.checkedStopped)} · ${D.label.phone}`}</p>
        <ul className="app__res">{shownSystems(D).map((sy) => <ResultRow key={sy.id} ctl={ctl} sy={sy} v={v} />)}</ul>
        <p className="app__note app__scope">{r.scope}</p>
      </Body>
      <Dock ctl={ctl} btns={D.options.askMechanic ? [['again', r.again, 'secondary'], ['ask', r.ask, 'primary']] : [['again', r.again, 'primary']]} />
    </>
  );
}

// ---------------------------------------------------------------- Screens (04 §6)
function ScreenContent({ ctl }) {
  const { D, S, vars } = ctl;
  const sc = D.screens;
  const W = D.words;
  const ch = sc.checking;
  const adapter = D.adapter.name;
  const s = S.screen;

  if (s === 'home') {
    return (
      <>
        <Head ctl={ctl} tag />
        <Body><p className="app__caps">{D.car.modelName}</p><Stmt lines={sc.home.statement} vars={vars} title /></Body>
        <Dock ctl={ctl} btns={[['connect', sc.home.connect, 'primary']]} />
      </>
    );
  }
  if (s === 'connect.looking' || s === 'connect.connecting') {
    const looking = s === 'connect.looking';
    return (
      <>
        <Head ctl={ctl} back title={sc.connect.title} />
        <Body>
          <Stmt lines={looking ? sc.connect.looking : sc.connect.connecting} vars={vars} />
          <ul className="app__list">
            <Item W={W} kind="done" label={W.bluetooth} value={W.on} />
            <Item W={W} kind="checking" label={W.adapter} value={looking ? W.looking : adapter} />
            <Item W={W} kind="waiting" label={W.car} />
          </ul>
        </Body>
        <Dock ctl={ctl} btns={[['cancel', W.cancel, 'secondary']]} />
      </>
    );
  }
  if (s === 'connect.found') {
    return (
      <>
        <Head ctl={ctl} back title={sc.connect.title} />
        <Body>
          <Stmt lines={sc.connect.found} vars={vars} />
          <ul className="app__list">
            <li>
              <Btn ctl={ctl} act="pick" className="app__item">
                <span className="app__item-label">{adapter}</span>
                <span className="app__val app__val--note">{D.adapter.link}</span>
                <RightIcon />
              </Btn>
            </li>
          </ul>
        </Body>
        <Dock ctl={ctl} btns={[['look', sc.connect.lookAgain, 'secondary']]} />
      </>
    );
  }
  if (s === 'connect.notFound') {
    const nf = D.branches.notFound;
    return (
      <>
        <Head ctl={ctl} back title={sc.connect.title} />
        <Body>
          <Stmt lines={nf.statement} vars={vars} />
          <ol className="app__olist">
            {nf.items.map((t, i) => <li key={t}><span className="app__num" aria-hidden="true">{i + 1}</span><span>{fill(t, vars)}</span></li>)}
          </ol>
          {D.gates.classicPin ? <Note text={nf.pin} gap /> : null}
        </Body>
        <Dock ctl={ctl} btns={[['look', nf.lookAgain, 'primary']]} />
      </>
    );
  }
  if (s === 'connect.btOff') {
    const bt = D.branches.bluetoothOff;
    return (
      <>
        <Head ctl={ctl} back title={sc.connect.title} />
        <Body>
          <Stmt lines={bt.statement} vars={vars} />
          <ul className="app__list">
            <Item W={W} kind="stopped" label={W.bluetooth} value={W.off} />
            <Item W={W} kind="waiting" label={W.adapter} />
            <Item W={W} kind="waiting" label={W.car} />
          </ul>
        </Body>
        <Dock ctl={ctl} btns={[['bton', bt.turnOn, 'primary']]} />
      </>
    );
  }
  if (s === 'connect.permission') {
    const pm = D.branches.permission;
    return (
      <>
        <Head ctl={ctl} back title={sc.connect.title} />
        <Body>
          <Stmt lines={pm.statement} vars={vars} />
          <ul className="app__list">
            <Item W={W} kind="stopped" label={W.permission} value={W.notGiven} />
            <Item W={W} kind="waiting" label={W.adapter} />
            <Item W={W} kind="waiting" label={W.car} />
          </ul>
          <Note text={pm.note} gap />
        </Body>
        <Dock ctl={ctl} btns={[['allow', pm.allow, 'primary']]} />
      </>
    );
  }
  if (s === 'connected') {
    const v = S.car === 'running' ? D.vehicle.voltsRunning : D.vehicle.voltsEngineOff;
    return (
      <>
        <Head ctl={ctl} back title={sc.connect.title} tag />
        <Body>
          <Stmt lines={sc.connected.statement} vars={vars} />
          <ul className="app__list">
            <Item W={W} kind="done" label={W.bluetooth} value={W.on} />
            <Item W={W} kind="done" label={W.adapter} value={adapter} />
            {S.car === 'off'
              ? <Item W={W} kind="waiting" label={W.car} />
              : <Item W={W} kind="done" label={W.car} value={<>{String(v)}<Unit>{D.units.volt}</Unit></>} />}
          </ul>
        </Body>
        <Dock ctl={ctl} btns={[['disconnect', sc.connected.disconnect, 'secondary'], ['check', sc.connected.check, 'primary']]} />
      </>
    );
  }
  if (s === 'check.wait') {
    return (
      <>
        <Head ctl={ctl} back title={ch.title} />
        <Body>
          <Stmt lines={sc.wait.statement} vars={vars} />
          <Note text={sc.wait.note} gap />
          <ul className="app__list">
            <Item W={W} kind="waiting" label={W.faultCodes} />
            {['cooling', 'battery', 'fuel'].map((n) => <Item key={n} W={W} kind="waiting" label={sysOf(D, n).name} />)}
          </ul>
        </Body>
        <Dock ctl={ctl} btns={[['waitstop', ch.stop, 'secondary'], ['itison', sc.wait.itIsOn, 'primary']]} />
      </>
    );
  }
  if (s === 'check.codes' || s === 'check.watch' || s === 'check.done') {
    const full = S.checkMode === 'full';
    const lines = s === 'check.codes' ? ch.codes : s === 'check.watch' ? ch.watch : full ? ch.done : ch.doneEngineOff;
    const vt = s === 'check.codes' ? ch.progressCodes : s === 'check.watch' ? ch.progressWatch : ch.progressDone;
    const codes = sysOf(D, 'engine').valueText;
    const names = ['cooling', 'battery', 'fuel'];
    let rows;
    if (s === 'check.codes') {
      rows = [<Item key="codes" W={W} kind="checking" label={W.faultCodes} />, ...names.map((n) => <Item key={n} W={W} kind="waiting" label={sysOf(D, n).name} />)];
    } else if (s === 'check.watch') {
      rows = [<Item key="codes" W={W} kind="done" label={W.faultCodes} value={codes} />, ...names.map((n) => <Item key={n} W={W} kind="checking" label={sysOf(D, n).name} />)];
    } else if (full) {
      rows = [<Item key="codes" W={W} kind="done" label={W.faultCodes} value={codes} />, ...names.map((n) => <Item key={n} W={W} kind="done" label={sysOf(D, n).name} value={<Reading D={D} id={sysOf(D, n).reading} />} />)];
    } else {
      rows = [<Item key="codes" W={W} kind="done" label={W.faultCodes} value={codes} />, ...names.map((n) => <Item key={n} W={W} kind="hollow" label={sysOf(D, n).name} value={W.needsEngine} note />)];
    }
    return (
      <>
        <Head ctl={ctl} back title={ch.title} />
        <Body>
          <Stmt lines={lines} vars={vars} />
          <Progress ctl={ctl} label={ch.progress} valueText={vt} />
          <ul className="app__list">{rows}</ul>
        </Body>
        <Dock ctl={ctl} btns={s === 'check.done' ? [['results', ch.seeResults, 'primary']] : [['stop', ch.stop, 'secondary']]} />
      </>
    );
  }
  if (s === 'results') return <Results ctl={ctl} />;
  if (s === 'ask') {
    const a = sc.ask;
    return (
      <>
        <Head ctl={ctl} back title={a.title} tag />
        <Body>
          <Stmt lines={a.statement} vars={vars} />
          <p className="app__caps app__caps--gap">{a.to}</p>
          <ul className="app__list app__list--tight"><li className="app__item"><span className="app__item-label">{a.toValue}</span></li></ul>
          <p className="app__caps app__caps--gap">{a.with}</p>
          <ul className="app__list app__list--tight">
            <li>
              <Btn ctl={ctl} act="summary" className="app__item">
                <span className="app__item-label">{a.withValue}</span>
                <span className="app__val">{a.withCount}</span>
                <RightIcon />
              </Btn>
            </li>
          </ul>
          <p className="app__caps app__caps--gap">{a.question}</p>
          <p className="app__quote">{a.questionText}</p>
          <Note text={a.note} gap />
          <Note text={a.demoNote} />
        </Body>
        <Dock ctl={ctl} btns={[['message', a.see, 'primary']]} />
      </>
    );
  }
  return null;
}

// ---------------------------------------------------------------- Sheets (04 §6.9 to §6.13)
function SheetTitle({ children }) {
  return <h3 className="app__sheet-title" id="app-sheet-t" tabIndex={-1} data-title="">{children}</h3>;
}

function SheetContent({ ctl }) {
  const { D, S } = ctl;
  const sc = D.screens;
  const W = D.words;
  let inner = null;
  let btns = [];
  let cls = 'app__sheet';
  if (S.sheet === 'stop') {
    inner = <><SheetTitle>{sc.stop.title}</SheetTitle><p className="app__lead">{S.screen === 'check.watch' ? sc.stop.textWatch : sc.stop.textCodes}</p></>;
    btns = [['stopnow', sc.stop.stop, 'secondary'], ['keep', sc.stop.keep, 'primary']];
  } else if (S.sheet === 'code') {
    const c = codeOf(D, S.sheetCode);
    cls += ' app__sheet--code';
    inner = (
      <>
        <p className="app__caps">{`${c.caps} · ${D.label.phone}`}</p>
        <SheetTitle>{c.title}</SheetTitle>
        <p className="app__code">{c.code}</p>
        <p className={`app__state app__state--${c.dot === 'red' ? 'red' : 'amber'}`}>{c.statusWord}</p>
        <dl className="app__grid">
          {c.answers.map((a) => <Fragment key={a[0]}><dt>{a[0]}</dt><dd>{a[1]}</dd></Fragment>)}
          <dt>{W.standardTitle}</dt><dd lang="en">{c.standardTitle}</dd>
        </dl>
        <p className="app__limit">{c.limit}</p>
      </>
    );
    btns = D.options.askMechanic ? [['clear', sc.code.clear, 'secondary'], ['ask', sc.code.ask, 'primary']] : [['clear', sc.code.clear, 'secondary']];
  } else if (S.sheet === 'clear') {
    const cl = sc.clear;
    inner = (
      <>
        <SheetTitle>{cl.title}</SheetTitle>
        <dl className="app__grid">
          {cl.rows.map((a) => <Fragment key={a[0]}><dt>{a[0]}</dt><dd>{a[1]}</dd></Fragment>)}
          {S.clearTried ? <><dt><span className="app__state app__state--warn">{cl.demoRow[0]}</span></dt><dd>{cl.demoRow[1]}</dd></> : null}
        </dl>
      </>
    );
    btns = S.clearTried ? [['clearclose', cl.close, 'secondary']] : [['clearcancel', cl.cancel, 'secondary'], ['clearnow', cl.confirm, 'secondary app__btn--clear']];
  } else if (S.sheet === 'summary') {
    const sm = sc.summary;
    inner = (
      <>
        <SheetTitle>{sm.title}</SheetTitle>
        <pre className="app__pre" data-sum="">{summaryText(D, S)}</pre>
        <Note text={sm.note} />
        {S.copyFailed ? <p className="app__note" role="status">{sm.fallback}</p> : null}
      </>
    );
    btns = [['sumclose', sm.close, 'secondary'], ['copy', S.copied ? sm.copied : sm.copy, 'primary']];
  } else if (S.sheet === 'message') {
    inner = (
      <>
        <SheetTitle>{sc.message.title}</SheetTitle>
        <pre className="app__pre">{`${sc.ask.questionText}\n\n${summaryText(D, S)}`}</pre>
        <Note text={sc.message.note} />
      </>
    );
    btns = [['sumclose', sc.message.close, 'secondary']];
  }
  const enter = ctl.animSheet ? ' is-entering' : '';
  return (
    <>
      <div className={`app__scrim${enter}`} onClick={() => ctl.act('close')} />
      <div className={cls + enter} role="dialog" aria-modal="false" aria-labelledby="app-sheet-t">
        <div className="app__grab" aria-hidden="true" />
        <div className="app__sheet-hd"><Btn ctl={ctl} act="close" className="app__x" aria-label={W.close}><CloseIcon /></Btn></div>
        <div className="app__sheet-body">{inner}</div>
        <Dock ctl={ctl} btns={btns} />
      </div>
    </>
  );
}

// ---------------------------------------------------------------- The phone (04 §4.1)
export function Phone({ ctl }) {
  const { S, refs } = ctl;
  return (
    <div className="dphone" data-aside="">
      {/* M9: the kit's p23 light arrow from 768 px only; phones get the still light pool and never download it. */}
      <picture>
        <source media="(min-width: 48rem)" type="image/avif" srcSet={srcset(lightArrow.avif)} sizes="960px" />
        <source media="(min-width: 48rem)" type="image/webp" srcSet={srcset(lightArrow.webp)} sizes="960px" />
        <img className="dphone__light u-light" src={BLANK} alt="" width={lightArrow.width} height={lightArrow.height} decoding="async" data-reveal="" />
      </picture>
      <div className="dphone__bezel">
        <div className="dphone__fit">
          <div className="dphone__screen app">
            <div className="app__layer" ref={refs.screen}>
              <div key={S.screen} className={ctl.fade ? 'app__scr is-fading' : 'app__scr'}>
                <ScreenContent ctl={ctl} />
              </div>
            </div>
            {S.sheet ? (
              <div className="app__layer" ref={refs.sheet} key={S.sheet}>
                <SheetContent ctl={ctl} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
