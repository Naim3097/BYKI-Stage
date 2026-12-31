// Words for /adapter: BYKI OBD, the product and buy page, "The object study" (English). Owner: the adapter page builder.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// An empty fact makes its whole line null, and the page leaves that line or row out (03b §4.1 rule 2; ruling C10).
// Sources: 03b §6.2 (sections, the why rows, specifications, questions) and §6.9 (answers shared with Support),
// 03b §5 row 22 (leaving the adapter plugged in), the key screen direction/final/product.html (section order,
// chapter labels, row wording; ruling C7), 03 §6.2 (title and description; ruling C8) and request assets-002
// (ogLine, ogLit). [new] marks a line no document gives word for word (ruling C21).
// Ruling C5 keeps out: "We test the BYKI app with BYKI OBD." (the Tested row), "Handled by us in Malaysia.",
// "no subscription and no in-app purchases" (app.price instead), "No battery and no cable" (adapter.power instead)
// and "ELM327 compatible" (adapter.commandSet stays empty).
// Ruling C37 (iOS is ready, R1 wave 1): phones are named only through {fact:app.platforms} and {fact:app.android},
// and the iPhone version only through {fact:app.ios}, on its own row (hidden while empty). A change of store state
// (the two-store rule, plan §2.8) is a change of facts, never of this file. The hero's iPhone limit and the
// Android-only row of #reads are gone; "Is there an iPhone app?" is answered by {fact:app.iphone}.
export default {
  meta: {
    title: 'BYKI OBD: Bluetooth OBD2 adapter for petrol cars | BYKI',
    // No "Lights" sentence while the page has no #lights (Q7); the same as the Malay (a C8 amendment).
    description: 'BYKI OBD plugs into your car’s OBD2 port, takes power from the car and connects to the free BYKI app by Bluetooth.',
    ogAlt: 'BYKI. BYKI OBD: Bluetooth OBD2 adapter. A black arrow lit in green.',
    ogLine: 'BYKI OBD: Bluetooth OBD2 adapter',
    ogLit: 'Bluetooth OBD2 adapter',
    updated: '2026-12-31',
    // The chapter row (03 §2.6; product.html). #lights is left out until the owner confirms the lights (Q7).
    // short: the phone header's name for a chapter, where the Malay label is too long for it.
    chapters: [
      { id: 'overview', label: 'Overview' },
      { id: 'order', label: 'Buy' },
      { id: 'box', label: 'What you get', short: 'What you get' },
      { id: 'reads', label: 'What it reads', short: 'What it reads' },
      { id: 'fitting', label: 'Fits' },
      { id: 'specifications', label: 'Specs' },
      { id: 'warranty', label: 'Warranty' },
      { id: 'questions', label: 'Questions' },
    ],
  },

  hero: {
    title: '{fact:adapter.name}: {fact:adapter.type}',
    lead: 'BYKI OBD plugs into the OBD2 port under the dashboard of a petrol car and connects it to the BYKI app on your phone by Bluetooth. It takes power from the car.',
    req: '{fact:adapter.cars}\u00A0· Works with {fact:app.platforms}\u00A0· {fact:app.languages}', // as on Home; a no-break space keeps each dot at the end of its line
  },

  // What you get (#box). "In the box" shows once the owner sets the box contents (ruling C10).
  box: {
    title: 'BYKI OBD and the free BYKI app',
    rows: [
      { title: 'In the box', desc: '{fact:adapter.box}' },
      { title: 'BYKI OBD', desc: 'A Bluetooth OBD2 adapter for petrol cars. {fact:adapter.power}' },
      { title: 'BYKI app', desc: '{fact:app.price}' },
      { title: 'Warranty', desc: '{fact:adapter.warranty}. [Read the warranty terms](/warranty).' },
      { title: 'Languages', desc: '{fact:app.languages}, in the app and on this website.' },
    ],
  },

  reads: {
    title: 'What BYKI reads and what it does not',
    yesTitle: 'BYKI reads',
    yes: [
      'The engine and emissions systems of petrol OBD2 cars',
      'Confirmed, pending and permanent fault codes',
      'The live readings your car reports',
    ],
    noTitle: 'BYKI does not read',
    no: [
      '{fact:scope.notRead}',
      'Coding, programming and service resets',
      'Diesel cars, plug-in hybrids and fully electric cars',
    ],
  },

  fitting: {
    title: 'Will BYKI OBD work with my car?',
    // The phone sentences follow C37's requirement block, as on Home; the iPhone line is never inside them.
    text: 'BYKI works with petrol cars that have an OBD2 port. Diesel cars, plug-in hybrids and electric cars are not supported, and we have not tested petrol hybrids yet. The BYKI app works with {fact:app.platforms}. On Android, it needs {fact:app.android}.',
    port: 'The OBD2 port is under the dashboard on the driver’s side. BYKI OBD fits one way only and takes its power from the car.',
    portLink: 'How to find the OBD2 port',
    // The A4 picture (06 §3.3; generated/manifest.md §1, adapter-plugged-three-quarter). The alt text is 06 A4's;
    // the caption is [new] (rulings C21 and C22): a generated picture always says it is an illustration.
    figure: {
      alt: 'BYKI OBD plugged into the OBD2 port under the dashboard, on the driver’s side',
      caption: 'Illustration: plugged in, in a typical position. Ports sit in different places in different cars.',
    },
  },

  // Why buy BYKI OBD if the app is free? (03b §1.3, §6.2). No chapter of its own.
  why: {
    title: 'Why buy BYKI OBD if the app is free?',
    lead: 'The BYKI app is free for everyone, and nothing in it is locked to BYKI OBD. This is why we also sell an adapter:',
    connects: {
      title: 'Connects in the app',
      desc: 'BYKI OBD connects by Bluetooth LE, the way the BYKI app connects on {fact:app.platforms}. You connect inside the app, with no PIN.',
    },
    // [new] 03b's "Handled by us in Malaysia." is out (ruling C5): the promise word for word (03b §7.1), with its link.
    warranty: { title: 'Lifetime warranty', desc: 'BYKI OBD comes with a lifetime warranty. [Warranty terms](/warranty)' },
    // Shown once a support contact is set in src/site.config.js (03b §6.2).
    help: { title: 'Help in your language', desc: 'Questions go to the people who make the app, in Bahasa Malaysia or English.' },
    // Shown once the owner confirms certification (Q1); never before.
    certified: { title: 'Certified', desc: '{fact:adapter.certification}' },
  },

  // Specifications (02 §9.8). Every value is a fact; a row whose fact is empty is left out (ruling 16, C10).
  spec: {
    title: 'BYKI OBD specifications',
    lead: 'The data BYKI can read through the adapter depends on what your car reports.',
    rows: [
      { k: 'Connector', v: '{fact:adapter.connector}' },
      { k: 'Power', v: '{fact:adapter.power}' },
      { k: 'Cars', v: '{fact:adapter.cars}', note: '{fact:cars.no} {fact:cars.hybrid}' },
      { k: 'Voltage', v: '{fact:adapter.voltage}' },
      { k: 'Radio', v: '{fact:adapter.radio}', note: 'The BYKI app connects by Bluetooth LE.' },
      { k: 'In the app', v: '{fact:adapter.appName}', note: '{fact:adapter.pin}.' },
      // C37's requirement block as rows, labelled as on /compatibility: the iPhone row hides while app.ios is
      // empty (owner input 9).
      { k: 'Works with', v: '{fact:app.platforms}' },
      { k: 'Android', v: '{fact:app.android}' },
      { k: 'iPhone', v: '{fact:app.ios}' },
      { k: 'Command set', v: '{fact:adapter.commandSet}' },
      { k: 'OBD2 protocols', v: '{fact:adapter.protocols}' },
      { k: 'Dimensions', v: '{fact:adapter.size}' },
      { k: 'Weight', v: '{fact:adapter.weight}' },
      { k: 'Operating temperature', v: '{fact:adapter.temperature}' },
      { k: 'In the box', v: '{fact:adapter.box}' },
      { k: 'Certification', v: '{fact:adapter.certification}' },
      { k: 'Warranty', v: '{fact:adapter.warranty}', note: '[Read the warranty terms](/warranty)' },
    ],
  },

  warranty: {
    title: 'Lifetime warranty on BYKI OBD',
    text: 'BYKI OBD comes with a lifetime warranty. The warranty page gives our promise and how to make a claim.', // request legal-002
    terms: 'Warranty terms',
    claim: 'Make a warranty claim',
  },

  // Questions before you buy (03b §6.2; answers shared with Support, §6.9). The open-only questions (delivery,
  // payment) and the refund question (Q16) are not written here until the store opens and their facts exist.
  faq: {
    title: 'Questions before you buy',
    car: {
      q: 'Will BYKI work with my car?',
      a: 'BYKI works with petrol cars that have an OBD2 port. Diesel cars, plug-in hybrids and electric cars are not supported, and we have not tested petrol hybrids yet.',
    },
    // [new] wording (ruling C37): both phones from the facts, then the Android requirement.
    phones: { q: 'Which phones can run the BYKI app?', a: 'The BYKI app works with {fact:app.platforms}. On Android, it needs {fact:app.android}.' },
    // Answered from the facts (plan §4.2): app.iphone says what is true in each store case of plan §2.8.
    iphone: {
      q: 'Is there an iPhone app?',
      a: '{fact:app.iphone}',
    },
    // The old "no subscription and no in-app purchases" stays out (ruling C5); the fact app.open answers.
    free: { q: 'Is the BYKI app free?', a: 'Yes. {fact:app.open}' },
    // [new] the link sits in the sentence, so this mention of the warranty links to /warranty.
    warranty: {
      q: 'How do I make a warranty claim?', // request legal-002: /warranty 0.1 has no cover terms yet (C2)
      a: 'BYKI OBD comes with a lifetime warranty. The [warranty page](/warranty) gives our promise and how to make a claim.',
    },
    carWarranty: {
      q: 'Does BYKI affect my car’s warranty?',
      a: 'BYKI OBD plugs into the standard OBD2 port, and the BYKI app only reads data unless you choose to clear fault codes. Your car’s warranty terms come from the car maker or dealer, so if you are unsure, ask them before you use any OBD2 adapter.',
    },
    parked: {
      q: 'Can I leave the adapter plugged in?',
      a: 'The OBD2 port has power even when the engine is off, so the adapter uses a little battery power while the car is parked. If the car will be parked for more than a few days, unplug it.',
    },
    install: 'How to install BYKI OBD',
  },
};
