// QA: motion (07 §10.4, §13.2; 02 §10; brief rule 6) on every page in both languages at 390 and 1280 px.
//
// A sampler added before the page's own scripts lists document.getAnimations() every 40 ms while the page
// loads and while it is scrolled down a third of a viewport at a time (with a pause after each step, as a
// person reads). It records each animation: element, CSS animation name or transition property, keyframe
// properties, duration, iterations, and whether it ran in the viewport.
//
// Fails on:
// - an animation longer than 1,200 ms, or one that repeats (run once; the Live Data loop is the only loop,
//   config.mjs MOTION.exempt, and it is off in the demo for now);
// - more than one moving thing running in the viewport at once. Animations count as one thing when their
//   elements are the same or nested (a block and its sweep), or when they start together with the same
//   duration and properties (blocks revealed in one wave);
// - an animation that moves something by layout (top, left, width, margin and so on) instead of transform;
// - with reduced motion, any animation that runs longer than 16 ms (the reduced-motion net turns every CSS
//   animation into 1 ms, which is ignored).
// Warns on: animating anything else but transform and opacity (colour fades), and a delay that makes the
// animation end more than 1.2 s after it was triggered. Animations of 16 ms or less are ignored.
import { isMain, standalone } from './lib/context.mjs';
import { openPage, settle, pool } from './lib/browser.mjs';
import { CHECK_WIDTHS, MOTION } from './config.mjs';

const MOVING = new Set(MOTION.properties); // transform and opacity (07 §10.4)
const LAYOUT = /^(top|left|right|bottom|inset.*|width|height|min-.*|max-.*|margin.*|padding.*|block-size|inline-size|flex.*|grid.*|gap|font-size|line-height|letter-spacing)$/;

/** The sampler: runs in every document of the context before the page's scripts. */
function sampler(everyMs) {
  const t0 = performance.now();
  const recs = [];
  const seen = new WeakMap();
  window.__qaMotion = { recs, ticks: [] };
  const path = (el) => {
    if (!el || el.nodeType !== 1) return '';
    const parts = [];
    for (let e = el; e && e.nodeType === 1 && parts.length < 4; e = e.parentElement) {
      let s = e.tagName.toLowerCase();
      if (e.id) { s += `#${e.id}`; parts.unshift(s); break; }
      const cls = Array.from(e.classList).slice(0, 3).join('.');
      if (cls) s += `.${cls}`;
      parts.unshift(s);
    }
    return parts.join(' > ');
  };
  const props = (a) => {
    const out = new Set();
    if (a.transitionProperty) out.add(a.transitionProperty);
    try {
      for (const k of a.effect.getKeyframes()) {
        for (const p of Object.keys(k)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(p)) out.add(p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
      }
    } catch { /* no keyframes */ }
    return [...out];
  };
  const tick = () => {
    const now = Math.round(performance.now() - t0);
    const running = [];
    let list = [];
    try { list = document.getAnimations(); } catch { list = []; }
    for (const a of list) {
      let r = seen.get(a);
      if (!r) {
        const timing = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : {};
        const target = a.effect && a.effect.target;
        r = {
          id: recs.length,
          kind: a.constructor ? a.constructor.name : 'Animation',
          name: a.animationName || a.transitionProperty || a.id || '',
          el: path(target),
          pseudo: (a.effect && a.effect.pseudoElement) || '',
          props: props(a),
          duration: typeof timing.duration === 'number' ? Math.round(timing.duration) : String(timing.duration),
          iterations: timing.iterations,
          delay: Math.round(timing.delay || 0),
          scrollDriven: Boolean(a.timeline && a.timeline !== document.timeline && !(a.timeline instanceof DocumentTimeline)),
          firstSeen: now,
          lastRunning: null,
          inView: false,
          scrollY: Math.round(window.scrollY),
        };
        seen.set(a, r);
        recs.push(r);
        r.target = target; // kept for nesting checks; removed before the record leaves the page
      }
      if (a.playState === 'running') {
        r.lastRunning = now;
        const t = a.effect && a.effect.target;
        let inView = false;
        if (t && t.getBoundingClientRect) {
          const b = t.getBoundingClientRect();
          inView = b.width > 0 && b.height > 0 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth;
        }
        if (inView) { r.inView = true; running.push(r.id); }
      }
    }
    if (running.length > 1) window.__qaMotion.ticks.push({ t: now, y: Math.round(window.scrollY), running });
  };
  setInterval(tick, everyMs);
  document.addEventListener('DOMContentLoaded', tick);
}

/** Runs in the page: the records, with nesting resolved, ready to leave the page. */
const COLLECT = `(() => {
  const m = window.__qaMotion;
  if (!m) return null;
  const nested = {};
  for (const a of m.recs) {
    nested[a.id] = m.recs.filter((b) => b.id !== a.id && a.target && b.target && (a.target === b.target || a.target.contains(b.target) || b.target.contains(a.target))).map((b) => b.id);
  }
  return { recs: m.recs.map(({ target, ...r }) => r), ticks: m.ticks, nested };
})()`;

/** Groups the animations running together into "things"; returns the ticks with more than one thing. */
export function crowdedTicks({ recs, ticks, nested }, { ignoreMs, exempt }) {
  const byId = new Map(recs.map((r) => [r.id, r]));
  const counts = (r) => !exempt.some((e) => r.el.includes(e) || r.name === e) && !(typeof r.duration === 'number' && r.duration <= ignoreMs) && !r.scrollDriven && r.props.some((p) => MOVING.has(p) || LAYOUT.test(p));
  const out = [];
  for (const tk of ticks) {
    const ids = tk.running.filter((id) => counts(byId.get(id)));
    if (ids.length < 2) continue;
    // Union-find over "same thing": nested elements, or the same start, duration and properties.
    const parent = new Map(ids.map((id) => [id, id]));
    const find = (x) => (parent.get(x) === x ? x : find(parent.get(x)));
    const join = (a, b) => parent.set(find(a), find(b));
    for (const a of ids) {
      for (const b of ids) {
        if (a >= b) continue;
        const ra = byId.get(a);
        const rb = byId.get(b);
        const wave = Math.abs(ra.firstSeen - rb.firstSeen) <= 80 && ra.duration === rb.duration && ra.props.join() === rb.props.join();
        if ((nested[a] ?? []).includes(b) || wave) join(a, b);
      }
    }
    const groups = new Map();
    for (const id of ids) groups.set(find(id), [...(groups.get(find(id)) ?? []), id]);
    if (groups.size > 1) out.push({ t: tk.t, scrollY: tk.y, things: [...groups.values()].map((g) => g.map((id) => { const r = byId.get(id); return `${r.el}${r.pseudo} (${r.name || r.props.join('+')}, ${r.duration} ms)`; })) });
  }
  return out;
}

async function scrollDown(page) {
  const step = await page.evaluate(() => Math.round(window.innerHeight / 3));
  for (let i = 0; i < 60; i += 1) {
    const done = await page.evaluate((s) => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (window.scrollY >= max - 1) return true;
      window.scrollBy(0, s);
      return false;
    }, step);
    await page.waitForTimeout(MOTION.scrollPauseMs);
    if (done) break;
  }
}

export async function run(ctx, result) {
  const views = ctx.pages; // the 404 has no motion
  const jobs = [];
  for (const v of views) {
    for (const w of CHECK_WIDTHS) jobs.push({ v, w, reduced: false });
    jobs.push({ v, w: CHECK_WIDTHS[0], reduced: true });
  }
  const initScript = `(${sampler.toString()})(${MOTION.sampleEveryMs});`;
  const all = { animations: 0, crowded: 0 };
  const rows = await pool(jobs, ctx.opts.concurrency, async ({ v, w, reduced }) => {
    const o = await openPage(ctx, v.url, { width: w, waitUntil: 'load', initScript, reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const label = reduced ? 'reduced motion: ' : '';
    try {
      if (o.navError) { result.fail(v.url, `could not load: ${o.navError}`, undefined, w); return null; }
      await settle(o.page, { pause: MOTION.loadSampleMs });
      await scrollDown(o.page);
      await o.page.waitForTimeout(MOTION.scrollPauseMs);
      const data = await o.page.evaluate(COLLECT);
      if (!data) { result.fail(v.url, `${label}the motion sampler did not run`, undefined, w); return null; }
      const real = data.recs.filter((r) => !(typeof r.duration === 'number' && r.duration <= MOTION.ignoreMs));
      all.animations += real.length;
      const exempt = (r) => MOTION.exempt.some((e) => r.el.includes(e) || r.name === e);
      for (const r of real) {
        const what = `${r.el}${r.pseudo} (${r.kind}${r.name ? ` "${r.name}"` : ''}: ${r.props.join(', ') || 'no keyframes'})`;
        if (reduced) {
          if (r.lastRunning !== null) result.fail(v.url, `${label}${what} runs for ${r.duration} ms`, r, w);
          continue;
        }
        if (r.scrollDriven) { result.note(`${v.url} @ ${w}: scroll-driven animation ${what}; not timed`); continue; }
        const loops = r.iterations === Infinity || r.iterations === 'Infinity' || Number(r.iterations) > 1;
        if (!exempt(r)) {
          if (typeof r.duration === 'number' && r.duration > MOTION.maxMs) result.fail(v.url, `${what} lasts ${r.duration} ms (at most ${MOTION.maxMs})`, r, w);
          if (loops) result.fail(v.url, `${what} repeats (${r.iterations} iterations); motion runs once`, r, w);
          if (typeof r.duration === 'number' && !loops && r.delay + r.duration > MOTION.maxMs) result.warn(v.url, `${what} ends ${r.delay + r.duration} ms after it starts (delay ${r.delay} ms)`, r, w);
        }
        const layout = r.props.filter((p) => LAYOUT.test(p));
        const other = r.props.filter((p) => !MOVING.has(p) && !LAYOUT.test(p));
        if (layout.length) result.fail(v.url, `${what} animates ${layout.join(', ')}; move with transform`, r, w);
        if (other.length) result.warn(v.url, `${what} animates ${other.join(', ')} (transform and opacity only)`, r, w);
      }
      let crowded = [];
      if (!reduced) {
        crowded = crowdedTicks(data, { ignoreMs: MOTION.ignoreMs, exempt: MOTION.exempt });
        if (crowded.length) {
          all.crowded += 1;
          const c = crowded[0];
          result.fail(v.url, `${c.things.length} moving things at once in the viewport (scrollY ${c.scrollY}, ${c.t} ms): ${c.things.map((g) => g.join(' + ')).join(' | ')}`, { first: c, ticks: crowded.length }, w);
        }
      }
      return { url: v.url, width: w, reduced, animations: real.map(({ id, ...r }) => r), crowdedTicks: crowded.length };
    } finally {
      await o.close();
    }
  });
  result.data = { rules: MOTION, views: rows.filter(Boolean) };
  result.summary = `${jobs.length} page views (${CHECK_WIDTHS.join(' and ')} px, and reduced motion at ${CHECK_WIDTHS[0]} px); ${all.animations} animations seen; ${all.crowded} views with more than one moving thing`;
}

if (isMain(import.meta.url)) standalone('motion', run);
