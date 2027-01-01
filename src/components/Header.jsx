// The header (03 §2.1 to §2.4, §2.6, §2.9; 02 §9.1 to §9.3; final direction home.html and product.html).
// Owner: the design-system builder. Stage black on every page; it never hides on scroll.
// - Full chrome: logo, five links (four while the Demo page's switch is off), the language switch, the one action,
//   and Menu below 1024 px.
// - Minimal chrome (checkout and status, 03 §2.9): logo, "Back to BYKI OBD" and the language switch.
// - The action is "Check compatibility" while the build's commerce hint is closed, "Buy BYKI OBD" ("Buy"
//   below 600 px) when it is open. It is an outline, and turns green (hdr--lit, M5, instant) only while no
//   primary action, lit phrase or green next-action bar is in view (src/lib/view.js). On routes with
//   quietAction (/demo, request demo-002) it stays an outline on every view.
// - Chapter mode (M6): on a page that renders <Chapters> (/adapter), once the hero has left the view, phones
//   and tablets show the current chapter's name as a button that opens the chapter list (#chapters).
// - Over the hero (visual pass, 31 December; HOME's request H-R1): on Home (OVER_HERO), whose hero is pulled up
//   under the header by home.css, the header wears the hero's light (hdr--over: the page's --hdr-over behind it,
//   ink words and the one-colour ink logo) until the hero has left the view below it (view.js heroGone), then
//   its normal look; the normal look also while a sheet is open (the sheet is dark). The server render and the
//   first client render see heroGone false, so the page is drawn over the hero from the first paint. hdr--hero
//   marks the page for the fade between the two (chrome.css).
// - Without script, Menu is a link to the footer; after hydration it is a button that opens the menu sheet.
// - Ruling C12: the visible "BM" or "EN" stays in the language link's accessible name, followed by a hidden
//   " (Bahasa Malaysia)" or " (English)"; from 1024 px the full name shows instead.
import { useCallback, useEffect, useRef, useState } from 'react';
import logo from '../assets/brand/byki-logo-reversed.svg';
import { Link, LanguageLink, useLocation } from '../router/index.jsx';
import { languages, otherLang } from '../i18n/index.js';
import { navigation, routeById } from '../routes.js';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { useStoreOpen } from '../commerce/open.js';
import { useViewValue, setSheet } from '../lib/view.js';
import { Menu } from './Menu.jsx';
import { Sheet, SheetClose } from './Sheet.jsx';

/**
 * The state action (03 §1.3; ruling C29; request commerce-ui-003, part 2): "Buy BYKI OBD" while ordering is open,
 * else "Check compatibility". useStoreOpen() is true while the order form is open (src/commerce/ordering.js), and
 * "Buy BYKI OBD" then opens the order form itself (R3, the owner's item 5: the header, the hero buttons and the
 * next-action bars all lead to /order in one step).
 */
export function useAction() {
  const site = useWords('site');
  const open = useStoreOpen();
  return open
    ? { to: '/order', label: site.actions.buy, short: site.actions.buyShort, open: true }
    : { to: '/compatibility', label: site.actions.compatibility, short: null, open: false };
}

/** Routes whose hero sits under the header and sets --hdr-over (HOME's request H-R1): Home only. */
const OVER_HERO = new Set(['home']);

/** The words of the chapter button and list: site words once they exist, else what <Chapters> passed. */
function useChapterWords() {
  const site = useWords('site');
  const given = useViewValue((s) => s.chapterWords);
  return {
    label: site.chrome.chapters ?? given?.label ?? null,
    button: site.chrome.chapter ?? given?.button ?? null,
  };
}

/**
 * The menu button's mark (the owner, 1 January 2027: "a minimalist hamburger-style menu"): two lines that turn
 * into a cross while the menu is open (chrome.css, from aria-expanded). The words stay for screen readers.
 */
function Burger() {
  return (
    <span className="hdr__burger" aria-hidden="true">
      <span />
      <span />
    </span>
  );
}

export function Header() {
  const { route, lang, path } = usePage();
  const site = useWords('site');
  const action = useAction();
  const hydrated = useHydrated();
  const loc = useLocation();
  const minimal = route.chrome === 'minimal';
  const [sheet, setSheetState] = useState(null); // 'menu', 'chapters' or null
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef(null);
  const chapButton = useRef(null);
  const other = otherLang(lang);

  const lit = useViewValue((s) => s.ready && !s.primaryIn && !(s.bar && s.barPrimary));
  const heroGone = useViewValue((s) => s.heroGone);
  const chapters = useViewValue((s) => s.chapters);
  const chapterId = useViewValue((s) => s.chapter);
  const words = useChapterWords();
  const chapMode = hydrated && !minimal && chapters.length > 0 && heroGone;
  const current = chapters.find((c) => c.id === chapterId) ?? chapters[0];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // The next-action bar steps aside while a sheet is open.
  useEffect(() => { setSheet(sheet); }, [sheet]);
  useEffect(() => () => setSheet(null), []);
  // A navigation closes the sheets; so does losing the chapter list.
  useEffect(() => { setSheetState(null); }, [loc.pathname]);
  useEffect(() => {
    if (!chapMode) setSheetState((s) => (s === 'chapters' ? null : s));
  }, [chapMode]);

  const close = useCallback(() => setSheetState(null), []);
  const toggle = (id) => setSheetState((s) => (s === id ? null : id));

  // Over the hero until it has left the view, and never while a sheet is open (chrome.css).
  const hero = !minimal && OVER_HERO.has(route.id);
  const over = hero && !heroGone && sheet === null;

  const cls = [
    'hdr', 'stage',
    minimal && 'hdr--checkout',
    scrolled && 'is-scrolled',
    hero && 'hdr--hero',
    over && 'hdr--over',
    !minimal && hydrated && lit && !route.quietAction && 'hdr--lit',
    chapMode && 'hdr--chap',
  ].filter(Boolean).join(' ');

  // "Buy" on phones, "Buy BYKI OBD" from 600 px; the long words stay in the accessible name.
  const more = action.short && action.label.startsWith(action.short) ? action.label.slice(action.short.length) : null;

  let chapName = null;
  if (chapMode && current) {
    if (!words.button && import.meta.env?.DEV) console.warn('<Chapters>: pass words={{ label, button }} until site words have chrome.chapters and chrome.chapter');
    chapName = words.button ? words.button.replace('{name}', current.label) : current.label;
  }

  return (
    <>
      <header className={cls}>
        <div className="hdr__in">
          <Link className="hdr__logo" to="/" aria-label={site.chrome.home}>
            <img src={logo} alt="BYKI" width="584" height="148" />
          </Link>
          {chapMode && current ? (
            <button
              ref={chapButton}
              className="hdr__chap"
              type="button"
              aria-label={chapName}
              aria-expanded={sheet === 'chapters'}
              aria-controls="chapters"
              onClick={() => toggle('chapters')}
            >
              <span className="hdr__chap-now">{current.short ?? current.label}</span>
            </button>
          ) : null}
          {minimal ? (
            <Link className="hdr__back" to="/adapter">{site.actions.back}</Link>
          ) : (
            <nav className="hdr__nav" aria-label={site.chrome.nav}>
              {/* Only routes of this build: the Demo page drops out while its switch is off (src/lib/demo.js). */}
              {navigation.header.filter((id) => routeById(id)).map((id) => (
                <Link
                  key={id}
                  className="hdr__link"
                  to={id === 'home' ? '/' : `/${id}`}
                  data-label={site.pages[id]}
                  aria-current={route.id === id ? 'page' : undefined}
                >
                  {site.pages[id]}
                </Link>
              ))}
            </nav>
          )}
          <LanguageLink className="hdr__lang" lang={other}>
            <span className="hdr__lang-short">{languages[other].short}</span>
            <span className="u-sr hdr__lang-short">{` (${languages[other].name})`}</span>
            <span className="hdr__lang-long">{languages[other].name}</span>
          </LanguageLink>
          {minimal ? null : (
            <>
              <Link className={`btn btn--secondary btn--sm hdr__act${action.open ? ' hdr__act--open' : ''}`} to={action.to}>
                {more ? (
                  <span><span>{action.short}</span><span className="hdr__act-more">{more}</span></span>
                ) : action.label}
              </Link>
              {hydrated ? (
                <button
                  ref={menuButton}
                  className="hdr__menu"
                  type="button"
                  aria-expanded={sheet === 'menu'}
                  aria-controls="menu"
                  onClick={() => toggle('menu')}
                >
                  <Burger />
                  <span className="u-sr">{sheet === 'menu' ? site.chrome.close : site.chrome.menu}</span>
                </button>
              ) : (
                <a className="hdr__menu" href="#footer"><Burger /><span className="u-sr">{site.chrome.menu}</span></a>
              )}
            </>
          )}
        </div>
      </header>
      {!minimal && hydrated ? <Menu open={sheet === 'menu'} onClose={close} opener={menuButton} action={action} /> : null}
      {chapMode ? (
        <Sheet id="chapters" open={sheet === 'chapters'} onClose={close} opener={chapButton} label={words.label ?? undefined}>
          <ul className="sheet__main" role="list">
            {chapters.map((c) => (
              <li key={c.id}>
                <Link
                  className="sheet__link"
                  to={`${path}#${c.id}`}
                  aria-current={c.id === current?.id ? 'location' : undefined}
                  onClick={close}
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="sheet__foot sheet__foot--end">
            <SheetClose onClose={close} opener={chapButton}>{site.chrome.close}</SheetClose>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
