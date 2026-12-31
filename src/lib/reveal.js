// Reveal (07 §10.1, final direction): blocks marked data-reveal are visible in the HTML. The script
// marks blocks already on screen `is-in`, adds `js-reveal` to <html>, and observes the rest once each.
// In the final direction reveal only adds `is-in`: CSS decides what (if anything) changes, and text never
// fades up. Nothing on screen ever disappears. Without IntersectionObserver, or with reduced motion,
// every block is `is-in` at once. Called by Layout on first load and after each client navigation.

export function reveal(root = typeof document !== 'undefined' ? document : null) {
  if (!root) return undefined;
  const blocks = Array.from(root.querySelectorAll('[data-reveal]:not(.is-in)'));
  const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm || !('IntersectionObserver' in window)) {
    blocks.forEach((b) => b.classList.add('is-in'));
    return undefined;
  }
  const h = window.innerHeight;
  for (const b of blocks) {
    const r = b.getBoundingClientRect();
    if (r.top < h && r.bottom > 0) b.classList.add('is-in');
  }
  document.documentElement.classList.add('js-reveal');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  blocks.forEach((b) => { if (!b.classList.contains('is-in')) io.observe(b); });
  return () => io.disconnect();
}
