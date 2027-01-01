// Commerce words every page with the purchase section loads first (English): the section's product words, the locked
// control, the closed view, the loading line and the limits. Owner: BUY (refinement plan 9.1). Shape: 07 §6.2 and
// docs/revamp/build/contracts.md §6 and §14.5. Kept small on purpose, because Home and /adapter load it with the page
// (request home-001): the live states, the opening lines, the announcements, the early access form, the delivery and
// payment-method lines are in checkout.js, which the purchase section loads only once the commerce hint is open.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time. A string whose fact
// is empty becomes null and its line is hidden (contracts.md 14.4).
// Lines marked [NR] need a native Malay speaker (03b §8); [new] marks a line no document gives word for word (ruling C21).
// Sources: ruling C38 and plan 3.5 (the locked purchase section), C37 (the requirement block), C29 (the Community
// action), 03 §1.3 (the line without JavaScript). Prices, dates, fees and limits never live here: they come from
// /api/store as {name} tokens (brief gate 14), and no price shows before opening (C39).
export default {
  buy: {
    // The section's product words (C38 items 2 to 5), the same in every state.
    product: {
      heading: 'Get BYKI OBD',
      lead: '{fact:adapter.type}, with the free BYKI app.', // [new] audit 14 §3.9
      box: 'In the box: {fact:adapter.box}.', // [new] hidden while the box contents are not set (Q7)
      // The platforms line (C37; contracts.md 14.3). The Android and iPhone lines are /checkout's and /adapter's.
      phones: 'Works with {fact:app.platforms}.',
      // The iPhone line (C37's requirement block), so an iPhone buyer sees where the iPhone app stands before buying
      // (the owner, 1 January 2027, item 11: in testing, with the tester programme's link).
      iphone: 'iPhone: {fact:app.ios}.',
    },
    // The one Buy control (C38): its name in every state, locked or live.
    locked: {
      label: 'Buy BYKI OBD',
    },
    // closed (and waitlist, ruling 11, and anything unknown): the reason line and the Community action (C29; C55: "soon"
    // only with an action). /community reads closed.soon too.
    closed: {
      soon: 'Orders open soon.',
      primary: 'Join the BYKI Community',
    },
    // The commerce hint is open and /api/store has not answered yet: no price in the HTML (03 §1.3).
    loading: {
      text: 'Checking whether ordering is open.', // [new]
      // Only without JavaScript, under the line above (03 §1.3: "it says ordering needs JavaScript and links to Support").
      noscript: 'Ordering needs JavaScript. Turn it on in your browser, or [contact support](/support#contact).', // [new]
    },
    // The limits, in every state of both variants (visual pass, purchase review S2): the car, then the scope. The phones
    // are the product lines above.
    requirement: '{fact:adapter.cars}.',
    scope: 'Reads the engine and emissions systems only.',
  },
};
