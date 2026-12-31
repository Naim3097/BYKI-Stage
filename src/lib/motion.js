// Motion helpers (07 §10.3; decision 7): at most 1.2 s, run once, one moving thing per view,
// transform and opacity only. No animation library.

const MAX_MS = 1200;
const ALLOWED = new Set(['transform', 'opacity', 'offset', 'easing', 'composite']);

/** True while the visitor asks for reduced motion. */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Calls `fn(reduced)` now and whenever the preference changes. Returns a function that stops listening. */
export function onReducedMotionChange(fn) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const handler = () => fn(mq.matches);
  handler();
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}

/**
 * Plays keyframes once with the Web Animations API and resolves when done. With reduced motion (or no
 * Web Animations) it applies the last keyframe at once. In development it throws when the duration is
 * over 1,200 ms or a keyframe animates anything but transform and opacity.
 */
export function animateOnce(el, keyframes, { duration = 600, easing = 'cubic-bezier(0.2, 0.7, 0.2, 1)', delay = 0 } = {}) {
  if (import.meta.env?.DEV) {
    if (duration > MAX_MS) throw new Error(`animateOnce: ${duration} ms is longer than ${MAX_MS} ms (decision 7)`);
    for (const k of keyframes) {
      for (const prop of Object.keys(k)) {
        if (!ALLOWED.has(prop)) throw new Error(`animateOnce: "${prop}" is not allowed; animate transform and opacity only`);
      }
    }
  }
  const last = keyframes[keyframes.length - 1] ?? {};
  if (!el || prefersReducedMotion() || typeof el.animate !== 'function') {
    if (el) {
      if (last.transform !== undefined) el.style.setProperty('transform', String(last.transform));
      if (last.opacity !== undefined) el.style.setProperty('opacity', String(last.opacity));
    }
    return Promise.resolve();
  }
  const anim = el.animate(keyframes, { duration, easing, delay, iterations: 1, fill: 'forwards' });
  return anim.finished.then(() => undefined, () => undefined);
}

/**
 * Runs `start` while `el` is on screen and the tab is visible, and `stop` otherwise (the Live Data loop,
 * the only loop on the site, which also needs a pause button: WCAG 2.2.2). Returns a cleanup function.
 */
export function whenVisible(el, start, stop) {
  if (!el || typeof IntersectionObserver === 'undefined') return () => {};
  let onScreen = false;
  let running = false;
  const update = () => {
    const should = onScreen && document.visibilityState === 'visible';
    if (should && !running) { running = true; start(); }
    if (!should && running) { running = false; stop(); }
  };
  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    update();
  });
  io.observe(el);
  document.addEventListener('visibilitychange', update);
  return () => {
    io.disconnect();
    document.removeEventListener('visibilitychange', update);
    if (running) { running = false; stop(); }
  };
}

/* ================================================================== The movements (02 §10.1; design system)
   M1 the sweep, M2 pins take light, M3 one scan pass, M8 the coolant needle and M9 the light arrow.
   - One movement runs at a time: play() queues a movement until the one before it has finished (02 §10.2).
   - Each runs once and never replays on scroll back. Text never moves: these classes go on images and
     drawings only.
   - The end state is the HTML's own state: no script and reduced motion show it (lit pins, no band, no line,
     the needle at its reading, the arrow visible). */

/** Durations in ms, the same as the tokens in tokens.css (--dur-*). */
export const DURATION = { sweep: 1100, sweepDelay: 150, light: 400, scan: 1200, needle: 1000, reveal: 600 };

let running = false;
const waiting = [];
const FRAME_MARGIN_MS = 250; // frames can start late on a busy phone: the cap allows for it

function next() {
  running = false;
  const go = waiting.shift();
  if (go) go();
}

/**
 * Runs `start` as the view's one movement: at once when nothing moves, otherwise after the movements queued
 * before it. With `target`, the movement lasts until the animations `start` set off on it have finished (its
 * CSS animations and transitions, descendants and pseudo-elements included), so the next one never overlaps
 * it, even by a frame; `ms` (at most 1,200 ms plus the sweep's pause, and a frame margin) is the cap. Without
 * `target`, it lasts `ms`. With reduced motion `start` runs at once (it then only sets an end state).
 * Resolves when the movement is over.
 */
export function play(ms, start, target) {
  return new Promise((resolve) => {
    if (prefersReducedMotion() || typeof window === 'undefined') {
      start();
      resolve();
      return;
    }
    const go = () => {
      running = true;
      start();
      let over = false;
      let cap = 0;
      const end = () => {
        if (over) return;
        over = true;
        window.clearTimeout(cap);
        resolve();
        next();
      };
      cap = window.setTimeout(end, Math.min(ms, MAX_MS + DURATION.sweepDelay) + (target ? FRAME_MARGIN_MS : 0));
      if (!target || typeof target.getAnimations !== 'function') return;
      // getAnimations() brings styles up to date first, so what `start` set off is already listed.
      const moving = target.getAnimations({ subtree: true }).filter((a) => a.playState !== 'finished');
      if (!moving.length) end();
      else Promise.all(moving.map((a) => a.finished.catch(() => null))).then(end);
    };
    if (running || waiting.length) waiting.push(go); else go();
  });
}

const inViewNow = (el) => {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
};

/**
 * M1, the sweep: once the hero image has decoded, the media box gets .is-in and .u-sweep's band crosses it
 * once (1,100 ms after a 150 ms pause, both in the CSS). `media` is the .u-sweep box holding the <img>.
 * Returns a cleanup function.
 */
export function sweep(media) {
  if (!media) return () => {};
  let live = true;
  const img = media.querySelector('img');
  const light = () => {
    if (!live) return;
    play(DURATION.sweepDelay + DURATION.sweep, () => media.classList.add('is-in'), media);
  };
  if (!img) light();
  else if (typeof img.decode === 'function') img.decode().then(light, light);
  else if (img.complete) light();
  else img.addEventListener('load', light, { once: true });
  return () => { live = false; };
}

/**
 * M2, M3 and M9: adds .is-in to `el` once, the first time it enters the view, as the view's one movement.
 * - kind 'light' (M2, .u-lightup, 400 ms) and 'reveal' (M9, .u-light, 600 ms): an element already in view
 *   when the page starts is lit at once, with no movement, so the server's lit state never flickers.
 * - kind 'scan' (M3, .u-scan, 1,200 ms): the pass plays when the rows are in view, after any movement before it.
 * Returns a cleanup function.
 */
export function once(el, kind = 'light') {
  if (!el || typeof window === 'undefined') return () => {};
  const ms = kind === 'scan' ? DURATION.scan : kind === 'reveal' ? DURATION.reveal : DURATION.light;
  const done = () => el.classList.add('is-in');
  if (el.classList.contains('is-in')) return () => {};
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    done();
    return () => {};
  }
  if (kind !== 'scan' && inViewNow(el)) {
    done();
    return () => {};
  }
  let live = true;
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    play(ms, () => { if (live) done(); }, el);
  }, { rootMargin: '0px 0px -8% 0px' });
  io.observe(el);
  return () => { live = false; io.disconnect(); };
}

/**
 * M8, the coolant needle: when `el` (the needle, an SVG group or element whose CSS or transform attribute
 * already shows the reading) enters the view, it turns from `from` to its reading once: 1,000 ms, ease-out,
 * transform only. `from` and `to` are CSS transforms, for example 'rotate(-120deg)' and 'rotate(28deg)'.
 * Reduced motion and no script: the needle simply shows the reading. Returns a cleanup function.
 */
export function needle(el, { from, to }) {
  if (!el || typeof window === 'undefined' || prefersReducedMotion() || !('IntersectionObserver' in window)) return () => {};
  let live = true;
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    play(DURATION.needle, () => {
      if (live) animateOnce(el, [{ transform: from }, { transform: to }], { duration: DURATION.needle });
    }, el);
  }, { rootMargin: '0px 0px -8% 0px' });
  io.observe(el);
  return () => { live = false; io.disconnect(); };
}
