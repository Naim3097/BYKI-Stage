// A full-screen sheet under the header: the phone menu and /adapter's chapter list (02 §9.2; 03 §2.5, §2.6).
// Owner: the design-system builder. Rendered by the header only after hydration.
//
//   <Sheet id="menu" open={open} onClose={close} opener={buttonRef} label="Menu">...</Sheet>
//
// - Hidden while closed, so its links are not focusable.
// - Opening: <html> gets is-locked (the page behind does not scroll), the sheet fades in over 240 ms
//   (M7, opacity only; at once with reduced motion) and focus moves to its first control.
// - Tab stays inside the sheet and its opener; Escape closes it and returns focus to the opener.
// - Controls that close it and should return focus call close(true); links that navigate leave focus to
//   the router (Layout focuses the new page's H1 or the fragment's target).
import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/motion.js';

const FOCUSABLE = 'a[href], button:not([disabled]), select, input, textarea, [tabindex]:not([tabindex="-1"])';
const shown = (el) => el.getClientRects().length > 0;

export function Sheet({ id, open, onClose, opener, label, className, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !open) {
      el?.classList.remove('is-opening');
      return undefined;
    }
    const html = document.documentElement;
    html.classList.add('is-locked');
    if (!prefersReducedMotion()) el.classList.add('is-opening');
    Array.from(el.querySelectorAll(FOCUSABLE)).find(shown)?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        opener?.current?.focus();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = [opener?.current, ...Array.from(el.querySelectorAll(FOCUSABLE)).filter(shown)].filter(Boolean);
      const i = list.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        list[list.length - 1].focus();
      } else if (!e.shiftKey && (i === -1 || i === list.length - 1)) {
        e.preventDefault();
        list[0].focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      html.classList.remove('is-locked');
    };
  }, [open, onClose, opener]);

  const cls = ['sheet', 'stage', className].filter(Boolean).join(' ');
  return (
    <div className={cls} id={id} ref={ref} hidden={!open}>
      <nav className="sheet__in" aria-label={label}>{children}</nav>
    </div>
  );
}

/** The sheet's own Close button (bottom right): closes and returns focus to the opener. */
export function SheetClose({ onClose, opener, children }) {
  return (
    <button className="sheet__close" type="button" onClick={() => { onClose(); opener?.current?.focus(); }}>
      {children}
    </button>
  );
}
