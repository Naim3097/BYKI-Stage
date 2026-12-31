// The demo's controller (04 §5, §10, §12). Owner: the demo builder.
// A port of the key screen's state machine (direction/final/flows.js, initDemo): one mutable state `S`, one
// pausable timer, a live region that speaks at milestones only, and focus kept where the visitor is. The
// React view (DemoApp.jsx) reads `S` on every render; `render()` asks React for one and records where focus
// was, and the view calls `afterRender()` once React has updated the page.
//
// Rules carried over from 04:
// - A step changes only through a visitor action (§5.4); timers only finish an action the visitor started.
// - One timer at a time, paused by the visitor, a hidden tab or the Stop sheet (§5.6, §11). No animation loop.
// - The URL follows the step with history.replaceState, never pushState (§5.7).
// - track() calls follow §12; at launch track() does nothing.
// DemoApp passes in track() (src/lib/track.js) and fill() (src/components/Text.jsx), so this file has no
// React or JSX imports and controller.test.js can drive it in Node with a spy.
import { IDS, entry, busy, summaryText, tokens, queryFor } from './model.js';

const SCENARIO = 'a';
const shown = (el) => el.getClientRects().length > 0;

export class DemoController {
  /** D: the page's words (usePageWords); requestRender: asks React for a render; deps: { track, fill }. */
  constructor(D, requestRender, { track, fill }) {
    this.track = track;
    this.fill = fill;
    this.D = D;
    this.T = D.timing;
    this.A = D.announce;
    this.vars = tokens(D);
    this.requestRender = requestRender;
    this.S = entry(1);
    // Elements the view attaches (React accepts any { current } object as a ref)
    this.refs = Object.fromEntries(['screen', 'sheet', 'panel', 'rail', 'bar', 'live', 'stage', 'label'].map((k) => [k, { current: null }]));
    this.timer = null;
    this.sayTimer = null;
    this.sayBuf = [];
    this.copiedTimer = null;
    this.opener = null;       // data-key of the phone control that opened the sheet
    this.wantFocus = false;   // move focus into a sheet when it opens (visitor actions only)
    this.animSheet = false;   // the sheet slides in (visitor actions only)
    this.fade = false;        // the screen fades in (it changed since the last commit)
    this.committedScreen = this.S.screen;
    this.committedSheet = this.S.sheet;   // the sheet on screen at the last commit (state changes before render() is called)
    this.lastFill = 0;
    this.pending = null;      // where focus was before the render: { container, key }
    this.req = null;          // an explicit focus request for after the render: { container, key }
    this.selectSummary = false;
    this.via = null;          // how the next step change came about (demo_step via)
    this.quiet = false;       // a deep link: no step event
    this.lastStep = null;
    this.lastSig = null;
    this.started = false;
    this.completed = false;
    this.client = false;      // true once the view has mounted in a browser
  }

  // ------------------------------------------------------------ Rendering and focus (04 §10)

  /** Records where focus is, then asks React to render. */
  render() {
    if (!this.pending) this.pending = this.focusNow();
    this.fade = this.S.screen !== this.committedScreen;
    this.requestRender();
  }

  focusNow() {
    const a = typeof document === 'undefined' ? null : document.activeElement;
    let container = null;
    let key = null;
    for (const name of ['sheet', 'screen', 'panel', 'rail', 'bar']) {
      const el = this.refs[name]?.current;
      if (el && a && a !== document.body && el.contains(a)) {
        container = name;
        key = a.getAttribute('data-key') || 'title';
        break;
      }
    }
    return { container, key };
  }

  el(name) { return this.refs[name]?.current ?? null; }

  focusKey(container, key) {
    const root = this.el(container);
    if (!root || !key || key === 'title') return false;
    const found = Array.from(root.querySelectorAll('[data-key]')).find((x) => x.getAttribute('data-key') === key && shown(x));
    if (!found) return false;
    if (document.activeElement !== found) found.focus();
    return true;
  }

  focusTitle(container) {
    const t = this.el(container)?.querySelector('[data-title]');
    if (t) t.focus();
  }

  focusHeading() {
    if (typeof document !== 'undefined') document.getElementById('demo-step-h')?.focus();
  }

  setInert(on) {
    const screen = this.el('screen');
    if (!screen) return;
    if ('inert' in HTMLElement.prototype) screen.inert = on;
    else if (on) screen.setAttribute('aria-hidden', 'true');
    else screen.removeAttribute('aria-hidden');
  }

  /** Called by the view after every commit. */
  afterRender() {
    const S = this.S;
    this.setInert(Boolean(S.sheet));
    const p = this.pending;
    const req = this.req;
    this.pending = null;
    this.req = null;
    const sheetWas = this.committedSheet;
    this.committedScreen = S.screen;
    this.committedSheet = S.sheet;

    if (req) {
      if (req.key === 'heading') this.focusHeading();
      else if (req.key === 'title' || !this.focusKey(req.container, req.key)) this.focusTitle(req.container);
    } else if (p) {
      const opening = Boolean(S.sheet) && S.sheet !== sheetWas;
      if (S.sheet) {
        if (opening && this.wantFocus) this.focusTitle('sheet');
        else if (p.container === 'sheet' && !this.focusKey('sheet', p.key)) this.focusTitle('sheet');
      } else if (sheetWas) {
        const a = typeof document === 'undefined' ? null : document.activeElement;
        if ((!a || a === document.body || p.container === 'sheet') && !this.focusKey('screen', this.opener)) this.focusTitle('screen');
      } else if (p.container === 'screen' && !this.focusKey('screen', p.key)) {
        this.focusTitle('screen');
      }
      if (p.container === 'panel' && !this.focusKey('panel', p.key)) this.focusHeading();
      if (p.container === 'rail') this.focusKey('rail', p.key);
      if (p.container === 'bar') this.focusKey('bar', p.key);
    }
    this.wantFocus = false;
    this.animSheet = false;

    if (this.selectSummary) {
      this.selectSummary = false;
      const pre = this.el('sheet')?.querySelector('[data-sum]');
      if (pre && window.getSelection) {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
    this.afterStep();
  }

  /** The URL and the step events follow the step (04 §5.7, §12). */
  afterStep() {
    const S = this.S;
    const sig = `${S.step}${S.step === 5 ? S.sheetCode : ''}`;
    // `via` and `quiet` describe the action just committed only, even when it left the step as it was.
    const { via, quiet } = this;
    this.via = null;
    this.quiet = false;
    if (sig === this.lastSig) return;
    const stepChanged = S.step !== this.lastStep;
    const first = this.lastStep === null;
    this.lastSig = sig;
    this.lastStep = S.step;
    this.syncUrl();
    if (stepChanged && !first && !quiet) {
      this.track('demo_step', { step: IDS[S.step - 1], scenario: SCENARIO, via: via ?? 'phone' });
      if (S.step === 6 && !this.completed) {
        this.completed = true;
        this.track('demo_complete', { step: 'next', scenario: SCENARIO });
      }
    }
  }

  /** The address shows the step, replacing the history entry (04 §5.7). Keeps the router's state. */
  syncUrl() {
    if (!this.client) return;
    const { pathname, search, hash } = window.location;
    const q = queryFor(search, this.S);
    if (q !== search) window.history.replaceState(window.history.state, '', pathname + q + hash);
  }

  // ------------------------------------------------------------ Timers that can pause (04 §5.6)

  clearTimer() {
    if (this.timer) { clearTimeout(this.timer.id); this.timer = null; }
  }

  stopTimer() {
    this.clearTimer();
    this.S.paused = false;
  }

  runTimer() {
    const t = this.timer;
    t.due = Date.now() + t.left;
    t.id = setTimeout(() => {
      if (this.timer !== t) return;
      this.timer = null;
      t.fn();
    }, t.left);
  }

  startTimer(ms, fn) {
    this.clearTimer();
    this.timer = { fn, left: ms, id: null, due: 0 };
    if (!this.S.paused) this.runTimer();
  }

  pause(reason) {
    const t = this.timer;
    if (!t || this.S.paused) return;
    clearTimeout(t.id);
    t.id = null;
    t.left = Math.max(0, t.due - Date.now());
    this.S.paused = reason;
  }

  resume(reason) {
    if (this.S.paused !== reason) return;
    this.S.paused = false;
    if (this.timer && !this.timer.id) this.runTimer();
  }

  /** Stops everything when the view unmounts. */
  dispose() {
    this.clearTimer();
    clearTimeout(this.sayTimer);
    clearTimeout(this.copiedTimer);
    this.sayTimer = null;
    this.sayBuf = [];
  }

  // ------------------------------------------------------------ The live region speaks at milestones only (04 §10)

  say(text) {
    if (!text) return;
    const live = this.el('live');
    if (!this.sayBuf.length && live) live.textContent = '';
    this.sayBuf.push(text);
    if (!this.sayTimer) {
      this.sayTimer = setTimeout(() => {
        const el = this.el('live');
        if (el) el.textContent = this.sayBuf.join(' ');
        this.sayBuf = [];
        this.sayTimer = null;
      }, 80);
    }
  }

  stepText() {
    return this.fill(this.A.step, { n: this.S.step, total: 6, name: this.D.page.steps[this.S.step - 1].name });
  }

  sayStep() { this.say(this.stepText()); }

  // ------------------------------------------------------------ Analytics (04 §12)

  start() {
    if (this.started) return;
    this.started = true;
    this.track('demo_start', { step: IDS[this.S.step - 1], scenario: SCENARIO });
  }

  action(name, extra) {
    this.track('demo_action', { action: name, step: IDS[this.S.step - 1], scenario: SCENARIO, ...extra });
  }

  exit(via) {
    this.track('demo_exit', { step: IDS[this.S.step - 1], scenario: SCENARIO, via });
  }

  // ------------------------------------------------------------ Entry states (04 §5.4)

  reset(n, code) {
    this.clearTimer();
    this.S = entry(n, code);
    this.opener = n === 5 ? `act:code:${this.S.sheetCode}` : null;
    this.wantFocus = false;
    this.animSheet = false;
  }

  /** A deep link or a navigation to /demo with a query: the step's entry state, without announcing it. */
  load(n, code) {
    if (n === 1 && this.S.step === 1 && this.S.screen === 'home' && !this.S.sheet && !this.timer) {
      this.syncUrl(); // an unknown ?step loads step 1 and leaves the address as /demo
      return;
    }
    this.reset(n, code);
    this.quiet = true;
    this.render();
  }

  // ------------------------------------------------------------ Transitions (04 §5.3)

  look() {
    const S = this.S;
    S.screen = 'connect.looking';
    this.render();
    this.say(this.A.looking);
    this.startTimer(this.T.lookingMs, () => {
      if (S.whatIf === 'notFound') { S.screen = 'connect.notFound'; this.render(); this.say(this.A.notFound); }
      else { S.screen = 'connect.found'; this.render(); this.say(this.fill(this.A.found, this.vars)); }
    });
  }

  startCheck() {
    const S = this.S;
    this.clearTimer();
    S.paused = false;
    S.sheet = null;
    S.step = 3;
    if (S.car === 'off') {
      S.screen = 'check.wait';
      this.render();
      this.sayStep();
      this.say(this.A.notAnswering);
      return;
    }
    this.runCodes(S.car === 'running' ? 'full' : 'engineOff', true);
  }

  runCodes(mode, withStep) {
    const S = this.S;
    S.checkMode = mode;
    S.progress = 0;
    this.lastFill = 0;
    S.screen = 'check.codes';
    this.render();
    if (withStep) this.sayStep();
    this.say(this.A.codes);
    this.startTimer(this.T.codesMs, () => {
      if (mode === 'full') {
        S.progress = 1;
        S.screen = 'check.watch';
        this.render();
        this.say(this.A.codesRead);
        this.say(this.A.watching);
        this.tick();
      } else {
        S.progress = 8;
        S.screen = 'check.done';
        this.render();
        this.say(this.A.doneEngineOff);
      }
    });
  }

  tick() {
    const S = this.S;
    this.startTimer(this.T.tickMs, () => {
      S.progress += 1;
      if (S.progress >= 8) {
        S.progress = 8;
        S.screen = 'check.done';
        this.render();
        this.say(this.A.done);
        return;
      }
      this.render();
      this.tick();
    });
  }

  stopNow() {
    const S = this.S;
    const during = S.screen;
    this.clearTimer();
    S.paused = false;
    S.sheet = null;
    this.action('stop');
    if (during === 'check.codes') { S.screen = 'connected'; this.render(); return; }
    S.step = 4;
    S.result = 'stopped';
    S.view = 'running';
    S.openRows = { engine: true };
    S.screen = 'results';
    this.render();
    this.sayStep();
    this.say(this.A.stopped);
  }

  showSheet(name, el, code) {
    const S = this.S;
    if (name === 'stop') this.pause('sheet');
    S.from = S.sheet === 'code' && name === 'clear' ? 'code' : 'screen';
    S.sheet = name;
    if (code) S.sheetCode = code;
    S.copied = false;
    S.copyFailed = false;
    const screen = this.el('screen');
    if (el && screen && screen.contains(el)) this.opener = el.getAttribute('data-key');
    this.wantFocus = true;
    this.animSheet = true;
    this.render();
  }

  closeSheet() {
    const S = this.S;
    const was = S.sheet;
    if (!was) return;
    if (was === 'clear' && S.from === 'code' && !S.clearTried) {
      S.sheet = 'code';
      S.from = 'screen';
      this.req = { container: 'sheet', key: 'act:clear:' };
      this.render();
      return;
    }
    S.sheet = null;
    S.from = null;
    this.render();
    if (was === 'stop') this.resume('sheet');
  }

  phoneBack(el) {
    const S = this.S;
    const sc = S.screen;
    if (sc.startsWith('connect.')) { this.stopTimer(); S.screen = 'home'; this.render(); return; }
    if (sc === 'connected') { S.step = 1; S.screen = 'home'; this.render(); this.sayStep(); return; }
    if (sc === 'check.codes' || sc === 'check.watch') { this.showSheet('stop', el); return; }
    if (sc === 'check.wait') { S.screen = 'connected'; this.render(); return; }
    if (sc === 'check.done' || sc === 'results') {
      const before = S.step;
      S.step = 3;
      S.screen = 'connected';
      this.render();
      if (before !== 3) this.sayStep();
      return;
    }
    if (sc === 'ask') { S.step = 4; S.screen = 'results'; this.render(); this.sayStep(); }
  }

  /** A control on the phone. `el` is the button (for the opener); `arg` is a row id or a code. */
  act(name, el, arg) {
    const S = this.S;
    this.start();
    switch (name) {
      case 'connect': this.look(); return;
      case 'cancel': this.stopTimer(); S.screen = 'home'; this.render(); return;
      case 'back': this.phoneBack(el); return;
      case 'pick':
        S.screen = 'connect.connecting';
        this.render();
        this.say(this.fill(this.A.connecting, this.vars));
        this.startTimer(this.T.connectingMs, () => {
          S.step = 2;
          S.screen = 'connected';
          this.render();
          this.say(this.fill(this.A.connected, this.vars));
          this.sayStep();
        });
        return;
      case 'look': S.whatIf = null; this.look(); return;
      case 'bton':
      case 'allow': S.whatIf = null; S.systemNote = true; this.look(); return;
      case 'disconnect': this.stopTimer(); S.step = 1; S.screen = 'home'; this.render(); this.sayStep(); return;
      case 'again': this.action('check_again'); this.startCheck(); return;
      case 'check': this.startCheck(); return;
      case 'stop': this.showSheet('stop', el); return;
      case 'stopnow': this.stopNow(); return;
      case 'keep': this.closeSheet(); return;
      case 'waitstop': S.screen = 'connected'; this.render(); return;
      case 'itison': S.car = 'ignition'; this.runCodes('engineOff', false); return;
      case 'results':
        S.step = 4;
        S.result = S.checkMode;
        S.view = S.checkMode === 'full' ? 'running' : 'off';
        S.openRows = { engine: true };
        S.screen = 'results';
        this.render();
        this.sayStep();
        return;
      case 'row':
        S.openRows = { ...S.openRows, [arg]: !S.openRows[arg] };
        if (S.openRows[arg]) this.action('open_row');
        this.render();
        return;
      case 'code':
        S.step = 5;
        this.action('open_code', { code: arg });
        this.showSheet('code', el, arg);
        this.sayStep();
        return;
      case 'summary': {
        const before = S.step;
        if (S.screen === 'results') S.step = 6;
        this.showSheet('summary', el);
        if (S.step !== before) this.sayStep();
        return;
      }
      case 'ask':
        S.step = 6;
        S.sheet = null;
        S.screen = 'ask';
        this.action('ask');
        this.req = { container: 'screen', key: 'title' };
        this.render();
        this.sayStep();
        return;
      case 'clear': {
        const before = S.step;
        S.step = 6;
        this.action('clear_sheet');
        this.showSheet('clear', el);
        if (before !== 6) this.sayStep();
        return;
      }
      case 'clearnow':
        S.clearTried = true;
        this.action('clear_confirm');
        this.req = { container: 'sheet', key: 'act:clearclose:' };
        this.render();
        this.say(this.A.notCleared);
        return;
      case 'clearcancel':
      case 'clearclose':
      case 'close':
      case 'sumclose': this.closeSheet(); return;
      case 'copy': this.copySummary(); return;
      case 'message': this.action('message'); this.showSheet('message', el); return;
      default:
    }
  }

  copySummary() {
    const S = this.S;
    const text = summaryText(this.D, S);
    this.action('copy');
    const ok = () => {
      S.copied = true;
      S.copyFailed = false;
      this.render();
      this.say(this.A.copied);
      clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => { S.copied = false; this.render(); }, 2000);
    };
    const fail = () => {
      S.copyFailed = true;
      this.selectSummary = true;
      this.render();
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(ok, fail);
    else fail();
  }

  // ------------------------------------------------------------ Stage controls (04 §5.3, §7)

  goStep(n, via) {
    if (n < 1 || n > 6) return;
    this.start();
    const code = n === 5 ? this.S.sheetCode || 'P0171' : null;
    this.reset(n, code);
    this.via = via;
    this.render();
    this.sayStep();
  }

  restart({ fromClosing = false } = {}) {
    this.start();
    this.reset(1);
    this.via = 'restart';
    if (fromClosing) this.req = { container: 'panel', key: 'heading' };
    this.render();
    this.say(this.A.restarted);
  }

  whatIf(w) {
    const S = this.S;
    this.start();
    this.stopTimer();
    S.whatIf = w;
    S.sheet = null;
    S.systemNote = w === 'btOff' || w === 'permission';
    S.screen = w === 'notFound' ? 'connect.notFound' : w === 'btOff' ? 'connect.btOff' : 'connect.permission';
    this.action('problem');
    this.render();
    this.say(w === 'notFound' ? this.A.notFound : w === 'btOff' ? this.A.bluetoothOff : this.A.permission);
  }

  setCar(v) {
    const S = this.S;
    this.start();
    if (busy(S) || S.car === v) return;
    S.car = v;
    this.action('car_state');
    if (S.screen === 'check.wait' && v !== 'off') { this.runCodes(v === 'running' ? 'full' : 'engineOff', false); return; }
    this.render();
  }

  setView(v) {
    const S = this.S;
    this.start();
    if (S.result === 'stopped' || S.view === v) return;
    S.view = v;
    this.action('compare');
    this.render();
    this.say(v === 'off' ? this.A.compareOff : this.A.compareRunning);
  }

  stageAct(a) {
    const S = this.S;
    this.start();
    if (a === 'ask') { S.sheet = null; S.screen = 'ask'; this.action('ask'); this.render(); return; }
    if (a === 'copy') { if (S.screen !== 'results' && S.screen !== 'ask') S.screen = 'results'; this.showSheet('summary', null); return; }
    if (a === 'clear') { S.sheet = null; S.screen = 'results'; this.action('clear_sheet'); this.showSheet('clear', null); return; }
    if (a === 'again') { this.action('check_again'); this.startCheck(); }
  }

  togglePause() {
    const S = this.S;
    this.start();
    if (S.paused === 'visitor') { this.resume('visitor'); this.say(this.A.resumed); }
    else if (!S.paused) { this.pause('visitor'); this.action('pause'); this.say(this.A.paused); }
    this.render();
  }

  skip() {
    const S = this.S;
    if (S.screen !== 'check.watch') return;
    this.start();
    this.clearTimer();
    S.paused = false;
    S.progress = 8;
    S.screen = 'check.done';
    this.action('skip');
    this.render();
    this.say(this.A.done);
  }

  onVisibility(hidden) {
    if (hidden) this.pause('hidden');
    else this.resume('hidden');
  }
}
