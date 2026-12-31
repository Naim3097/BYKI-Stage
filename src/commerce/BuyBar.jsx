// The next-action bar with the store's state (request adapter-002, part 1). Owner: the commerce UI builder.
//
//   <BuyBar />   on /adapter, in place of <NextBar />
//
// - open (launch or regular price): <NextBar> with "Buy · RM89" to /adapter#order and "Try the demo" (key screen
//   product.html lines 415 to 417), the price from /api/store only (brief gate 14). That part is BuyBarLive in
//   ./BuyLive.jsx, loaded with the buy module's live chunk (useLive), so this file adds almost nothing to the page's
//   first load (request home-001).
// - Every other state, before /api/store answers, on the server and while the commerce hint is closed: the bare
//   <NextBar />, which keeps its default (the state's action as one outline pill, "Check compatibility" until the
//   store opens; ruling C29).
import { NextBar } from '../components/Bars.jsx';
import { useLive } from './BuyModule.jsx';

export function BuyBar() {
  const m = useLive();
  return m && m !== 'failed' ? <m.BuyBarLive /> : <NextBar />;
}
