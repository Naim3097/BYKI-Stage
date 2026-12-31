// Unit tests for the QA timing helpers (npm test): waitForQuiet() in lib/browser.mjs and the keyboard walk's
// recount. Fake pages only: no browser, no server, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { waitForQuiet, trackRequests } from './lib/browser.mjs';
import { walk } from './keyboard.mjs';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** A page whose evaluate() answers with the state `now()` returns (aria-busy, address, router key). */
function fakePage(now) {
  const page = new EventEmitter();
  page.evaluate = async () => ({ busy: false, at: 'http://qa.test/adapter#care', router: true, ...now() });
  return page;
}

test('waitForQuiet: waits for aria-busy to go and the address to stay put', async () => {
  const t0 = Date.now();
  // The router loads /guide for 120 ms with aria-busy on <html>, then replaces the address.
  const page = fakePage(() => (Date.now() - t0 < 120 ? { busy: true } : { at: 'http://qa.test/guide#care' }));
  const r = await waitForQuiet(page, { steadyMs: 60, cap: 2000, poll: 5 });
  assert.equal(r.quiet, true);
  assert.ok(Date.now() - t0 >= 180, 'not before the address has been steady for steadyMs after aria-busy went');
});

test('waitForQuiet: a changing address restarts the steady time', async () => {
  const t0 = Date.now();
  // The address changes at 40 ms and again at 80 ms, each time before it has been steady for 60 ms.
  const page = fakePage(() => {
    const t = Date.now() - t0;
    return { at: t < 40 ? 'http://qa.test/app#tests' : t < 80 ? 'http://qa.test/app#history' : 'http://qa.test/obd2#tests' };
  });
  const r = await waitForQuiet(page, { steadyMs: 60, cap: 2000, poll: 5 });
  assert.equal(r.quiet, true);
  assert.ok(Date.now() - t0 >= 140, 'steady for 60 ms only after the last change at 80 ms');
});

test('waitForQuiet: with router, waits for the router key in history.state', async () => {
  const t0 = Date.now();
  const page = fakePage(() => ({ router: Date.now() - t0 >= 80 }));
  const r = await waitForQuiet(page, { router: true, steadyMs: 0, cap: 2000, poll: 5 });
  assert.equal(r.quiet, true);
  assert.ok(Date.now() - t0 >= 80);
});

test('waitForQuiet: waits for requests in flight and idleMs after the last one', async () => {
  const page = fakePage(() => ({}));
  trackRequests(page);
  const req = { url: () => 'http://qa.test/api/store?locale=en' };
  page.emit('request', req);
  const t0 = Date.now();
  setTimeout(() => page.emit('requestfinished', req), 80);
  const r = await waitForQuiet(page, { idleMs: 50, steadyMs: 0, cap: 2000, poll: 5 });
  assert.equal(r.quiet, true);
  assert.ok(Date.now() - t0 >= 130, 'not before the request ended and idleMs passed');
  const failed = { url: () => 'http://qa.test/x.js' };
  page.emit('request', failed);
  page.emit('requestfailed', failed);
  assert.equal((await waitForQuiet(page, { idleMs: 0, steadyMs: 0, cap: 500, poll: 5 })).quiet, true, 'a failed request is no longer in flight');
  page.emit('request', { url: () => 'http://qa.test/assets/photo.avif' });
  assert.equal((await waitForQuiet(page, { steadyMs: 0, cap: 100, poll: 5 })).quiet, false, 'a request in flight is not quiet');
  assert.equal((await waitForQuiet(page, { network: false, steadyMs: 0, cap: 100, poll: 5 })).quiet, true, 'network: false ignores it');
});

test('waitForQuiet: gives up at the cap and says so', async () => {
  const page = fakePage(() => ({ busy: true }));
  const r = await waitForQuiet(page, { steadyMs: 0, cap: 100, poll: 5 });
  assert.equal(r.quiet, false);
  assert.ok(r.waited >= 100);
  const gone = new EventEmitter();
  gone.evaluate = async () => { throw new Error('Execution context was destroyed'); };
  assert.equal((await waitForQuiet(gone, { steadyMs: 0, cap: 60, poll: 5 })).quiet, false, 'a page that cannot answer is not quiet');
});

/**
 * A page for keyboard.mjs walk(): `stops` are the focus stops in Tab order (then focus leaves the page);
 * `count(i)` is how many focusable elements the page has after i presses.
 */
function tabPage(stops, count) {
  let i = 0;
  return {
    keyboard: { press: async () => { i += 1; await sleep(0); } },
    evaluate: async (src) => {
      if (src.includes('focusableCount')) return count(i);
      const k = stops[i - 1];
      return k === undefined ? { none: true } : { key: k, el: `a#${k}`, text: k, isSkip: k === 's0' };
    },
  };
}

test('keyboard walk: a page that grows during the walk is counted again, not called a trap', async () => {
  // 8 focusable elements when the walk starts (budget 16), 30 once the checkout form has arrived.
  const stops = Array.from({ length: 30 }, (_, n) => `s${n}`);
  const r = await walk(tabPage(stops, (i) => (i < 3 ? 8 : 30)), 'Tab');
  assert.equal(r.trap, null);
  assert.equal(r.wrapped, true);
  assert.equal(r.steps.length, 30);
});

test('keyboard walk: a page that never ends is still a trap after the recount', async () => {
  const stops = Array.from({ length: 100 }, (_, n) => `s${n}`);
  const r = await walk(tabPage(stops, () => 8), 'Tab');
  assert.match(r.trap, /after 16 presses of Tab/);
  const stuck = await walk(tabPage(['s0', 's1', 's1', 's1', 's1'], () => 8), 'Tab');
  assert.match(stuck.trap, /focus stays on a#s1/);
});
