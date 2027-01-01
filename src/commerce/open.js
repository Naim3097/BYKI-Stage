// Whether the store is open right now, for the header's state action (request commerce-ui-003; adapter-002 part 2;
// ruling C29: the action stays "Check compatibility" until the store opens). Owner: the commerce UI builder.
//
//   const open = useStoreOpen();   false, then true once GET /api/store answers `open` for the page's language
//
// - While the commerce hint is closed (how the site ships) this is a constant false and costs nothing: the hint is
//   fixed when the site is built, so the bundle keeps none of the code below.
// - With the hint open (the deployment that lets the store open by itself at sale.opensAt), it is false on the
//   server and in the first client render, so hydration matches (07 §4.8). After hydration it loads ./store.js in
//   its own chunk (nothing added to the first load) and follows the shared answer, which store.js asks again at
//   stateUntil: the header turns to "Buy BYKI OBD" at 9 am on the opening day by itself, and back if the store
//   pauses or sells out. before_open and early_access are not open: in early access only BYKI Community members can
//   order, with the code form on /adapter#order.
// - Components mounted after the first hydration start from the last answer, so client-side navigation does not
//   flash the other label.
import { useEffect, useState } from 'react';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { commerceHint } from '../lib/env.js';
import { orderingOpen } from './ordering.js';

let last = false;

function useStoreOpenLive() {
  const { lang } = usePage();
  const hydrated = useHydrated();
  const [open, setOpen] = useState(last);
  useEffect(() => {
    let alive = true;
    let stop = null;
    import('./store.js')
      .then((s) => {
        if (!alive) return;
        stop = s.watchStore(lang, (e) => {
          last = e.status === 'ready' && e.body?.state === 'open';
          setOpen(last);
        });
      })
      .catch(() => {}); // the chunk did not load: stay on the closed default
    return () => {
      alive = false;
      stop?.();
    };
  }, [lang]);
  return hydrated && open;
}

// Ordering on the payment service (./ordering.js; R3, the owner's items 5 and 7): open whenever the site config sets the
// service and a price, in the server render and in every render after it, with nothing asked of /api/store.
const orderingOpenNow = orderingOpen();

export const useStoreOpen = orderingOpenNow ? () => true : commerceHint === 'open' ? useStoreOpenLive : () => false;
