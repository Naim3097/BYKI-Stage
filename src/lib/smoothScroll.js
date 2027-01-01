// Smooth wheel scrolling (the owner, 1 January 2027: "smooth, inertia-based scrolling with subtle movement
// continuation even after the user stops scrolling"). In house, no dependency. Started once by Layout.
// - A mouse wheel or trackpad moves a target; each frame the page eases towards it, so the movement carries on
//   briefly after the wheel stops. Frame-rate independent (exponential easing).
// - Only the wheel is eased. Touch, the keyboard, the scroll bar, links, focus, find-in-page and the router's
//   scroll restoration stay native: any scroll the script did not make stops the easing and is adopted.
// - Left to the browser: reduced motion, a locked page (a menu or sheet is open), zoom (Ctrl + wheel), sideways
//   scrolling, and a wheel inside a box that scrolls by itself (that box scrolls natively).

const EASE = 7.5; // per second: about 12% of the remaining distance per frame at 60 Hz
const LINE = 40; // px per line, for browsers that report lines (Firefox)

/** True when the wheel should scroll a box under the pointer rather than the page. */
function boxScrolls(el, dy) {
  const top = document.documentElement;
  for (; el && el !== document.body && el !== top; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1) {
      const s = getComputedStyle(el);
      if (s.overflowY === 'auto' || s.overflowY === 'scroll') {
        const room = dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1;
        if (room || s.overscrollBehaviorY !== 'auto') return true;
      }
    }
  }
  return false;
}

export function startSmoothScroll() {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return undefined;
  const top = document.documentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let target = 0;
  let y = 0;
  let mine = 0; // the scroll position this script last set
  let last = 0;
  let raf = 0;

  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  function frame(t) {
    if (Math.abs(window.scrollY - mine) > 2) { stop(); return; } // something else scrolled: let it
    const dt = Math.min(0.05, Math.max(1 / 240, (t - last) / 1000));
    last = t;
    y += (target - y) * (1 - Math.exp(-EASE * dt));
    if (Math.abs(target - y) < 0.5) y = target;
    window.scrollTo(0, y);
    mine = window.scrollY;
    raf = y === target ? 0 : requestAnimationFrame(frame);
  }

  function onWheel(e) {
    if (e.defaultPrevented || e.ctrlKey || e.shiftKey || calm.matches || top.classList.contains('is-locked')) return;
    const unit = e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? window.innerHeight : 1;
    const dy = e.deltaY * unit;
    if (!dy || Math.abs(e.deltaX * unit) > Math.abs(dy) || boxScrolls(e.target, dy)) return;
    e.preventDefault();
    if (!raf) {
      y = target = mine = window.scrollY;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    target = Math.max(0, Math.min(top.scrollHeight - window.innerHeight, target + dy));
  }

  window.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    stop();
    window.removeEventListener('wheel', onWheel);
  };
}
