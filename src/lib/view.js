// What is in view (02 §9.1, §9.11, §10.1 M5 and M6). Owner: the design-system builder.
// One IntersectionObserver for the whole document decides, after hydration:
//   primaryIn   a primary action ([data-primary], [data-yield] that is not yielding) or a lit phrase (.lit)
//               is in view: the header action stays an outline (M5, one green per view, must-fix 2);
//   asideIn     a page primary (outside a sheet) or a [data-aside] block (the footer, #order, the demo phone)
//               is in view: the next-action bar steps aside;
//   heroGone    the page's hero (.hero, else [data-hero], else the H1) has left the view: the bar may show and
//               /adapter's header shows the chapter name (M6);
//   yielding    [data-yield] buttons that follow an earlier primary in view render as secondary (02 §12.3);
//   chapter     the current chapter: the last registered chapter whose top has passed 40% of the viewport.
// "In view" excludes the strip under the sticky header (rootMargin), as the key screens measure it.
// The server render and the first client render see the neutral state (07 §4.8): nothing in view, no bar.
// Pages never import this file directly: they use <Button yieldTo>, <NextBar>, <Chapters> and the header.
import { useSyncExternalStore } from 'react';

const WATCH = '[data-primary], [data-yield], .lit, [data-aside]';
const IGNORE = '.hdr, .nextbar, .paybar';  // chrome never counts: the header action, the bars themselves
const NO_CHAPTERS = Object.freeze([]);

const NEUTRAL = Object.freeze({
  ready: false,        // true once the observers have reported
  primaryIn: false,
  asideIn: false,
  heroGone: false,
  phone: false,        // below 1024 px, where the bars and the chapter name live
  sheet: null,         // id of the open sheet ('menu', 'chapters') or null
  bar: false,          // the next-action bar is showing
  barPrimary: false,   // and it holds a primary (green) action
  yielding: new Set(),
  chapters: NO_CHAPTERS,
  chapterWords: null,  // { label, button } from <Chapters>, until site words carry them
  chapter: null,
});

let state = NEUTRAL;
const listeners = new Set();

function set(patch) {
  let changed = false;
  for (const k of Object.keys(patch)) {
    if (state[k] !== patch[k]) { changed = true; break; }
  }
  if (!changed) return;
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Reads one value of the view state and re-renders when it changes. `pick` must return a primitive or a
 * stable reference (a boolean, an id, the chapters array), never a new object.
 */
export function useViewValue(pick) {
  return useSyncExternalStore(subscribe, () => pick(state), () => pick(NEUTRAL));
}

/** The current state, for code outside React (tests, the harness). */
export const viewState = () => state;

/** A sheet opened or closed (the header calls this): the next-action bar steps aside while one is open. */
export function setSheet(id) {
  set({ sheet: id ?? null });
}

/** The next-action bar reports whether it shows and whether it holds a primary (the header then stays an outline). */
export function setBar(bar, barPrimary) {
  set({ bar: Boolean(bar), barPrimary: Boolean(bar && barPrimary) });
}

/**
 * <Chapters> registers the page's chapters ([{ id, label, short }]) and their words ({ label, button });
 * an empty list removes them.
 */
export function setChapters(items, words = null) {
  const list = items && items.length ? items : NO_CHAPTERS;
  set({
    chapters: list,
    chapterWords: list.length ? words : null,
    chapter: list.length ? (state.chapters === list ? state.chapter : list[0].id) : null,
  });
  pickChapterSoon();
}

/* ------------------------------------------------------------------ the chapter (M6) */
let chapterFrame = 0;

function pickChapter() {
  chapterFrame = 0;
  const list = state.chapters;
  if (!list.length) return;
  const line = window.innerHeight * 0.4;
  let pick = list[0].id;
  for (const c of list) {
    const el = document.getElementById(c.id);
    if (el && !el.hidden && el.getClientRects().length && el.getBoundingClientRect().top <= line) pick = c.id;
  }
  set({ chapter: pick });
}

function pickChapterSoon() {
  if (typeof window === 'undefined' || chapterFrame) return;
  chapterFrame = window.requestAnimationFrame(pickChapter);
}

/* ------------------------------------------------------------------ the observers */
let started = 0;
let stopAll = null;

const shown = (el) => el.isConnected && el.getClientRects().length > 0;
const byDocumentOrder = (a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

/**
 * Starts watching (Layout calls it once after hydration). Content that changes later (a page navigation,
 * the buy module after /api/store answers) is picked up by a MutationObserver. Returns a stop function.
 */
export function startView() {
  if (typeof window === 'undefined') return () => {};
  started += 1;
  if (started > 1) return () => { started -= 1; };
  if (!('IntersectionObserver' in window)) {
    set({ ready: true, heroGone: true, phone: !window.matchMedia('(min-width: 64rem)').matches });
    return () => { started -= 1; };
  }

  const desktop = window.matchMedia('(min-width: 64rem)');
  const seen = new Set();
  let watched = [];
  let heroEl = null;
  let heroIn = true;
  let io = null;
  let heroIo = null;
  let frame = 0;
  let margin = '';

  const compute = () => {
    frame = 0;
    const inView = [...seen].filter((el) => shown(el) && !el.closest(IGNORE)).sort(byDocumentOrder);
    const yielding = new Set();
    let earlier = false;
    let primaryIn = false;
    let asideIn = false;
    for (const el of inView) {
      const inSheet = Boolean(el.closest('.sheet'));
      if (el.hasAttribute('data-yield') && !inSheet) {
        if (earlier) yielding.add(el);
        else { earlier = true; primaryIn = true; asideIn = true; }
        continue;
      }
      if (el.hasAttribute('data-primary')) {
        primaryIn = true;
        if (!inSheet) { earlier = true; asideIn = true; }
      } else if (el.classList.contains('lit')) {
        primaryIn = true;
      }
      if (el.hasAttribute('data-aside')) asideIn = true;
    }
    const same = yielding.size === state.yielding.size && [...yielding].every((el) => state.yielding.has(el));
    set({
      ready: true,
      primaryIn,
      asideIn,
      heroGone: !heroEl || !heroIn,
      phone: !desktop.matches,
      yielding: same ? state.yielding : yielding,
    });
  };
  const soon = () => { if (!frame) frame = window.requestAnimationFrame(compute); };

  const findHero = () => document.querySelector('#main .hero, #main [data-hero]') ?? document.querySelector('#main h1');

  const observe = () => {
    io?.disconnect();
    heroIo?.disconnect();
    seen.clear();
    const hdr = document.querySelector('.hdr');
    margin = `-${hdr ? hdr.offsetHeight : 0}px 0px 0px 0px`;
    io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        // An action counts once half of it shows below the header (request commerce-ui-006, as the QA shots
        // check, adapter-003); a [data-aside] block or a lit phrase counts as soon as any of it shows.
        const action = e.target.matches('[data-primary], [data-yield]');
        if (e.isIntersecting && (!action || e.intersectionRatio >= 0.5)) seen.add(e.target); else seen.delete(e.target);
      }
      soon();
    }, { rootMargin: margin, threshold: [0, 0.5] });
    watched = Array.from(document.querySelectorAll(WATCH));
    watched.forEach((el) => io.observe(el));
    heroEl = findHero();
    heroIn = true;
    if (heroEl) {
      heroIo = new IntersectionObserver((entries) => {
        heroIn = entries[entries.length - 1].isIntersecting;
        soon();
      }, { rootMargin: margin });
      heroIo.observe(heroEl);
    }
    soon();
  };

  // Re-observe only when the set of watched elements or the hero changed; attribute changes that only
  // show or hide an element are reported by the observer itself.
  let mutationFrame = 0;
  const recheck = () => {
    mutationFrame = 0;
    const now = Array.from(document.querySelectorAll(WATCH));
    const sameList = now.length === watched.length && now.every((el, i) => el === watched[i]);
    if (!sameList || findHero() !== heroEl) observe();
    else soon();
    pickChapterSoon();
  };
  const mo = new MutationObserver(() => {
    if (!mutationFrame) mutationFrame = window.requestAnimationFrame(recheck);
  });
  mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-primary', 'data-yield', 'data-aside', 'hidden', 'class'] });

  const onWidth = () => {
    const hdr = document.querySelector('.hdr');
    if (`-${hdr ? hdr.offsetHeight : 0}px 0px 0px 0px` !== margin) observe();
    else soon();
  };
  desktop.addEventListener('change', onWidth);
  const onScroll = () => pickChapterSoon();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  observe();
  pickChapterSoon();

  stopAll = () => {
    io?.disconnect();
    heroIo?.disconnect();
    mo.disconnect();
    desktop.removeEventListener('change', onWidth);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    if (frame) window.cancelAnimationFrame(frame);
    if (mutationFrame) window.cancelAnimationFrame(mutationFrame);
    state = { ...NEUTRAL, chapters: state.chapters, chapterWords: state.chapterWords, chapter: state.chapter, sheet: state.sheet };
    listeners.forEach((fn) => fn());
  };
  return () => {
    started -= 1;
    if (started === 0 && stopAll) { stopAll(); stopAll = null; }
  };
}
