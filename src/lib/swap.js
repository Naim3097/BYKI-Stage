// The swap fade (plan 3.3 kind 5; rulings C48, C55): a state change fades its new content in over --dur-swap.
// Owner: SYS. The first render never fades, so the first view is never hidden and the server HTML matches the
// first client render; reduced motion shows the change at once (.u-swap is guarded in utilities.css).
//
//   const swap = useSwap(state);
//   <p key={state} className={['buy__why', swap].filter(Boolean).join(' ')}>...</p>
//
// Key the element on the same value, so React mounts it anew and the fade plays once per change.
import { useRef } from 'react';

/** 'u-swap' once `key` (a string or a number) has changed since the first render; '' until then. */
export function useSwap(key) {
  const first = useRef(key);
  if (first.current !== key) first.current = NaN; // NaN equals no key: every later render keeps the class
  return first.current === key ? '' : 'u-swap';
}
