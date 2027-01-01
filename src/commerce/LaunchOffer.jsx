// The launch offer (the owner, 1 January 2027, Order page items 1 and 4): the first {fact:launch.orders} orders get a
// lifetime warranty, 1-to-1 replacement, and a refund if BYKI is not compatible with the car. One block, in the same
// words, wherever someone is about to buy:
//   variant "panel"    the Order page, under its heading: the title, the perks, and `children` (the order counter)
//   variant "compact"  the purchase sections (BuyModule while ordering is open): the title and the perks, smaller
// The words are buy.js `offer`. Its title carries {fact:launch.orders}, so an empty fact hides the block everywhere.
// Lifetime-warranty claims always sit beside the warranty terms link (03b §2.4), so the block ends with it.
import { useId } from 'react';
import { useWords } from '../content/index.js';
import { Text } from '../components/Text.jsx';
import { Dot } from '../components/Rows.jsx';

export function LaunchOffer({ variant = 'compact', className, children }) {
  const o = useWords('buy').offer;
  const id = useId();
  if (!o?.title) return null;
  const panel = variant === 'panel';
  const Heading = panel ? 'h2' : 'p';
  return (
    <section className={['offer', `offer--${panel ? 'panel' : 'compact'}`, className].filter(Boolean).join(' ')} aria-labelledby={id}>
      <Heading className="offer__h" id={id}>{o.title}</Heading>
      <ul className="offer__perks" role="list">
        {o.perks.map((perk) => <li key={perk} className="offer__perk"><Dot tone="ok" />{perk}</li>)}
      </ul>
      {children}
      <Text as="p" className="offer__terms" text={o.terms} />
    </section>
  );
}
