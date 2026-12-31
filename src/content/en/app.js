// Words for /app: the BYKI app, "The tour" (English). Owner: the app page builder. Shape: 07 §6.2 and
// docs/revamp/build/contracts.md §8. Plain data only. {fact:id} is filled at build time from src/content/facts.js;
// an empty fact makes its whole line null, and the page leaves that line or row out (03b §4.1 rule 2; ruling C10).
//
// Sources: 03b §6.5 (sections and changes), the old site 772ca36 src/content/en.js:200-355 (kept wording, 03 §5.2),
// 03 §6.2 (title and description; ruling C8), request assets-002 (ogLine, ogLit), 06 §3.6 and ruling C23 (the
// screens: alt prefix and caption). Ruling C37 (iOS is ready, R1 wave 1): phones only through {fact:app.platforms}
// and {fact:app.android}, the iPhone version only through {fact:app.ios}; the head's iPhone limit and the scope's
// Android-only row are gone; the store line is ruling C55's.
// [new] marks a line no document gives word for word (ruling C21).
// Ruling C5 keeps out: "no subscription" (app.price instead), "No account needed" and "without signing in or being
// online" (app.account and app.offline stay empty, so their rows hide), and Ask a mechanic as "a partner workshop"
// or "free" (ask.free stays empty, so its row hides). Brief gate 8: nothing about IM Readiness or Freeze Frame,
// so #tests is not on the page (the alias sends it to /obd2#tests). Gate 7: no readings count.
export default {
  // Ruling C37 (wave 1): the title, the description and the share card name both phones. The card cannot read a
  // fact, so if the owner reports a single store (plan §2.8), these lines and public/og/{en,ms}/app.jpg change.
  meta: {
    title: 'BYKI app for iPhone and Android: codes explained | BYKI',
    description: 'The free BYKI app works with the BYKI OBD adapter to check your car and explain fault codes in English or Malay. For iPhone and Android phones.',
    ogAlt: 'BYKI. The BYKI app for iPhone and Android. Bykie, the BYKI mascot, lit in green.',
    ogLine: 'The BYKI app for iPhone and Android',
    ogLit: 'for iPhone and Android',
    updated: '2026-12-31',
  },

  // 1. Head. The Play button only once site.playStore is set; "soon" only while it is empty (03 §5.2).
  head: {
    title: 'The BYKI app', // plan §4.3: the H1 names no platform; the phones come from {fact:app.platforms} below
    lead: 'The BYKI app works with the BYKI OBD adapter to read your car’s fault codes and engine data. It explains what it finds in plain language, in {fact:app.languages}. {fact:app.price}',
    // [new] C37's first requirement line, then 03 §4.7: the adapter is required, stated in the first screen. The
    // Android and iPhone lines are rows of #specifications (the iPhone row hides while app.ios is empty).
    req: 'Works with {fact:app.platforms}. You need the [BYKI OBD adapter](/adapter).',
    play: 'Get it on Google Play',
    // Ruling C55's store line, shown only while site.playStore is empty: an action, never "soon" alone.
    soon: 'The BYKI app is coming to Google Play and the App Store.',
    updates: 'Join the [BYKI Community](/community) to hear first.', // ruling C55 (C29: interest goes to the community until launch)
    guide: 'Read the user guide',
  },

  // 2. Try the app without an adapter (03b §6.5 row 2, P, Q8). gate is never shown: the section renders only
  // while the provisional fact app.sample is set, so the owner's go-live list covers it.
  sample: {
    gate: '{fact:app.sample}',
    title: 'Try the app without an adapter',
    text: 'No adapter yet? The app has a sample car with sample data, so you can see every screen first.',
  },

  // The screens (ruling C23): eight design images, four per language. Alt prefix from 06 A13; caption app.screens.
  screens: {
    caption: '{fact:app.screens}',
    checking: 'Design image of the BYKI app: checking a car, with 28 seconds left',
    results: 'Design image of the BYKI app: the Check Results screen, with no fault codes found and the cooling, battery and fuel readings',
    resultsOpen: 'Design image of the BYKI app: the Check Results screen, with the cooling and battery readings opened',
    service: 'Design image of the BYKI app: the Service screen, showing the distance to the next service',
    other: 'Design image of the BYKI app: the Check Results screen in Bahasa Malaysia',
  },

  // 3 to 12. The tour, in the order you use the app. Each feature: its name in the app (the H2), what it is,
  // how it works, and its facts as label and value rows.
  check: {
    title: 'Check my car',
    lead: 'A full check of fault codes, cooling, battery and fuel.',
    text: 'Tap Check my car. BYKI first reads the fault codes stored in your car, then monitors the engine. You can see each system as it is checked.',
    facts: [
      { k: 'Time', v: 'A check takes {fact:check.time}.' },
      { k: 'Reads', v: 'Fault codes and the check-engine light status' }, // 03b §6.5 row 3 (launch fixes §14)
      { k: 'Checks', v: 'Cooling, battery and fuel: {fact:check.count} in total' },
      { k: 'Engine off', v: '{fact:check.engineOff}' },
    ],
  },
  results: {
    title: 'Check Results',
    lead: 'Results for engine, cooling, battery and fuel.',
    text: 'The results screen lists each system with its status. Tap a system to see the reading behind the result and the normal range for that reading.',
    facts: [
      { k: 'Normal', v: 'Shown with a green dot. No action is needed.' },
      { k: 'Needs a look', v: 'Moved to the top of the list and opened for you' },
      { k: 'Not checked', v: '{fact:check.notChecked}' },
    ],
  },
  codes: {
    title: 'Fault codes',
    lead: 'Fault code meanings, symptoms and causes.',
    text: 'Tap a fault code to see what it means, the symptoms you may notice, the common causes and how soon you should act.', // 03b §6.5 row 5: without "on your make of car"
    facts: [
      { k: 'Confirmed', v: 'The car has detected the fault enough times to be sure' },
      { k: 'Pending', v: 'Detected once. It may become confirmed.' },
      { k: 'Permanent', v: 'Stays until the car passes its own tests.', note: 'A scanner cannot clear it.' },
      { k: 'Clear codes', v: '{fact:codes.clear}' },
    ],
    limit: '{fact:codes.limit}',
    link: 'How to read a fault code',
  },
  live: {
    title: 'Live Data',
    lead: 'Engine readings shown against their normal range.',
    text: 'Live Data helps you answer common questions: is the engine at the right temperature, is the battery charging, is the fuel mixture correct. Tap a reading to see a graph of its last two minutes.',
    facts: [
      { k: 'Top of the page', v: 'Any reading that is outside its normal range' },
      { k: 'Reading details', v: 'What the reading is, its normal range, and what high or low values mean' },
      { k: 'All readings', v: '{fact:live.readings}' }, // 03b §6.5 row 6: no count
    ],
  },
  drive: {
    title: 'Drive Mode',
    lead: 'A display for use while driving.',
    text: 'Drive Mode shows speed, engine load and coolant temperature in large type. It also shows your driving style as Eco, Normal or Power.',
    facts: [
      { k: 'Trip', v: 'Distance, time and share of Eco driving' },
      { k: 'Screen', v: 'Can stay on while you drive' },
    ],
    note: 'Mount your phone and keep your eyes on the road.',
  },
  ask: {
    title: 'Ask a mechanic',
    lead: 'Send your results to a mechanic on WhatsApp.',
    text: 'Type your question and attach your check. BYKI opens WhatsApp with the message ready.',
    facts: [
      { k: 'What is sent', v: 'Your question, your name, and your check results if you attach them' },
      { k: 'Before sending', v: 'You can read the whole message' },
      { k: 'Sending', v: '{fact:ask.send}' },
      { k: 'Cost', v: '{fact:ask.free}' }, // [new] hidden until the owner confirms ask.free (ruling C5; 03b §6.5 row 8)
      { k: 'Your details', v: '{fact:ask.details}' }, // [new] label
    ],
  },
  service: {
    title: 'Service and History',
    lead: 'Service reminder and check history.',
    text: 'Enter the date and odometer reading of your last service, and BYKI counts down to the next one. Every completed check is saved so you can open it again later.',
    facts: [
      { k: 'Service interval', v: '{fact:service.interval}' },
      { k: 'History', v: 'Each check with its fault codes, readings and date' },
    ],
  },
  language: {
    title: 'Languages',
    lead: 'Available in {fact:app.languages}.',
    text: 'You can change the language in Settings at any time.',
    facts: [
      { k: 'Fault codes', v: '{fact:app.bmCodes}' },
    ],
  },
  privacy: {
    title: 'Privacy',
    lead: '{fact:app.storage}.',
    facts: [
      { k: 'Account', v: '{fact:app.account}' }, // hidden until the owner confirms app.account (ruling C5)
      { k: 'Sharing', v: 'Only what you choose to send on WhatsApp' },
      { k: 'Deleting', v: '{fact:app.delete}' },
    ],
    link: 'Privacy policy', // shown once /privacy is published
  },

  // 13. Specifications (03b §6.5 row 13): no protocols row, no freeze frame, no counts.
  spec: {
    title: 'BYKI app specifications',
    lead: 'The readings available depend on what your car reports. Anything your car does not report is shown as Not checked.',
    rows: [
      // C37's requirement block as rows, labelled as on /compatibility: the iPhone row hides while app.ios is
      // empty (owner input 9).
      { k: 'Works with', v: '{fact:app.platforms}' },
      { k: 'Android', v: '{fact:app.android}' },
      { k: 'iPhone', v: '{fact:app.ios}' },
      { k: 'Languages', v: '{fact:app.languages}' },
      // C37's neutral permission line (plan §4.3): no button label, because the iPhone's prompt may not say "Allow".
      { k: 'Connection', v: 'Bluetooth Low Energy', note: 'The first time you connect, allow BYKI to find the adapter when your phone asks.' },
      { k: 'Adapter', v: '[BYKI OBD](/adapter)' },
      { k: 'Fault codes', v: '{fact:codes.types}', note: 'Check-engine light status · Clear codes' },
      { k: 'Code library', v: '{fact:codes.library}' },
      { k: 'Readings', v: '{fact:live.readings}' },
      { k: 'Engine checks', v: 'Cooling, battery and fuel: {fact:check.count} in total' },
      { k: 'Units', v: 'km/h, °C, km, V' },
      { k: 'Account', v: '{fact:app.account}' },
      { k: 'Internet', v: '{fact:app.offline}' },
      { k: 'Price', v: '{fact:app.price}' },
    ],
  },

  // 14. What BYKI reads and what it does not (03b §6.1 section 7 patches; the self-tests line is gated).
  scope: {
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

  // The Play band (02 §12): only once site.playStore is set.
  band: {
    line: 'The BYKI app is on Google Play.', // [new]
    text: '{fact:app.price}',
  },
};
