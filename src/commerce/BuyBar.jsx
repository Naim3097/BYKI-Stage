// The next-action bar with the store's state (request adapter-002, part 1). Owner: the commerce UI builder.
//
//   <BuyBar />   on /adapter, in place of <NextBar />
//
// - Ordering open on the payment service (./ordering.js; R3, the owner's items 5 and 7): "Buy · RM89" to the order form
//   (/order), and "Try the demo" while the owner's Demo switch is on (src/lib/demo.js). The price is the site config's,
//   so the bar is the same in the server render and every render after it.
// - Otherwise the store's states as before. open (launch or regular price): <NextBar> with "Buy · RM89" to
//   /adapter#order and "Try the demo" (key screen product.html lines 415 to 417), the price from /api/store only (brief
//   gate 14). That part is BuyBarLive in ./BuyLive.jsx, loaded with the buy module's live chunk (useLive), so this file
//   adds almost nothing to the page's first load (request home-001).
// - Every other state, before /api/store answers, on the server and while the commerce hint is closed: the bare
//   <NextBar />, which keeps its default (the state's action as one outline pill, "Check compatibility" until the
//   store opens; ruling C29).
import { NextBar } from '../components/Bars.jsx';
import { Link } from '../router/index.jsx';
import { fill } from '../components/Text.jsx';
import { useWords } from '../content/index.js';
import { demoOn } from '../lib/demo.js';
import { useLive, OPEN } from './BuyModule.jsx';
import { priceSen } from './ordering.js';
import { rm } from './format.js';

function OpenBar() {
  const b = useWords('buy');
  return (
    <NextBar>
      <Link className="btn btn--primary" to="/order">{fill(b.bar, { price: rm(priceSen()) })}</Link>
      {demoOn() ? <Link className="btn btn--secondary" to="/demo">{b.demo}</Link> : null}
    </NextBar>
  );
}

function LiveBar() {
  const m = useLive();
  return m && m !== 'failed' ? <m.BuyBarLive /> : <NextBar />;
}

export function BuyBar() {
  return OPEN ? <OpenBar /> : <LiveBar />;
}
