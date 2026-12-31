// Every page's frame (07 §3.2, §7.1): the skip link, the test-mode bar, the draft bar, the header,
// <main id="main">, the footer. The root element carries the page classes: site, p-<route id>, p-<scope> and
// the surface (stage or paper) under the header. Owner: the design-system builder (from Phase 4).
// - The test-mode bar (ruling C13; 02 §9.21) shows on preview and development builds only: testBar is a
//   build-time value, so the server HTML already holds it and it never shifts the layout.
// - The test-mode and draft bars are each a region named by their own sentence, so no content sits outside a
//   landmark (axe "region"); the sentence keeps role="note".
// - startView() (src/lib/view.js) watches what is in view for the header action (M5), the chapter name (M6)
//   and the next-action bar; startFocusClear() (src/lib/focusClear.js) keeps keyboard focus clear of the
//   sticky header and the phone bars (WCAG 2.4.11).
//
// After each navigation it sets the title and <html lang>, scrolls and moves focus (07 §3.2):
// - push or replace: to the fragment's target (focus on it, or on its first heading), else to the top
//   with focus on the H1;
// - Back and Forward: the stored scroll position, focus untouched;
// - a fragment link on the same page: scroll to the target, focus as above.
// It also runs reveal() for the new page (src/lib/reveal.js).
import { useEffect } from 'react';
import { useLocation } from '../router/index.jsx';
import { languages } from '../i18n/index.js';
import { isPublished, offerKey } from '../routes.js';
import { useWords, usePageWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { reveal } from '../lib/reveal.js';
import { testBar } from '../lib/env.js';
import { startView } from '../lib/view.js';
import { startFocusClear } from '../lib/focusClear.js';
import { Header } from './Header.jsx';
import { Footer } from './Footer.jsx';

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

function focusWithoutScroll(el) {
  if (!el) return;
  if (!el.matches(FOCUSABLE)) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}

function targetOf(hash) {
  if (!hash || hash === '#') return null;
  let id = hash.slice(1);
  try { id = decodeURIComponent(id); } catch { /* keep it as it is */ }
  return document.getElementById(id);
}

/** Scrolls to a fragment's target and focuses it, or the first heading inside it. */
function goToTarget(el) {
  el.scrollIntoView({ block: 'start' });
  focusWithoutScroll(el.matches(FOCUSABLE) || /^H[1-6]$/.test(el.tagName) ? el : el.querySelector('h1, h2, h3, h4, h5, h6') ?? el);
}

export function Layout({ children }) {
  const { route, lang, params } = usePage();
  const site = useWords('site');
  const meta = usePageWords().meta ?? {};
  const loc = useLocation();

  useEffect(() => startView(), []);
  useEffect(() => startFocusClear(), []);

  useEffect(() => {
    document.documentElement.lang = languages[lang].lang;
    if (meta.title) document.title = meta.title;
    const main = document.getElementById('main');
    const { action } = loc;
    if (action === 'pop') {
      window.scrollTo(0, loc.y ?? 0);
    } else if (action === 'push' || action === 'replace' || action === 'hash') {
      if (loc.scroll !== false) {
        const target = targetOf(loc.hash);
        if (target) goToTarget(target);
        else if (action !== 'hash') {
          window.scrollTo(0, 0);
          focusWithoutScroll(main?.querySelector('h1'));
        }
      }
    }
    // 'first' and 'native' (the skip link): the browser has already put the page where it belongs.
    return reveal(main ?? document);
  }, [loc.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Unpublished legal pages exist only outside production; they say so on every view.
  const draft = route.publishFlag
    ? !isPublished(route.publishFlag)
    : route.id === 'promotions' && !isPublished(offerKey(params.offer));

  // A scope named like its route (checkout) adds no second class.
  const cls = ['site', `p-${route.id}`, route.scope && route.scope !== route.id && `p-${route.scope}`, route.stage === 'black' ? 'stage' : 'paper']
    .filter(Boolean).join(' ');

  return (
    <div className={cls}>
      <a className="skip" href="#main">{site.chrome.skip}</a>
      {testBar ? (
        <div className="testbar raised" role="region" aria-labelledby="testbar-test">
          <span className="dot dot--warn" aria-hidden="true" />
          <span id="testbar-test" role="note">{site.bars.test}</span>
        </div>
      ) : null}
      {draft ? (
        <div className="testbar raised" role="region" aria-labelledby="testbar-draft">
          <span className="dot dot--warn" aria-hidden="true" />
          <span id="testbar-draft" role="note">{site.bars.draft}</span>
        </div>
      ) : null}
      <Header />
      <main id="main">{children}</main>
      <Footer />
    </div>
  );
}
