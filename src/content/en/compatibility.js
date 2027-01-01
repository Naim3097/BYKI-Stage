// Words for the compatibility route (English). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8); ogLine and ogLit: request assets-002.
// Page words: 03b §6.3 and the key screen direction/final/compatibility.html, keeping the meaning of the old
// site's compatibility content (772ca36 en.js:430-507). Marked here:
// - [new]: an interface string no document supplies (ruling C21);
// - [C10]: 03b's line without its threshold year, which no page prints. The visitor's own year fills {year};
// - [every car]: 03b or the old site said "every car" (banned, 03b §2.5), so the line says "every OBD2 car"
//   or "each car".
export default {
  meta: {
    title: 'Will BYKI OBD work with my car? | BYKI',
    // The platforms only through app.platforms (ruling C37, R1 wave 1).
    description: 'Enter your car’s make, model, year and fuel to see whether BYKI OBD works with it. For petrol OBD2 cars. Works with {fact:app.platforms}.',
    ogAlt: 'BYKI. Is my car compatible with BYKI? A dark car with a vertical green line of light.',
    ogLine: 'Is my car compatible with BYKI?',
    ogLit: 'compatible',
    updated: '2026-12-31',
  },

  // 1. The opening on the stage (03b §6.3 Head).
  head: {
    title: 'Is my car compatible with BYKI?',
    lead: 'BYKI works with petrol cars that have an OBD2 port. Tell us about your car to see what we know about it.',
  },

  // 2. The checker (03b §6.3 "The form"; the key screen's three questions).
  form: {
    title: 'Your car', // [new] the checker's hidden heading
    q1: 'What car do you have?',
    q2: 'What year is your car?',
    q3: 'What fuel does it use?',
    make: 'Make',
    model: 'Model',
    year: 'Year',
    choose: 'Choose',
    otherMake: 'Other make',
    // The owner's item 9 (1 January 2027): why the make list does not decide the answer. True of the app: its protocol
    // search has no make of its own (verdict.js FIRST_MAKES).
    makeNote: 'BYKI reads the standard OBD2 system, not one made for a single brand. So the make does not change the answer: your car’s fuel and year do.',
    otherModel: 'Other model',
    unknownYear: 'I don’t know',
    origin: 'Where was it first sold?',
    origins: {
      new: 'Bought new in Malaysia',
      recond: 'Imported used (recond)',
      unsure: 'Not sure',
    },
    fuels: {
      petrol: 'Petrol',
      diesel: 'Diesel',
      hybrid: 'Petrol hybrid (not plug-in)',
      phev: 'Plug-in hybrid',
      ev: 'Electric',
    },
    vehicles: '{fact:cars.other}', // under the fuel question: the old site's engine table rows (772ca36 en.js:456-457)
    submit: 'Show the result',
    // R3 (the owner's item 4, 1 January 2027): the form's "Nothing you choose here is saved or sent." note is gone.
    noscript: 'The checker needs JavaScript. You can still check the port and the year below.', // [new] shown only without JavaScript, as the demo's line
    errors: {
      heading: 'Check these details', // 02 §9.14
      fuel: 'Choose the fuel your car uses.',
      year: 'Choose the year of your car, or I don’t know.',
      load: 'The checker could not load. Check your internet connection, then try again.', // [new] the checker data did not arrive
    },
  },

  // The verdict (03b §6.3 "Verdict copy" and "Shown with every verdict").
  verdict: {
    // How the car line orders its parts ("2016 Perodua Myvi"); the Malay puts the year last.
    carOrder: 'year make model',
    words: {
      tested: 'Tested',
      expected: 'Expected to work',
      untested: 'Not tested yet',
      no: 'Not supported',
    },
    why: {
      // 03b's line without "[the full check]", which waits for the owner's test records (Q10).
      tested: 'We tested BYKI on a {car} on {date}. BYKI connected and read the fault codes.',
      expected: 'Petrol cars from {year} normally have an OBD2 port that BYKI can read. We have not tested this model yet, so check that your car has the 16-pin port before you buy.', // [C10]
      hybrid: 'We have not tested BYKI on petrol hybrids yet, so we cannot say whether it will work with your car.',
      model: 'This model may use an older OBD2 protocol that we have not tested with BYKI OBD yet.', // [new] a model the data marks "not tested yet"
      older: 'Many cars from {year} use an older OBD2 protocol that we have not tested with BYKI OBD yet.', // [C10]
      unknown: 'Without the year, we cannot tell which OBD2 protocol your car uses. The year is on your car’s ownership certificate (geran).',
      recond: 'Cars from {year} that were imported used can work differently from cars sold new in Malaysia. We have not tested them yet.', // [C10]
      diesel: 'BYKI is for petrol cars only. It does not support diesel cars.',
      phev: 'BYKI does not support plug-in hybrids.',
      ev: 'BYKI does not support electric cars. They do not have an engine computer for BYKI to read.',
    },
    testedNote: 'Cars of the same model can differ, for example after an engine or computer change.',
    askFirst: 'Ask us before you buy.',
    noNext: 'BYKI OBD is not for this car. A workshop with the right scan tool can check it.',
    // Shown with every verdict: the platforms (ruling C37, R1 wave 1), then a pointer to #phone, which holds
    // the requirement block. The Android requirement is no longer the only phone line here.
    phone: 'The BYKI app works with {fact:app.platforms}. See the phone requirements below.',
    links: {
      port: 'How to find the OBD2 port',
      ask: 'Not sure? Ask us',
      change: 'Change your answers',
    },
    // R3 (the owner's item 4, 1 January 2027): the small print under every verdict ("This answer comes from the OBD2
    // standard and the year and fuel you chose. It is not a promise for each car of this model.") and the drawing's
    // caption ("The OBD2 port, seen from the front. Pins 4, 5 and 16 ... are connected in every OBD2 car.") are gone:
    // each verdict's own line says what was and was not tested, and #port says the port is the same in every OBD2 car.
    proof: {
      title: 'OBD2 port with pins 4, 5 and 16 highlighted', // the drawing's accessible name (not shown)
    },
    // The buy action (03 §1.3 and §4.8; rulings C29 and C30; src/pages/compatibility/order.js): until the store
    // opens it leads to the BYKI Community; in early access, to the code form on /adapter#order. {time} and {date}
    // come from /api/store, written as the buy module and /community write them (checkout.js buy.opening).
    order: {
      soon: 'Orders open soon.', // C29
      when: 'Orders open at {time}\u00A0MYT on {date}.', // C29 "Orders open {when}", as checkout.js buy.opening.when
      early: 'BYKI Community members can order from {time}\u00A0MYT on {date}, with the code shared in the group.', // C30, before_open while early access is on
      now: 'Members can order now with the code shared in the group.', // C30, early_access
      everyone: 'Everyone can order from {time}\u00A0MYT on {date}.', // C30, early_access, with opensAt
      paused: 'Ordering is paused.', // 02 §9.10 paused
      soldOut: 'BYKI OBD is sold out for now.', // 02 §9.10 sold_out, its first sentence
      reserved: 'All units are in checkout.', // 02 §9.10 all_reserved
      join: 'Join the BYKI Community', // C29
      code: 'Order with your code', // C30, early_access: to /adapter#order, as /community and Home's buy module say it
      // Open state only, never with Not supported (03b §6.3 item 3; 03b §6.2 State C). Hidden until Q16 sets the window.
      refund: 'If BYKI OBD does not work with your car, you can return it within {fact:refund.window} of delivery for a full refund. [Returns and refunds](/returns)',
    },
  },

  // 3. Find the OBD2 port (772ca36 en.js:440-446, without "Step 1").
  port: {
    title: 'Check that your car has an OBD2 port',
    lead: 'Look under the dashboard on the driver’s side, above the pedals or behind a small cover. The OBD2 port has 16 pins in two rows and has the same shape in every OBD2 car.', // [every car]
    text: 'If your car has a round plug or a smaller plug instead, it does not support OBD2.',
    // The generated picture (generated/manifest.md §1.3). R3 (the owner's item 4, his own example): no caption.
    alt: 'The OBD2 port under the dashboard on the driver’s side, beside the steering column and above the pedals',
  },

  // 4. What BYKI can read (772ca36 en.js:484-499; "On petrol OBD2 cars" from 03b; the self-tests line stays out while gated).
  reads: {
    title: 'What BYKI can read from your car',
    allLabel: 'On petrol OBD2 cars',
    all: [
      'Fault codes from the engine and emissions computers',
      'Whether the check-engine light is on',
      'Clearing those fault codes, with the engine off',
    ],
    someLabel: 'Depends on your car',
    some: [
      'Live readings. Each car reports a different set',
      'The vehicle identification number (VIN)',
    ],
    note: 'Anything your car does not report is shown in BYKI as Not checked.',
  },

  // 5. Phone requirements (772ca36 en.js:473-483). The first three rows are the requirement block of ruling C37
  // (R1 wave 1): the platforms, then one row per platform. Values are facts; a row whose fact is empty is left
  // out (the iPhone row waits for app.ios, owner input 9; the Internet row for app.offline, ruling C5).
  phone: {
    title: 'Phone requirements',
    rows: [
      { k: 'Works with', v: '{fact:app.platforms}' },
      { k: 'Android', v: '{fact:app.android}' },
      { k: 'iPhone', v: '{fact:app.ios}' },
      { k: 'Bluetooth', v: 'Bluetooth Low Energy (Bluetooth LE)', note: '{fact:app.bluetooth}' },
      // The neutral permission row (plan §4.6; ruling C37): no platform's own name for it in the value, and no
      // button label. The note keeps Android's names. Versions are facts (07 §6.5 item 6), so it says "older
      // versions".
      { k: 'Permission', v: 'Permission to find the adapter', note: 'Android calls it Nearby devices. On older versions of Android, Android also asks for Location to search for Bluetooth devices. BYKI does not read your location.' },
      { k: 'Internet', v: '{fact:app.offline}' },
    ],
  },

  // 7. OBD2 by year (772ca36 en.js:460-471, without the Europe diesel row).
  year: {
    title: 'Check the year of your car',
    lead: 'OBD2 became compulsory in different years in different markets. A newer car is more likely to support it.',
    market: 'Market',
    since: 'OBD2 required since',
    rows: [
      { market: 'United States', since: '1996' },
      { market: 'Europe, petrol cars', since: '2001' },
      { market: 'Malaysia', since: 'Varies by model' },
    ],
    text: 'Some cars have an OBD2 port but only use the manufacturer’s own protocol. This is more common in older, smaller models. If BYKI connects to the adapter but the car does not respond, the app tells you.',
  },

  // 8. Not sure? Shown only when a contact is set (772ca36 en.js:500-507).
  help: {
    title: 'Not sure about your car?',
    text: 'Send us the make, model and year of your car and we will check for you.',
    whatsapp: 'Ask on WhatsApp',
    message: 'Hi BYKI, will BYKI work with my car?',
    messageCar: 'Hi BYKI, will BYKI work with my car? It is a {car}, {fuel}.',
    support: 'Go to Support',
    obd2: 'About OBD2',
  },
};
