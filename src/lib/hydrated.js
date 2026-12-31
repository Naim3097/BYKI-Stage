// Hydration rule (07 §4.8): render the neutral, server-safe state first, then change it in an effect.
// useHydrated() is false during the server render and the first client render, true afterwards.
import { useEffect, useState } from 'react';

let hydratedOnce = false;

export function useHydrated() {
  // After the first hydration, components mounted later can start in the hydrated state.
  const [hydrated, setHydrated] = useState(hydratedOnce);
  useEffect(() => {
    hydratedOnce = true;
    setHydrated(true);
  }, []);
  return hydrated;
}
