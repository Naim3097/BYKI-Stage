// The phone bars (02 §9.11). Owner: the design-system builder. Both are fixed to the bottom and hidden from
// 1024 px (CSS); the next-action bar also stays hidden from 600 px (below). While one shows, <html> has has-bar,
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
import { Children, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from '../router/index.jsx';
import { useHydrated } from '../lib/hydrated.js';
import { useViewValue, setBar } from '../lib/view.js';
import { useAction } from './Header.jsx';

// From 600 px (the header's 37.5rem step, where its action pill shows in every state) the next-action bar stays
// hidden. Read from matchMedia, not CSS alone, so has-bar and the view's bar state follow what shows.
const WIDE = '(min-width: 37.5rem)';
const onWide = (fn) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener('change', fn);
  return () => mq.removeEventListener('change', fn);
};
const isWide = () => window.matchMedia(WIDE).matches;

// <html> has has-bar while any bar shows (counted, so one bar hiding never clears another's).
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

export function NextBar({ className, children }) {
  const hydrated = useHydrated();
  const action = useAction();
  const ref = useRef(null);
  const [filled, setFilled] = useState(true);
  const [holdsFocus, setHoldsFocus] = useState(false);
  const wide = useSyncExternalStore(onWide, isWide, () => false);
  const wanted = useViewValue((s) => s.ready && s.phone && s.heroGone && !s.asideIn && !s.sheet) && !wide;
  const shows = hydrated && filled && (wanted || holdsFocus);

  // A bar whose pills are all hidden (a commerce state with nothing to offer) does not show. A focused pill that
  // was replaced (a store change) gives up the hold.
  useEffect(() => {
    const el = ref.current;
    const has = Boolean(el) && Array.from(el.children).some((c) => !c.hidden);
    if (has !== filled) setFilled(has);
    if (holdsFocus && !el?.contains(document.activeElement)) setHoldsFocus(false);
  });
  useEffect(() => {
    const primary = shows && Boolean(ref.current?.querySelector('.btn--primary:not([hidden])'));
    setBar(shows, primary);
  });
  useEffect(() => () => setBar(false, false), []);
  useHasBar(shows);

  const content = Children.count(children) > 0
    ? children
    : <Link className="btn btn--secondary" to={action.to}>{action.label}</Link>;
  return (
    <div
      className={['nextbar', 'raised', className].filter(Boolean).join(' ')}
      ref={ref}
      hidden={!shows}
      onFocus={() => setHoldsFocus(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHoldsFocus(false); }}
    >
      {content}
    </div>
  );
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
