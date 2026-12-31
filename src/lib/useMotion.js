// React hooks for the movements in motion.js (02 §10.1). Owner: the design-system builder.
//   useSweep(ref)            M1 on the hero's .u-sweep media box, after its image has decoded
//   useOnce(ref, kind)       M2 ('light', .u-lightup), M3 ('scan', .u-scan) or M9 ('reveal', .u-light), once
//   useNeedle(ref, from, to) M8, the coolant needle on /how-it-works
// Each runs after hydration only; the server HTML already shows the end state.
import { useEffect, useLayoutEffect } from 'react';
import { sweep, once, needle } from './motion.js';

export function useSweep(ref) {
  useEffect(() => sweep(ref.current), [ref]);
}

// Before paint on the client, so a drawing already in view is marked lit before the browser shows it dark.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function useOnce(ref, kind = 'light') {
  useBeforePaint(() => once(ref.current, kind), [ref, kind]);
}

export function useNeedle(ref, from, to) {
  useEffect(() => needle(ref.current, { from, to }), [ref, from, to]);
}
