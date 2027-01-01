// Words for /community (English), "The invitation". Owner: the community builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8). [new] marks a line no document gives word for word (ruling C21).
// Sources: ruling C29 (owner, 29 December 2026) and ruling C30 (owner, 30 December 2026: early access). Meta: written
// per ruling C8, since 03 §6.2 has no row for this page; the page shares the home card (route og 'home'), so ogAlt is
// the home card's; ogLine and ogLit wait for a card of its own (request assets-002's pattern).
// R1 wave 2 (31 December 2026, ruling C38): the purchase section now follows the invitation (Community.jsx) and says
// the store's state itself ("Orders open soon.", the opening time), so the opening line and "Until then" are gone:
// the join line `after` stands in every state. C30's members line and early access line stay here, because
// the section leaves them out on /community (request READ-to-BUY).
export default {
  meta: {
    title: 'Join the BYKI Community on WhatsApp | BYKI', // [new] ruling C8
    description: 'Join the BYKI Community Group on WhatsApp for faster updates. The link opens the group in WhatsApp.', // [new] ruling C8
    ogAlt: 'BYKI. Kereta anda ada suara. (Your car has a voice.) A green light arrow on black.',
    ogLine: 'Join the BYKI Community',
    ogLit: 'BYKI Community',
    updated: '2026-12-31',
  },
  title: 'Join the BYKI Community',
  // Early access for BYKI Community members (ruling C30). `first`: before_open while early access is on, above the
  // join line; {time} and {date} come from earlyAccessAt. `open`: early_access, above the join line, with `order` as
  // the secondary action to the purchase section's code form on this page (#order).
  early: {
    first: 'Members can order first, from {time}\u00A0MYT on {date}, with the code shared in the group.', // C30, its {earlyAt} written as the checkout's opening.early
    open: 'Early access is open.', // R1 wave 2: the section's code form below says "Members can order now with the code shared in the group."
    order: 'Order with your code',
  },
  // The join line, in every state: the purchase section below says when orders open, so there is no "Until then".
  after: 'Join the BYKI Community Group on WhatsApp for faster updates.', // [new] R3: the one reason left is folded in (CHECK-UI F8)
  reasons: [], // 'Faster updates.' is in the line above; 'Early release.' dropped: no early access (the owner, 31 December 2026)
  join: {
    label: 'Join on WhatsApp',
    href: '{fact:community.whatsappUrl}',
  },
  note: 'Opens WhatsApp. People in the group may see your phone number.',
};
