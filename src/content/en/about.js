// Words for /about (English), "The values". Owner: the about-partner builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// An empty fact makes its whole line null, and the page leaves that line out (03b §4.1 rule 2; ruling 16).
// Lines marked [NR] in the Malay file need a native Malay speaker (03b §8). [new] marks a line no document
// gives word for word (ruling C21).
// Sources: 03b §6.10 (sections and copy), launch fixes §9 and §10 (the lead and #why), the old site's words
// that 03 §5.2 keeps (git show 772ca36:src/content/en.js:917-961: about.products and about.details), 03 §1.4
// (anchors #why, #values, #workshops, #details), 03 §6.2 (title and description; ruling C8) and request
// assets-002 (ogLine).
// Kept out:
// - ruling C5: 03b's first #workshops sentence (Ask a mechanic answered by "partner workshops"), "no
//   subscription and no in-app purchases" (the fact app.price stands in) and "No account" (app.account is
//   empty until the owner confirms it);
// - Q4: "our warranty has written terms" waits for the owner's warranty terms;
// - "health score": the content check bans the phrase even in a denial, so 03b's line is reworded.
// iOS (ruling C37, R1 wave 1, 31 December 2026): the app runs on Android phones and iPhone, named only through
// {fact:app.platforms}; the iPhone line left the list of limits.
export default {
  meta: {
    title: 'About BYKI Auto Tech Sdn Bhd | BYKI',
    description: 'BYKI Auto Tech Sdn Bhd sells the BYKI OBD adapter and makes the free BYKI app, so drivers can see what their car has stored before they visit a workshop.',
    ogAlt: 'BYKI. We sell the BYKI OBD adapter and make the BYKI app. A green glass arrow.',
    ogLine: 'We sell the BYKI OBD adapter and make the BYKI app.', // request assets-002, word for word (no ogLit)
    updated: '2026-12-31',
  },

  // 1. The opening on the glass arrow (03b §6.10 row 1). The promise is Malay on both versions, marked
  // lang="ms" by the page (decision 8; ruling 14); its English lives only in alt text elsewhere. The lead is
  // launch fixes §9, with the company's country and role from facts (gate 4).
  hero: {
    title: 'About BYKI',
    promise: 'Kereta anda ada suara.',
    lit: 'ada suara.',
    lead: '{fact:company.country} {fact:company.role} Together, they let drivers read and understand their car’s fault codes and engine data.', // [new] wording around the facts
  },

  // 2. #why (03b §6.10 row 2; launch fixes §10). One Bykie, "Portrait", beside it (06 §3.11 B2).
  why: {
    title: 'Why we built BYKI',
    text: [
      'Modern cars detect many faults early and store a fault code for each one. Most drivers first hear about a fault at the workshop.',
      'BYKI lets drivers read that information themselves before they go, and explains it in plain language. The driver and the mechanic can then start from the same information when they discuss a repair.',
    ],
  },

  // 3. #values: the kit's four values (p5), applied (03b §6.10 row 3). The words are big; each sentence
  // carries the meaning. Facts stand in where 03b types one (gate 3; ruling C5 for Simple).
  values: {
    title: 'How we work', // [new] 03b names the section "How we work: the four values"
    items: [
      { word: 'Transparent', text: 'We say what the car says, in words anyone can follow. {fact:check.notChecked}' },
      { word: 'Simple', text: 'One plug, one check, one answer. BYKI app: {fact:app.price}' }, // ruling C5
      { word: 'Fast', text: 'A check takes {fact:check.time}, and anything that needs a look comes first.' },
      { word: 'Trusted', text: 'Honest numbers and no hype. We publish only what we can show.' }, // Q4 holds back the warranty clause
    ],
  },

  // 4. #workshops (03b §6.10 row 4). Visitors from the V10 partner links land here (vercel.json, ruling 20),
  // so the section ends with where to start (03 §4.4). Every warranty mention links to /warranty (gate 5).
  workshops: {
    title: 'How we work with workshops',
    text: [
      'We work with partner workshops. Repairs, repair prices and repair warranties are between you and the workshop. The [warranty on BYKI OBD](/warranty) comes from us.', // [new] first sentence (ruling C5)
      '{fact:ask.details} Nor does it pass them on as leads.', // [new] wording around the fact (03b: "We never sell your details or pass them on as leads.")
    ],
    start: 'How to start with BYKI OBD', // [new] 03 §4.4 "How do I start?"
  },

  // 5. What BYKI does not do (03b §6.10 row 5): a ledger of large rows. Two lines are facts (scope.notRead,
  // codes.limit); the two others are 03b's, the first reworded without "health score". The iPhone line was a
  // limit until iOS was ready; it is gone (ruling C37).
  limits: {
    title: 'What BYKI does not do',
    items: [
      '{fact:scope.notRead}',
      '{fact:codes.limit}',
      'BYKI does not give your car an overall score.', // [new] reworded
      'BYKI does not estimate repair prices.',
    ],
    more: 'How BYKI reads your car', // [new] the /how-it-works title, as its link
  },

  // 6. Our products (03b §6.10 row 6; old about.products). Each title links to its page.
  products: {
    title: 'Our products',
    rows: {
      adapter: { title: 'BYKI OBD', desc: '{fact:adapter.type}' },
      app: { title: 'BYKI app', desc: 'For {fact:app.platforms}, in {fact:app.languages}.' }, // C37
      guide: { title: 'User guide', desc: 'How to set up and use BYKI' },
      obd2: { title: 'About OBD2', desc: 'The port, fault codes and live data explained' },
    },
  },

  // 7. #details (03b §6.10 row 7; old about.details, plus phone and support hours). Each row is hidden while
  // its fact is empty (D7; ruling 16). The country is where the company is registered, never where the
  // product comes from (gate 4), so the label says so.
  details: {
    title: 'Company details',
    rows: {
      company: { k: 'Company', v: '{fact:company.name}' },
      registration: { k: 'Registration no.', v: '{fact:company.registration}' },
      address: { k: 'Address', v: '{fact:company.address}' },
      email: { k: 'Email', v: '{fact:company.email}' },
      phone: { k: 'Phone', v: '{fact:company.phone}' },
      hours: { k: 'Support hours', v: '{fact:company.hours}' }, // [new] label (03b §6.10 row 7)
      country: { k: 'Country of registration', v: 'Malaysia' }, // [new] label: the old "Country"
    },
  },
};
