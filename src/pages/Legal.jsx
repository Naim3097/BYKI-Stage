// Legal pages: /privacy, /warranty, /accessibility, /terms, /shipping, /returns and /promotions/:offer, in
// English and under /ms (03 §1.1 rows 11 to 17; 03b §7). Owner: the legal builder. "The paper" (02 §12.2):
// nothing moves; an "On this page" list, sticky beside the text from 1024 px; the change log last; printed,
// the page keeps only its head and text (utilities.css hides the header, bars and footer groups).
//
// route.legal names the page; for promotions, offerKey(params.offer) from src/routes.js gives its registry
// key. The text is Markdown in content/legal/<lang>/<key>.md, compiled by tools/vite/legal.mjs to
// { html, headings } with escaped text and a fixed set of tags, so it is rendered as HTML here (the one
// page check_code allows to). Version, dates, publish flag and change log come from content/legal/registry.js.
//
// Loading the text (request legal-001). This module has no top-level await: in a page module, one splits
// the shared entry chunk and every page pays for it (requests home-003 and compatibility-007).
// - On the server and in the prerender, every text is part of the server bundle and is read as the page
//   renders. The browser build drops that copy: there each text is its own chunk, so a page carries only
//   its own.
// - In the browser, the text of the address being opened starts loading with this module. The "On this
//   page" list and the text sit in a Suspense boundary: if the text is not in when the page hydrates
//   (usually it is), React keeps the prerendered HTML there and hydrates it once the text is in, so nothing
//   renders that differs from the server's. If the text cannot load, that part stays as prerendered.
//   One gap remains until request legal-001 loads the text before hydration: a fragment link followed in
//   that moment (the skip link, "On this page") changes the location before the boundary has hydrated,
//   so React logs error 421 and renders the boundary afresh; the page then goes back to a fragment in the
//   text.
// - When a link to a legal page is hovered or focused, that page's text loads (as the router warms pages);
//   a link inside the text loads the next page's text before it navigates.
// - Otherwise (a footer link followed at once), the head shows at once and the text a moment later, in a
//   boundary of its own; then the page does what Layout did before the text was there (the fragment, or
//   the scroll position on Back).
import { Suspense, useEffect, useRef } from 'react';
import '../styles/pages/legal.css';
import { PageHead } from '../components/Sections.jsx';
import { OnThisPage } from '../components/Chapters.jsx';
import { Text, fill } from '../components/Text.jsx';
import { navigate, useLocation, parseSiteHref } from '../router/index.jsx';
import { usePage } from '../lib/page.js';
import { useWords, usePageWords } from '../content/index.js';
import { load, read, has } from '../lib/modules.js';
import { legal, match, offerKey, isPublished } from '../routes.js';

const texts = import.meta.glob('../../content/legal/*/*.md');
// The server's copy of every text. In the browser build import.meta.env.SSR is false, so it is dropped.
const serverTexts = import.meta.env.SSR
  ? import.meta.glob('../../content/legal/*/*.md', { eager: true, import: 'default' })
  : null;

// On the dev server an edited text re-runs this module; a fresh key makes it load the new text.
const GEN = import.meta.env.DEV ? `${Date.now().toString(36)}:` : '';
const cacheKey = (lang, key) => `legal:${GEN}${lang}/${key}`;
const fileName = (lang, key) => `../../content/legal/${lang}/${key}.md`;
const fileOf = (lang, key) => (key ? texts[fileName(lang, key)] : undefined);

/** The registry key of the page a route shows: 'privacy', or 'promotion_launch' for /promotions/launch. */
function keyOf(route, params) {
  if (!route?.legal) return null;
  if (route.legal === 'promotion') return offerKey(params?.offer) ?? null;
  return route.legal;
}

/** Loads one text. Resolves to { html, headings }, or null when there is no such text. */
function loadText(lang, key) {
  const file = fileOf(lang, key);
  return file ? load(cacheKey(lang, key), file) : Promise.resolve(null);
}

/** Loads the text of the legal page at a site path, if it is one. */
function loadFor(pathname) {
  const { lang, route, params } = match(pathname);
  return loadText(lang, keyOf(route, params));
}

function warmFrom(e) {
  const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
  const p = a ? parseSiteHref(a.getAttribute('href')) : null;
  if (p) loadFor(p.pathname).catch(() => {});
}

/**
 * A page's text as it renders: { html, headings }, or null when there is none. In the browser, a text that
 * is not in yet suspends the render until it is. If it cannot load (for example a chunk from an older
 * deployment), a page opened at this address keeps its prerendered text as it is, and after an in-app
 * navigation the page loads normally.
 */
function readText(lang, key, opened) {
  if (!key) return null;
  if (serverTexts) return serverTexts[fileName(lang, key)] ?? null;
  const file = fileOf(lang, key);
  if (!file) return null;
  const k = cacheKey(lang, key);
  if (has(k)) return read(k);
  throw load(k, file).then(
    () => undefined,
    () => {
      if (!opened) window.location.reload();
      return new Promise(() => {}); // never settles, so React does not render this again
    },
  );
}

/** "30 December 2026" from '2026-12-30', with the month names from the words (the same on server and browser). */
function formatDate(iso, months) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  const month = m ? months?.[Number(m[2]) - 1] : null;
  return month ? `${Number(m[3])} ${month} ${m[1]}` : null;
}

/** The element a fragment names, or null. */
function targetOf(hash) {
  let id = hash.slice(1);
  try { id = decodeURIComponent(id); } catch { /* keep it as it is */ }
  return id ? document.getElementById(id) : null;
}

/** Scrolls to a fragment's target and focuses it, as Layout does after a navigation. */
function goTo(el) {
  const focusable = /^H[1-6]$/.test(el.tagName) ? el : el.querySelector('h2, h3') ?? el;
  el.scrollIntoView({ block: 'start' });
  if (!focusable.hasAttribute('tabindex')) focusable.setAttribute('tabindex', '-1');
  focusable.focus({ preventScroll: true });
}

if (!import.meta.env.SSR && typeof window !== 'undefined') {
  loadFor(window.location.pathname).catch(() => {});
  document.addEventListener('pointerover', warmFrom, { passive: true });
  document.addEventListener('focusin', warmFrom);
}

/** Shown while a text loads after an in-app navigation (hydration keeps the prerendered text instead). */
function Waiting({ label, onShow }) {
  useEffect(() => { onShow(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="doc__body">
      <p className="legal__wait" aria-busy="true">{label}</p>
    </div>
  );
}

/** The "On this page" list, the text and its change log: they wait for the text together. */
function Body({ lang, textKey, entry, waited }) {
  const site = useWords('site');
  const w = useWords('legal');
  const loc = useLocation();
  const text = readText(lang, textKey, loc.action === 'first');
  const html = text?.html || '';

  // After a wait (the text was not there when the address was shown), do now what Layout did then: Back
  // restores the scroll position; a navigation goes to the fragment; and a fragment link followed while
  // the text was hydrating (see the top of this file) goes back to its target in the text.
  useEffect(() => {
    if (waited.current === loc.key) {
      const target = loc.hash ? targetOf(loc.hash) : null;
      if (loc.action === 'pop') window.scrollTo(0, loc.y ?? 0);
      else if (target && loc.scroll !== false && (loc.action === 'push' || loc.action === 'replace')) goTo(target);
      else if (target && (loc.action === 'hash' || loc.action === 'native') && target.closest('.legal__text')) goTo(target);
    }
    waited.current = null;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // A link inside the text: load the next page's text, then navigate inside the app.
  const onTextClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (!a || !e.currentTarget.contains(a)) return;
    const href = a.getAttribute('href');
    const p = parseSiteHref(href);
    if (!p) return; // an https link opens as usual
    e.preventDefault();
    loadFor(p.pathname).catch(() => null).then(() => navigate(href));
  };

  const items = (text?.headings ?? []).filter((h) => h.level === 2).map((h) => ({ id: h.id, label: h.text }));
  if (html && entry) items.push({ id: 'changes', label: w.changes.h });

  return (
    <>
      {html ? <OnThisPage className="doc__nav" items={items} label={site.chrome.onThisPage} /> : null}
      <div className="doc__body">
        {!html ? <p className="legal__wait">{w.missing}</p> : null}
        {html ? <div className="legal__text" onClick={onTextClick} dangerouslySetInnerHTML={{ __html: html }} /> : null}
        {html && entry ? (
          <section className="legal__changes" aria-labelledby="changes">
            <h2 id="changes">{w.changes.h}</h2>
            <p>{w.changes.lead}</p>
            {entry.changes?.length ? (
              <ul className="legal__log" role="list">
                {entry.changes.map((c) => (
                  <li className="legal__entry" key={`${c.version}-${c.date}`}>
                    <p className="legal__when">{fill(w.changes.entry, { version: c.version, date: formatDate(c.date, w.months) })}</p>
                    {c.summary?.[lang] ? <p>{c.summary[lang]}</p> : null}
                  </li>
                ))}
              </ul>
            ) : <p>{w.changes.none}</p>}
          </section>
        ) : null}
      </div>
    </>
  );
}

export default function Legal() {
  const { route, lang, params } = usePage();
  const site = useWords('site');
  const pw = usePageWords();
  const w = useWords('legal');
  const loc = useLocation();
  const waited = useRef(null);

  const key = keyOf(route, params);
  const entry = key ? legal[key] : null;

  const head = route.legal === 'promotion'
    ? pw.offers?.[params.offer] ?? { h: site.pages.promotions }
    : pw.head ?? { h: site.pages[route.id] };

  // The version line (03b §7.0): "Version 0.1 · Updated 30 December 2026" until the owner approves the
  // text and sets its date, then "Version 1.0 · In force from 1 January 2027".
  const inForce = entry?.approval === 'approved' ? formatDate(entry.effective, w.months) : null;
  const updated = formatDate(entry?.changes?.[0]?.date, w.months);
  const when = inForce ? fill(w.inForce, { date: inForce }) : updated ? fill(w.updated, { date: updated }) : null;
  const version = entry?.version ? fill(w.version, { version: entry.version }) : null;
  const versionLine = [version, when].filter(Boolean).join(' · ');

  // Drafts say so on screen (Layout's draft bar) and on paper (this line, shown only in print).
  const draft = !isPublished(key);

  // One boundary per text: another page's text waits in a fresh one. waited notes the address that waited.
  const showWaiting = () => { waited.current = loc.key; };

  return (
    <div className="doc wrap">
      <PageHead className="doc__head" titleClassName="t-page" title={head.h} lead={head.lead ? <Text text={head.lead} /> : null}>
        {versionLine ? <p className="legal__version t-note">{versionLine}</p> : null}
        {draft ? <p className="legal__draft">{site.bars.draft}</p> : null}
      </PageHead>
      <Suspense key={`${lang}/${key}`} fallback={<Waiting label={w.loading} onShow={showWaiting} />}>
        <Body lang={lang} textKey={key} entry={entry} waited={waited} />
      </Suspense>
    </div>
  );
}
