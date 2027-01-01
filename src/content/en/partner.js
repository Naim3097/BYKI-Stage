// Words for /partner/<slug> (English), "The paper": one template for every partner workshop that has given
// written permission (03 §1.2; ruling 20). Owner: the about-partner builder. Shape: 07 §6.2 and
// docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time (the
// workshop's name from src/data/partners.js). An empty fact or a missing {name} hides the whole line.
// Lines marked [NR] in the Malay file need a native Malay speaker (03b §8). [new] marks a line no document
// gives word for word (ruling C21): 03 §1.2 lists what the page holds (the workshop's name, what BYKI is, how
// to get the app, setup links) and 03 §4.4 the steps; the sentences are new.
// Never here: an offer (until Q1, a lawyer and promotion terms), a form that collects leads, or the workshop
// named as the one that answers Ask a mechanic (03 §4.4; D13).
// Meta: written per ruling C8 (03 §6.2 has no row); the page shares the home card (route og 'home').
// iOS (ruling C37, R1 wave 1, 31 December 2026): the phone rows are the requirement block as spec rows (the
// platforms, the Android line, and the iPhone line hidden while app.ios is empty); the install step names both
// stores (plan §4.6).
export default {
  meta: {
    title: 'Partner workshop | BYKI',
    description: 'A BYKI partner workshop page: what BYKI is, how to get the BYKI app and how to set up BYKI OBD in your car.', // [new] ruling C8
    ogAlt: 'BYKI. Kereta anda ada suara. (Your car has a voice.) A green light arrow on black.',
    updated: '2026-12-31',
  },

  crumbs: 'Breadcrumb', // [new] the visible breadcrumb's name (03 §6.4)
  lead: '{name} is a BYKI partner workshop.', // [new] R3 (the owner's item 4): "This page shows what BYKI is and how to start." is gone

  // What BYKI is: the company's role, then what you need, all from facts.
  what: {
    title: 'What BYKI is', // [new]
    text: '{fact:company.role} Together, they let drivers read and understand their car’s fault codes and engine data.', // [new] wording around the fact
    rows: [
      { k: 'Your car', v: '{fact:adapter.cars}' },
      { k: 'Works with', v: '{fact:app.platforms}' }, // C37: the table form of contracts.md 14.3, as /compatibility#phone
      { k: 'Android', v: '{fact:app.android}' }, // C37
      { k: 'iPhone', v: '{fact:app.ios}' }, // C37: hidden while app.ios is empty
      { k: 'BYKI app', v: '{fact:app.price}' },
      { k: 'Languages', v: '{fact:app.languages}' },
    ],
  },

  // How to start, for someone who already has the adapter (03 §4.4).
  start: {
    title: 'How to start', // [new]
    steps: [
      { title: 'Plug in BYKI OBD', text: 'Step by step in the [guide](/guide#start).' }, // [new]
      { title: 'Install the BYKI app', text: 'From Google Play. On iPhone, [join as a tester](/iphone) while the iPhone app is in testing.' }, // [new] plan §4.6; the iPhone tester state (the owner, 1 January 2027, item 11)
      { title: 'Connect', text: 'In the BYKI app, choose {fact:adapter.bluetoothName}. Step by step in the [guide](/guide#connect).' }, // [new]
      { title: 'Check your car', text: 'A check takes {fact:check.time}.' }, // [new]
    ],
    play: 'BYKI app on Google Play', // [new] shown once site.playStore is set
    app: 'About the BYKI app', // [new] shown until then
  },

  // Where to go next, under the steps: one link per row.
  more: {
    compatibility: 'Will BYKI OBD work with your car?', // [new]
    warranty: 'Warranty on BYKI OBD', // [new]
    workshops: 'How BYKI works with workshops', // [new]
  },
};
