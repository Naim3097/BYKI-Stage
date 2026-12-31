// T14 (04 §14): the demo's track() calls, with a spy. Every call is an allow-listed event whose parameters all
// pass src/lib/track-events.js (nothing dropped); steps are counted once, through a visitor action, never on
// the first render or a deep link; and no call carries the summary or anything else a visitor could copy.
// The controller runs in Node: React's commit is a microtask that calls afterRender(), and timers are mocked.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import en from '../content/en/demo.js';
import ms from '../content/ms/demo.js';
import { sanitize } from '../lib/track-events.js';
import { DemoController } from './controller.js';
import { summaryText, closingAction } from './model.js';

const fill = (text, values) => (text == null ? null : String(text).replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (t, k) => (values?.[k] ?? t)));
const flush = () => new Promise((resolve) => setImmediate(resolve));
// Node's mock clock moves `now` before it runs the due timers, so a timer set inside a callback falls outside
// that tick. Advancing in small steps lets a chain of timers (the check's ticks) run as it would in a browser.
async function advance(ms, step = 50) {
  for (let done = 0; done < ms; done += step) { mock.timers.tick(step); await flush(); }
}

function setup(D) {
  const calls = [];
  let queued = false;
  let ctl = null;
  const requestRender = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; ctl.afterRender(); });
  };
  ctl = new DemoController(D, requestRender, { track: (event, params) => calls.push({ event, params: { ...params } }), fill });
  ctl.afterRender(); // the first commit (the server-rendered step 1)
  return { ctl, calls };
}

/** One visitor's walk through every step and branch that calls track(). */
async function walk(ctl) {
  const run = async (fn, ms = 0) => { fn(); await flush(); if (ms) { mock.timers.tick(ms); await flush(); } };
  const T = ctl.T;
  await run(() => ctl.whatIf('notFound'), T.lookingMs);
  await run(() => ctl.act('look'), T.lookingMs);
  await run(() => ctl.act('pick'), T.connectingMs);           // step 2 through the phone
  await run(() => ctl.setCar('off'));
  await run(() => ctl.act('check'));
  await run(() => ctl.act('itison'), T.codesMs + 100);         // engine-off codes
  await run(() => ctl.setCar('running'));
  await run(() => ctl.act('again'), T.codesMs + 100);          // check again, now watching
  await run(() => ctl.togglePause());
  await run(() => ctl.togglePause());
  await run(() => ctl.skip());
  await run(() => ctl.act('results'));                         // step 4
  await run(() => ctl.act('row', null, 'cooling'));
  await run(() => ctl.setView('off'));
  await run(() => ctl.act('code', null, 'P0300'));             // step 5 with P0300
  await run(() => ctl.act('clear'));
  await run(() => ctl.act('clearnow'));
  await run(() => ctl.act('clearclose'));
  await run(() => ctl.act('close'));
  await run(() => ctl.act('summary'));                         // step 6: complete
  await run(() => ctl.act('copy'));
  await flush();
  await run(() => ctl.act('sumclose'), 2100);
  await run(() => ctl.stageAct('ask'));
  await run(() => ctl.act('message'));
  await run(() => ctl.act('sumclose'));
  await run(() => ctl.exit('leave'));
  await run(() => ctl.restart({ fromClosing: true }));        // step 1 by restart
  await run(() => ctl.goStep(4, 'list'));
  await run(() => ctl.goStep(3, 'back'));
  await run(() => ctl.goStep(4, 'next'));
  await run(() => ctl.act('code', null, 'P0171'));
  await run(() => ctl.act('close'));
  await run(() => ctl.goStep(3, 'list'));
  await run(() => ctl.act('check'), 500);
  await run(() => ctl.act('stop'));
  await run(() => ctl.act('stopnow'));                         // stopped during the codes
  ctl.dispose();
}

function withClipboard(fn) {
  const copied = [];
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (t) => { copied.push(t); } } } });
  return fn(copied).finally(() => { if (desc) Object.defineProperty(globalThis, 'navigator', desc); else delete globalThis.navigator; });
}

for (const [lang, D] of [['en', en], ['ms', ms]]) {
  test(`track(), ${lang}: allow-listed events and parameters only, nothing dropped`, async (t) => {
    mock.timers.enable({ apis: ['setTimeout'] });
    t.after(() => mock.timers.reset());
    const { ctl, calls } = setup(D);
    await withClipboard(async (copied) => {
      await walk(ctl);
      assert.ok(copied.length === 1 && copied[0].length > 40, 'the summary was copied once');
      for (const c of calls) {
        const clean = sanitize(c.event, c.params);
        assert.ok(clean, `${c.event} is not an allow-listed event`);
        assert.deepEqual(clean.dropped, [], `${c.event}: ${clean.dropped.join(', ')} not on the allow-list (${JSON.stringify(c.params)})`);
        for (const v of Object.values(c.params)) {
          assert.ok(!copied.some((text) => text.includes(String(v)) && String(v).length > 5), `${c.event} carries copied text: ${v}`);
        }
      }
    });
    const summary = summaryText(D, ctl.S);
    assert.ok(!calls.some((c) => JSON.stringify(c.params).includes(summary.slice(0, 20))), 'no call carries the summary');
  });
}

test('track(): events and their order (04 §12)', async (t) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  const { ctl, calls } = setup(en);
  await withClipboard(() => walk(ctl));
  const named = (e) => calls.filter((c) => c.event === e);
  assert.equal(named('demo_start').length, 1, 'demo_start once');
  assert.equal(calls[0].event, 'demo_start', 'demo_start comes first');
  assert.deepEqual(calls[0].params, { step: 'connect', scenario: 'a' });
  assert.equal(named('demo_complete').length, 1, 'demo_complete once');
  const steps = named('demo_step').map((c) => `${c.params.step}:${c.params.via}`);
  assert.deepEqual(steps, [
    'detect:phone', 'check:phone', 'results:phone', 'understand:phone', 'next:phone',
    'connect:restart', 'results:list', 'check:back', 'results:next', 'understand:phone', 'check:list',
  ]);   // closing a code keeps step 5, and Stop during the codes goes back to the connected screen (04 §5.3)
  const actions = named('demo_action').map((c) => c.params.action);
  for (const a of ['problem', 'car_state', 'check_again', 'pause', 'skip', 'open_row', 'compare', 'open_code', 'clear_sheet', 'clear_confirm', 'copy', 'ask', 'message', 'stop']) {
    assert.ok(actions.includes(a), `demo_action ${a} was called`);
  }
  assert.deepEqual(named('demo_action').filter((c) => c.params.action === 'open_code').map((c) => c.params.code), ['P0300', 'P0171']);
  assert.equal(named('demo_action').filter((c) => c.params.action === 'pause').length, 1, 'Pause counts, Resume does not');
  assert.deepEqual(named('demo_exit').map((c) => c.params), [{ step: 'next', scenario: 'a', via: 'leave' }]);
});

test('track(): no step event on the first render or a deep link, and a deep link does not hide the next step', async (t) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  const { ctl, calls } = setup(en);
  ctl.load(4); await flush();
  ctl.load(4); await flush();                                  // the same step again: nothing changes
  ctl.load(5, 'P0300'); await flush();
  assert.deepEqual(calls, [], 'deep links are not counted');
  ctl.goStep(5, 'list'); await flush();                        // the step shown: no change, no event
  ctl.load(5, 'P0300'); await flush();
  ctl.goStep(6, 'next'); await flush();
  const steps = calls.filter((c) => c.event === 'demo_step').map((c) => `${c.params.step}:${c.params.via}`);
  assert.deepEqual(steps, ['next:next']);
  ctl.dispose();
});

test('timers: nothing keeps running after a step change or a restart (T18)', async (t) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  const { ctl } = setup(en);
  ctl.goStep(3, 'list'); await flush();
  ctl.act('check'); await flush();
  mock.timers.tick(1500); await flush();
  assert.equal(ctl.S.screen, 'check.watch');
  ctl.goStep(2, 'back'); await flush();
  await advance(12000);
  assert.equal(ctl.S.step, 2);
  assert.equal(ctl.S.screen, 'connected', 'the check did not carry on in the background');
  ctl.goStep(3, 'next'); await flush();
  ctl.act('check'); await flush();
  ctl.restart(); await flush();
  await advance(12000);
  assert.equal(ctl.S.step, 1);
  assert.equal(ctl.S.screen, 'home');
  ctl.dispose();
});

test('timers: a hidden tab pauses the check and showing it resumes (T18)', async (t) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  const { ctl } = setup(en);
  ctl.goStep(3, 'list'); await flush();
  ctl.act('check'); await flush();
  mock.timers.tick(ctl.T.codesMs + 50); await flush();
  const at = ctl.S.progress;
  ctl.onVisibility(true); await flush();
  mock.timers.tick(20000); await flush();
  assert.equal(ctl.S.progress, at, 'no progress while hidden');
  assert.equal(ctl.S.screen, 'check.watch');
  ctl.onVisibility(false); await flush();
  await advance(ctl.T.watchMs + 500);
  assert.equal(ctl.S.screen, 'check.done', 'the check finished once shown again');
  assert.equal(ctl.S.progress, 8);
  ctl.dispose();
});

test('the closing band\'s buy-intent action follows the store state (rulings C29 and C30)', () => {
  for (const state of [null, 'closed', 'before_open', 'paused', 'sold_out', 'all_reserved', 'waitlist', 'unknown']) {
    assert.deepEqual(closingAction(state), { to: '/community', label: 'join' }, String(state));
  }
  assert.deepEqual(closingAction('early_access'), { to: '/adapter#order', label: 'code' });
  assert.deepEqual(closingAction('open'), { to: '/adapter#order', label: 'buy' });
  for (const words of [en, ms]) {
    for (const key of ['join', 'code', 'buy']) assert.ok(words.page.closing[key], `page.closing.${key}`);
  }
});
