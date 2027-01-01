// Reveal (07 §10.1; widened 1 January 2027 at the owner's request: "subtle entrance animations when sections
// enter the viewport ... images, text and other visual assets should appear naturally rather than abruptly").
// Called by Layout on first load and after each client navigation.
// - Blocks marked data-reveal (the lit pins) get `is-in`, as before; CSS decides what, if anything, changes.
// - Every section after a page's first gets data-rv on its content (not on the section, so its surface never
//   fades and the seams stay clean); CSS fades and lifts it in once (components.css, "Section reveal"). The
//   state lives in the attribute (data-rv="in"), not a class, so a re-render never hides a block again.
// - Nothing already on screen is ever hidden: blocks in view when this runs are in at once, so the first view
//   (and the LCP) is untouched, and without script nothing is hidden at all. Reduced motion or no
//   IntersectionObserver: everything is in at once.
const SECTIONS = 'main > section:not(:first-child) > *, main > .wrap > .sec:not(:first-child)';

export function reveal(root = typeof document !== 'undefined' ? document : null) {
  if (!root) return undefined;
  const blocks = Array.from(root.querySelectorAll('[data-reveal]:not(.is-in)'));
  // Not yet in (a block kept across a navigation, such as a language switch, is looked at again).
  const parts = Array.from(root.querySelectorAll(SECTIONS)).filter((el) => el.getAttribute('data-rv') !== 'in');
  const show = (el) => (el.hasAttribute('data-rv') ? el.setAttribute('data-rv', 'in') : el.classList.add('is-in'));
  const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm || !('IntersectionObserver' in window)) {
    [...blocks, ...parts].forEach(show);
    return undefined;
  }
  const h = window.innerHeight;
  const inView = (el) => {
    const r = el.getBoundingClientRect();
    return r.top < h && r.bottom > 0;
  };
  for (const b of blocks) if (inView(b)) show(b);
  for (const p of parts) p.setAttribute('data-rv', inView(p) ? 'in' : '');
  document.documentElement.classList.add('js-reveal');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        show(e.target);
        io.unobserve(e.target);
      }
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  blocks.forEach((b) => { if (!b.classList.contains('is-in')) io.observe(b); });
  parts.forEach((p) => { if (p.getAttribute('data-rv') !== 'in') io.observe(p); });
  return () => io.disconnect();
}
