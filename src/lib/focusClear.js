// Focus Not Obscured (WCAG 2.4.11). Owner: the design-system builder.
// The header is sticky, the desktop chapter row sticks under it, and the phone bars are fixed to the bottom.
// Browsers count an element under them as "in view", so tabbing to it does not scroll, even with
// scroll-padding (base.css). After the browser's own focus scroll, this moves the page by the overlap, at once
// (no motion), so the focused element sits clear of them. Keyboard focus only (:focus-visible): a tap never
// moves the page, except into a text field, which then stays clear of the bar while it is typed in.
// Layout starts it once; it ignores focus inside the header, a sheet or a bar.

const SKIP = '.hdr, .sheet, .nextbar, .paybar, .skip, .chapbar';
const GAP = 12;

/** The bottom edge of what covers the top of the view: the header, and the chapter row when it sticks. */
function coveredTop() {
  let edge = 0;
  for (const el of document.querySelectorAll('.hdr, .chapbar')) {
    const cs = getComputedStyle(el);
    if (cs.position !== 'sticky' && cs.position !== 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (r.height && r.top <= edge + 1) edge = Math.max(edge, r.bottom);
  }
  return edge;
}

/** The top edge of what covers the bottom of the view: a phone bar that shows. */
function coveredBottom() {
  let edge = window.innerHeight;
  for (const el of document.querySelectorAll('.nextbar:not([hidden]), .paybar:not([hidden])')) {
    const r = el.getBoundingClientRect();
    if (r.height) edge = Math.min(edge, r.top);
  }
  return edge;
}

function keyboardFocus(el) {
  try { return el.matches(':focus-visible'); } catch { return true; }
}

function clear(el) {
  if (document.activeElement !== el) return;
  const r = el.getBoundingClientRect();
  if (!r.height || r.bottom < 0 || r.top > window.innerHeight) return;
  const top = coveredTop();
  const bottom = coveredBottom();
  if (r.bottom - r.top > bottom - top - 2 * GAP) return; // taller than the clear space: leave it
  if (r.top < top + GAP) window.scrollBy(0, r.top - top - GAP);
  else if (r.bottom > bottom - GAP) window.scrollBy(0, r.bottom - bottom + GAP);
}

let users = 0;
let stop = null;

/** Starts the focus clearing (once for any number of callers). Returns the stop function. */
export function startFocusClear() {
  if (typeof window === 'undefined') return () => {};
  users += 1;
  if (users === 1) {
    const onFocus = (e) => {
      const el = e.target;
      if (!(el instanceof Element) || el === document.body || el.closest(SKIP) || !keyboardFocus(el)) return;
      window.requestAnimationFrame(() => clear(el));
    };
    document.addEventListener('focusin', onFocus);
    stop = () => document.removeEventListener('focusin', onFocus);
  }
  return () => {
    users -= 1;
    if (users === 0 && stop) {
      stop();
      stop = null;
    }
  };
}
