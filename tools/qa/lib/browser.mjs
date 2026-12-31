// The browser side of every check: the installed Chrome, headless, through playwright-core
// (chromium.launch({ channel: 'chrome' }), 07 §13.1). No downloaded browsers, no extension.
//
// - newContext(): a fresh context per page view (nothing cached between pages), phone emulation below 768 px.
//   When a bypass secret is set (a protected preview deployment) the header is added only to requests for
//   the tested origin, never to anything else, and never written down.
// - openPage(): loads a URL and collects console messages, page errors, failed requests, HTTP errors and
//   CSP violations (a securitypolicyviolation listener added as an init script, which the CSP allows). It also
//   counts the page's requests in flight, for waitForQuiet().
// - waitForQuiet(): after settle(), waits until the router is not loading a page, the address has stopped
//   changing and (unless network: false) no request is in flight: an alias of ruling C7 has landed, the
//   checkout form has arrived with /api/store.
// - evalWith(): runs a function in the page with the shared helpers below (__qa), as one string, which
//   works under the site's strict CSP and with JavaScript turned off.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromiumMod = null;
/** page -> { inflight: Set of requests, at: time of the last request start or end }, filled by openPage(). */
const netOf = new WeakMap();

/** playwright-core's chromium, from tools/node_modules. */
export function chromium() {
  if (!chromiumMod) {
    try {
      chromiumMod = require('playwright-core').chromium;
    } catch {
      throw new Error('playwright-core is not installed. Run: npm --prefix tools install');
    }
  }
  return chromiumMod;
}

export async function launchBrowser() {
  try {
    return await chromium().launch({ channel: 'chrome', headless: true });
  } catch (err) {
    throw new Error(`Could not start the installed Chrome (channel "chrome"): ${err.message.split('\n')[0]}`);
  }
}

/** Viewport heights for the widths the checks use (phones portrait, desktops landscape). */
export const HEIGHTS = { 320: 640, 360: 740, 390: 844, 412: 915, 768: 1024, 1024: 768, 1280: 800, 1440: 900, 1920: 1080 };
export const heightFor = (w) => HEIGHTS[w] ?? (w < 600 ? 844 : w < 1024 ? 1024 : 900);

const CSP_LISTENER = `document.addEventListener('securitypolicyviolation', function (e) {
  (window.__qaCsp = window.__qaCsp || []).push({ directive: e.effectiveDirective || e.violatedDirective, blocked: String(e.blockedURI || ''), source: String(e.sourceFile || ''), line: e.lineNumber || 0, sample: String(e.sample || '').slice(0, 80) });
});`;

/** A fresh browser context. */
export async function newContext(ctx, opts = {}) {
  const {
    width = 390, height, dpr = 1, mobile, reducedMotion = 'no-preference', forcedColors = 'none',
    javaScriptEnabled = true, bypassCSP = false, locale = 'en-MY', watchCsp = true,
  } = opts;
  const browser = await ctx.browser();
  const isMobile = mobile ?? width < 768;
  const context = await browser.newContext({
    viewport: { width, height: height ?? heightFor(width) },
    deviceScaleFactor: dpr,
    isMobile,
    hasTouch: isMobile,
    reducedMotion,
    forcedColors,
    javaScriptEnabled,
    bypassCSP,
    locale,
    serviceWorkers: 'block',
  });
  context.setDefaultTimeout(15000);
  // Nothing outward: requests to any other origin are aborted and recorded (the site's CSP allows only
  // 'self', so a page should never make one).
  context.__qaExternal = [];
  await context.route((url) => /^https?:$/.test(url.protocol) && url.origin !== ctx.origin, (route) => {
    context.__qaExternal.push(route.request().url());
    return route.abort('blockedbyclient');
  });
  if (ctx.bypass) {
    await context.route((url) => url.origin === ctx.origin, (route) => route.continue({
      headers: { ...route.request().headers(), [ctx.bypass.name]: ctx.bypass.value },
    }));
  }
  if (javaScriptEnabled && watchCsp) await context.addInitScript({ content: CSP_LISTENER });
  return context;
}

/**
 * Opens base + url in a new context (or opts.context) and collects what the page reports.
 * Returns { context, page, response, status, events, navError, close }.
 */
export async function openPage(ctx, url, opts = {}) {
  const context = opts.context ?? await newContext(ctx, opts);
  if (opts.initScript) await context.addInitScript({ content: opts.initScript });
  const page = await context.newPage();
  const events = { console: [], pageErrors: [], failed: [], httpErrors: [], external: context.__qaExternal ?? [] };
  trackRequests(page);
  page.on('console', (m) => {
    const loc = m.location?.() ?? {};
    events.console.push({ type: m.type(), text: m.text(), url: loc.url ?? '' });
  });
  page.on('pageerror', (e) => events.pageErrors.push(String(e?.message ?? e)));
  page.on('requestfailed', (r) => {
    if (events.external.includes(r.url())) return; // aborted by the guard in newContext, reported as external
    events.failed.push({ url: r.url(), error: r.failure()?.errorText ?? '' });
  });
  page.on('response', (r) => { if (r.status() >= 400) events.httpErrors.push({ url: r.url(), status: r.status() }); });
  let response = null;
  let navError = null;
  try {
    response = await page.goto(ctx.base + url, { waitUntil: opts.waitUntil ?? 'networkidle', timeout: opts.timeout ?? 30000 });
  } catch (err) {
    navError = String(err.message).split('\n')[0];
  }
  return {
    context,
    page,
    response,
    status: response?.status() ?? null,
    events,
    navError,
    close: async () => { await context.close().catch(() => {}); },
  };
}

/** Counts a page's requests in flight, for waitForQuiet(). openPage() calls it before loading the page. */
export function trackRequests(page) {
  const net = { inflight: new Set(), at: Date.now() };
  netOf.set(page, net);
  const done = (r) => { net.inflight.delete(r); net.at = Date.now(); };
  page.on('request', (r) => { net.inflight.add(r); net.at = Date.now(); });
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  return net;
}

/** Waits until React has hydrated #root (the container key hydrateRoot adds). False after timeout. */
export async function waitForHydration(page, timeout = 6000) {
  try {
    await page.waitForFunction(() => {
      const r = document.getElementById('root');
      return Boolean(r) && Object.keys(r).some((k) => k.startsWith('__reactContainer'));
    }, null, { timeout, polling: 50 });
    return true;
  } catch {
    return false;
  }
}

/** True when the page has an app script to hydrate (the 404 page has none). */
export const hasAppScript = (page) => page.evaluate(() => Boolean(document.querySelector('script[type="module"][src]'))).catch(() => false);

/**
 * Clicks like a person: with the mouse at the element's centre when it is in view. Playwright's own click
 * first scrolls the element "into view", which for an element in a sticky header moves the page (seen: a
 * header link clicked at scrollY 600 scrolled the page to 192 before the click), so the page's real scroll
 * handling cannot be judged after it. Falls back to locator.click() for an element out of view.
 */
export async function mouseClick(page, locator, { timeout = 5000 } = {}) {
  await locator.waitFor({ state: 'visible', timeout });
  const box = await locator.boundingBox();
  const vp = page.viewportSize() ?? { width: 0, height: 0 };
  if (box && box.width > 0 && box.height > 0) {
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    if (x >= 0 && y >= 0 && x < vp.width && y < vp.height) {
      await page.mouse.click(x, y);
      return;
    }
  }
  await locator.click({ timeout });
}

/**
 * Opens a URL with a fragment and reports where the visitor ends up: the final path, query and fragment
 * (a page may replace an old fragment with its alias after hydration, 07 §4 / src/App.jsx), whether the
 * fragment's target exists, and whether it is in view below the sticky header.
 * An alias to another page (/adapter#care to /guide#care) first loads that page's code and words, with
 * aria-busy on <html>, and only then changes the address, so the address is read once the router is idle
 * and the address has not changed for 250 ms (waitForQuiet, at most 5 s; images still loading do not
 * matter here). `quiet` false and `waited` in the result say when that cap ran out.
 */
export async function resolveFragment(ctx, url, { width = 390, locale } = {}) {
  const o = await openPage(ctx, url, { width, waitUntil: 'load', ...(locale ? { locale } : {}) });
  try {
    if (o.navError) return { url, error: o.navError };
    const { hydrated } = await settle(o.page, { pause: 500 });
    const { quiet, waited } = await waitForQuiet(o.page, { router: hydrated === true, network: false, steadyMs: 250, cap: 5000 });
    const r = await o.page.evaluate(() => {
      const id = decodeURIComponent(location.hash.slice(1));
      const t = id ? document.getElementById(id) : null;
      const hdr = document.querySelector('header');
      const b = t ? t.getBoundingClientRect() : null;
      const hb = hdr ? hdr.getBoundingClientRect().bottom : 0;
      return {
        final: location.pathname + location.search + location.hash,
        exists: Boolean(t),
        top: b ? Math.round(b.top) : null,
        headerBottom: Math.round(hb),
        inView: Boolean(b && b.top >= hb - 2 && b.top < innerHeight * 0.6),
        lang: document.documentElement.lang,
      };
    });
    return { url, status: o.status, ...r, quiet, waited };
  } finally {
    await o.close();
  }
}

/**
 * Waits until the page has stopped changing, polling every `poll` ms for at most `cap` ms. Quiet means:
 * - `router` (pass it when the page hydrated): the router's first effect has run, so history.state carries
 *   its key (src/router). React runs child effects first, so App's alias effect (src/App.jsx) and the
 *   pages' first requests (useStore) have started by then;
 * - <html> has no aria-busy: the router is not loading another page's code and words;
 * - with `network` (the default): no request of the page is in flight (openPage() counts them), and none
 *   started or ended for `idleMs`;
 * - the address has not changed for `steadyMs`.
 * Returns { quiet, waited }: quiet is false when the cap ran out, and the caller then reads the page as it is.
 */
export async function waitForQuiet(page, { router = false, network = true, idleMs = 0, steadyMs = 250, cap = 5000, poll = 25 } = {}) {
  const net = network ? netOf.get(page) : null;
  const t0 = Date.now();
  let sig = null;
  let since = t0;
  for (;;) {
    const s = await page.evaluate(() => ({
      busy: document.documentElement.hasAttribute('aria-busy'),
      at: location.href,
      router: Boolean(window.history.state && typeof window.history.state.key === 'string'),
    })).catch(() => null); // the document is being replaced: not quiet yet
    const now = Date.now();
    const calm = Boolean(s) && !s.busy && (!router || s.router) && (!net || net.inflight.size === 0);
    const key = calm ? s.at : null;
    if (!calm || key !== sig) { sig = key; since = now; }
    if (calm && now - since >= steadyMs && (!net || now - net.at >= idleMs)) return { quiet: true, waited: now - t0 };
    if (now - t0 >= cap) return { quiet: false, waited: now - t0 };
    await new Promise((r) => { setTimeout(r, poll); });
  }
}

/**
 * After load: waits for hydration (when the page has an app script), the fonts and a short pause for effects.
 * Returns { hydrated } (null for a page without an app script, such as the 404).
 */
export async function settle(page, { pause = 150, hydrationTimeout = 6000 } = {}) {
  const app = await hasAppScript(page);
  const hydrated = app ? await waitForHydration(page, hydrationTimeout) : null;
  await page.evaluate(() => (document.fonts ? document.fonts.ready.then(() => true) : true)).catch(() => {});
  if (pause) await page.waitForTimeout(pause);
  return { hydrated };
}

/** Scrolls to the bottom in steps (so reveal and lazy images run), then back to the top. */
export async function scrollThrough(page, { stepRatio = 0.8, pause = 120 } = {}) {
  await page.evaluate(async ({ stepRatio, pause }) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = Math.max(200, Math.floor(window.innerHeight * stepRatio));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await wait(pause);
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await wait(pause);
    window.scrollTo(0, 0);
    await wait(pause);
  }, { stepRatio, pause });
}

/** The CSP violations the init-script listener recorded. */
export const cspViolations = (page) => page.evaluate(() => window.__qaCsp || []).catch(() => []);

// Helpers available as `qa` inside evalWith(). Plain ES2020, no imports.
export const HELPERS = String.raw`
const __qa = (() => {
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const desc = (el) => {
    if (!el || el.nodeType !== 1) return String(el);
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3) : [];
    if (cls.length) s += '.' + cls.join('.');
    return s;
  };
  const path = (el) => {
    const parts = [];
    for (let e = el; e && e.nodeType === 1 && parts.length < 4; e = e.parentElement) {
      parts.unshift(desc(e));
      if (e.id) break;
    }
    return parts.join(' > ');
  };
  const excerpt = (el, n = 60) => norm(el && el.textContent).slice(0, n);
  const isHiddenByClip = (el, cs) => {
    cs = cs || getComputedStyle(el);
    if (cs.clip && /rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/.test(cs.clip)) return true;
    if (cs.clipPath && /inset\(50%/.test(cs.clipPath)) return true;
    const r = el.getBoundingClientRect();
    return cs.position === 'absolute' && r.width <= 1 && r.height <= 1 && (cs.overflow === 'hidden' || cs.overflow === 'clip');
  };
  /** True when el, or an ancestor within 4 levels, is visually hidden (the .u-sr pattern). */
  const visuallyHidden = (el) => {
    for (let e = el, i = 0; e && e.nodeType === 1 && i < 5; e = e.parentElement, i += 1) if (isHiddenByClip(e)) return true;
    return false;
  };
  const rendered = (el) => {
    if (!el || el.nodeType !== 1) return false;
    if (!el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.visibility !== 'collapse';
  };
  /** The text a sighted visitor sees inside el (visually hidden and invisible text left out). */
  const visibleText = (el) => {
    let out = '';
    const walk = (n) => {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) {
          const p = c.parentElement;
          if (p && rendered(p) && !visuallyHidden(p) && Number(getComputedStyle(p).opacity) > 0.01) out += c.textContent;
        } else if (c.nodeType === 1) {
          const cs = getComputedStyle(c);
          if (cs.display === 'none') continue;
          const block = !/^inline/.test(cs.display);
          if (block) out += ' ';
          walk(c);
          if (block) out += ' ';
        }
      }
    };
    walk(el);
    return norm(out);
  };
  const textFor = (node) => {
    let out = '';
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { out += c.textContent; continue; }
      if (c.nodeType !== 1 || c.getAttribute('aria-hidden') === 'true') continue;
      const cs = getComputedStyle(c);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const block = !/^inline/.test(cs.display);
      if (block) out += ' ';
      if (c.tagName === 'IMG') out += ' ' + (c.getAttribute('alt') || '') + ' ';
      else if (c.getAttribute('aria-label')) out += ' ' + c.getAttribute('aria-label') + ' ';
      else out += textFor(c);
      if (block) out += ' ';
    }
    return out;
  };
  /** An accessible name, close enough to accname 1.2 for links, buttons and form controls. */
  const accName = (el) => {
    const by = el.getAttribute('aria-labelledby');
    if (by) {
      const t = by.split(/\s+/).map((id) => document.getElementById(id)).filter(Boolean).map((n) => n.textContent).join(' ');
      if (norm(t)) return norm(t);
    }
    if (norm(el.getAttribute('aria-label'))) return norm(el.getAttribute('aria-label'));
    if (el.tagName === 'INPUT') {
      if (['submit', 'button', 'reset'].includes(el.type)) return norm(el.value);
      if (el.labels && el.labels[0]) return norm(textFor(el.labels[0]));
    }
    if (el.tagName === 'IMG') return norm(el.getAttribute('alt'));
    const t = norm(textFor(el));
    return t || norm(el.getAttribute('title'));
  };
  const parseColor = (s) => {
    s = String(s || '').trim();
    let m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
    if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]) };
    m = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\)$/.exec(s);
    if (m) return { r: +m[1] * 255, g: +m[2] * 255, b: +m[3] * 255, a: m[4] === undefined ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]) };
    if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    return null;
  };
  const lum = (c) => {
    const ch = [c.r, c.g, c.b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  /** The nearest opaque background colour behind el, or null when an image or gradient is in the way. */
  const background = (el) => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parseColor(cs.backgroundColor);
      if (c && c.a >= 0.95) return c;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const inViewport = (r) => r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  return { norm, desc, path, excerpt, visuallyHidden, rendered, visibleText, accName, parseColor, contrast, background, inViewport };
})();
`;

/** Runs fn(qa, arg) in the page, with the helpers above. fn must be self-contained (it is sent as text). */
export function evalWith(page, fn, arg = null) {
  return page.evaluate(`(() => {\n${HELPERS}\nreturn (${fn.toString()})(__qa, ${JSON.stringify(arg)});\n})()`);
}

/** Runs worker(item, index) over items, at most n at a time. Results keep the items' order. */
export async function pool(items, n, worker) {
  const results = new Array(items.length);
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const k = next;
      next += 1;
      results[k] = await worker(items[k], k);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(n, items.length)) }, lane));
  return results;
}

/** A file-name-safe slug for a site path: '/' -> 'home', '/ms/checkout/status' -> 'ms-checkout-status'. */
export const slugOf = (url) => (url === '/' ? 'home' : url.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/-+$/, '') || 'home');
