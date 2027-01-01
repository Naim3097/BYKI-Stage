// The phone bars (02 §9.11). Owner: the design-system builder. The pay bar is fixed to the bottom on phones; the
// next-action bar is retired (1 January 2027, below) and renders nothing. While one shows, <html> has has-bar,
// which adds scroll-padding-bottom so a focused element is never hidden behind it (WCAG 2.4.11) and gives the
// footer room.
//
//   <NextBar />
//     The next-action bar on stage pages (raised). Default content: the state's action as one outline pill
//     ("Check compatibility" while closed). It shows once the hero (or, without one, the H1) has left the view
//     and steps aside while the page's own primary, a [data-aside] block (the footer, #order, the demo phone),
//     the menu or a sheet is in view. Server render and no script: hidden. While focus is inside it, it stays,
//     so focus never sits on a hidden link; it steps aside once focus leaves (fix round 1, 4c).
//     Only below 600 px: from 600 px the header shows the action pill in every state (03 §2.4), so a bar there
//     repeated the same action in one view (polish round, item D). The header keeps it reachable from 600 px.
//   <NextBar><ButtonLink to="/adapter#order">Buy · RM89</ButtonLink><ButtonLink variant="secondary" ...>
//     </NextBar>
//     /adapter in the open state (the commerce UI builder passes its pills, the price from /api/store). A green
//     pill in the bar counts as the view's primary, so the header action stays an outline. Pills in the bar
//     never carry data-primary themselves (the bar is ignored when the page's primaries are counted).
//
//   <PayBar label="Total" figure="RM99.00" watch={payButtonRef}><Button ...>Pay RM99.00</Button></PayBar>
//     /checkout on phones (paper): the total at left, the pay pill at right; a long busy label wraps onto its
//     own row. It hides while the in-form pay button (`watch`) is in view.
import { useEffect, useState } from 'react';
import { useHydrated } from '../lib/hydrated.js';
import { useViewValue } from '../lib/view.js';

// <html> has has-bar while a bar shows (counted, so one bar hiding never clears another's).
let showing = 0;
function useHasBar(shows) {
  useEffect(() => {
    if (!shows) return undefined;
    showing += 1;
    document.documentElement.classList.add('has-bar');
    return () => {
      showing -= 1;
      if (showing === 0) document.documentElement.classList.remove('has-bar');
    };
  }, [shows]);
}

/**
 * The next-action bar is retired: the owner, 1 January 2027, "Remove the sticky 'Buy BYKI OBD' button from the
 * mobile view". It only ever showed below 600 px, so it now renders nothing; the pages that place it (and
 * commerce/BuyBar.jsx) keep working unchanged, and the header, the hero and the menu carry the action.
 */
export function NextBar() {
  return null;
}

export function PayBar({ label, figure, watch, className, children }) {
  const hydrated = useHydrated();
  const phone = useViewValue((s) => s.ready && s.phone);
  const [payInView, setPayInView] = useState(false);

  useEffect(() => {
    const el = watch?.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver((entries) => setPayInView(entries[entries.length - 1].isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [watch]);

  const shows = hydrated && phone && !payInView;
  useHasBar(shows);
  return (
    <div className={['paybar', 'paper', className].filter(Boolean).join(' ')} hidden={!shows}>
      <div className="paybar__total">
        <span className="paybar__label">{label}</span>
        <span className="paybar__fig">{figure}</span>
      </div>
      {children}
    </div>
  );
}
