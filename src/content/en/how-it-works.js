// Words for /how-it-works: how a reading travels from the engine computer to plain words, "The diagram"
// (English). Owner: the how-it-works page builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// An empty fact makes its whole line null, and the page leaves that line out (03b §4.1 rule 2; ruling C10).
// Lines marked [NR] in the Malay file need a native Malay speaker (03b §8).
// Sources: 03b §6.6 (H1, lead, path labels, caption, the adapter and app sentences, the sections and links),
// the old site's words that 03 §5.2 maps here (git show 772ca36:src/content/en.js: connector, home.check,
// app.spec.lead, guide.check.facts, app.features.results, app.features.privacy, app.scope, obd2.socket.after),
// 03 §1.4 (the anchors), 02 §12.3 (the "not read" words), 03 §6.2 (title and description; ruling C8) and
// request assets-002 (ogLine, ogLit). [new] marks a line no document gives word for word (ruling C21).
// Kept out: "without signing in" and "without internet" (ruling C5; app.account and app.offline are empty),
// "health score" (the content check bans the phrase even in a denial, so the 03b line is reworded) and the
// protocol list (adapter.protocols is empty until bench-tested).
export default {
  meta: {
    title: 'How BYKI OBD reads your car’s fault codes | BYKI',
    description: 'How BYKI OBD gets data from your car’s OBD2 port to the BYKI app, what a check reads, what the results mean and what BYKI cannot read.',
    ogAlt: 'BYKI. How BYKI reads your car. Green signal waves on black.',
    ogLine: 'How BYKI reads your car',
    ogLit: 'reads your car',
    updated: '2026-12-31',
  },

  // 1. H1 and lead (03b §6.6 row 1)
  head: {
    title: 'How BYKI reads your car',
    lead: 'Your car’s engine computer watches its sensors and stores a fault code when something is out of range. BYKI reads those codes and readings through the OBD2 port and explains them in plain words.',
  },

  // "On this page" (03 §2.6), in the page's order. [new]
  nav: [
    { id: 'path', label: 'The path' },
    { id: 'port', label: 'The adapter' },
    { id: 'check', label: 'The check' },
    { id: 'results', label: 'The results' },
    { id: 'data', label: 'Your data' },
    { id: 'limits', label: 'Limits' },
  ],

  // 2. The path (#path): the labels and caption are 03b's; the title and each step's line are [new].
  // The Bluetooth LE line spells the name out, its first mention on the page (03b §2).
  path: {
    title: 'From the engine computer to plain words',
    steps: [
      { title: 'Engine computer', text: 'Watches the sensors and stores fault codes.' },
      { title: 'OBD2 port', text: 'The standard port under the dashboard.' },
      { title: 'BYKI OBD', text: 'The adapter. It asks the car for codes and readings.' },
      { title: 'Bluetooth LE', text: 'Bluetooth Low Energy carries the answers to your phone.' },
      { title: 'BYKI app', text: 'Compares each reading with its normal range.' },
      { title: 'Plain-language result', text: 'A word for each system, and what it means.' },
    ],
    caption: 'Simplified.',
  },

  // 3. What the adapter does (#port, the port drawing with pins 4, 5 and 16). text is 03b's; pins keeps
  // obd2.socket.after in other words, so /obd2 says it in full once. It says "every OBD2 port", not "every
  // OBD2 car": it sits beside "Check compatibility", far above cars.no, and 03b §2.5 bans "every car".
  // caption is the old connector line.
  port: {
    title: 'What the adapter does',
    text: 'BYKI OBD takes its power from pin 16 of the OBD2 port, asks the car for its fault codes and readings using OBD2, and passes the answers to the app by Bluetooth LE.',
    pins: 'Pins 4 and 5 are ground, and pin 16 is battery power. All three are connected in every OBD2 port, and pin 16 has power even when the ignition is off.',
    drawing: 'The OBD2 port seen from the front, with pins 4, 5 and 16 highlighted', // [new] the drawing's name
    caption: 'OBD2 port: 16 pins in two rows',
    more: 'More about the OBD2 port', // [new]
  },

  // The link between the adapter and the phone (the signal waves, 06 §3.5 W1). [new]. The platforms come
  // only from app.platforms (ruling C37); the iPhone "limit" line went in R1 wave 1 (plan §4.5).
  link: {
    title: 'From the adapter to your phone',
    text: 'The adapter passes the car’s answers to the BYKI app by Bluetooth LE, a short-range wireless link. The app works with {fact:app.platforms}.',
  },

  // 4. What the app does with the answers (#check). text is 03b's sentence split in two, with the fact for
  // the minute (check.time already says "with the engine running"); the rows are home.check's; spec holds
  // codes.library and app.bmCodes (03b).
  check: {
    title: 'What the app does with the answers',
    text: 'The app reads the confirmed, pending and permanent fault codes your car has stored. Then, for {fact:check.time}, it compares each reading with its normal range. Each fault code is explained from the app’s own library.',
    reads: 'What BYKI reads', // [new] the heading of the hairline rows on paper (02 §5, AVATR: the "What BYKI reads" ledger)
    covers: 'A check covers four systems, with {fact:check.count} in all.', // [new]
    rows: [
      { title: 'Engine', desc: 'Fault codes and the check-engine light' },
      { title: 'Cooling', desc: 'Coolant temperature and warm-up' },
      { title: 'Battery', desc: 'Charging voltage while the engine runs' },
      { title: 'Fuel', desc: 'Fuel mixture and fuel control' },
    ],
    spec: [
      { k: 'Code library', v: '{fact:codes.library}' },
      { k: 'Languages', v: '{fact:app.languages}', note: '{fact:app.bmCodes}' },
    ],
  },

  // 5. What the results mean (#results): the three statuses (app.features.results and guide.results, reworded
  // so the Guide says them in full once), the coolant ruler (sample data, 02 §3: 88 °C in its normal range),
  // "where, not which part" (codes.limit) and why some results say Not checked (app.spec.lead, reworded, and
  // guide.check.facts).
  results: {
    title: 'What the results mean',
    lead: 'Each of the four systems gets one result, shown as a dot and a word.', // [new]
    states: [
      { word: 'Normal', text: 'The reading is in its normal range. No action is needed.' },
      { word: 'Needs a look', text: 'A reading is out of its normal range, or a fault code is stored. It moves to the top of the list.' },
      { word: 'Not checked', text: '{fact:check.notChecked}' },
    ],
    ruler: {
      label: 'Coolant',
      figure: '88',
      unit: '°C',
      state: 'Normal',
      caption: 'Coolant 88\u00A0°C, normal. Normal range {fact:live.coolant}. Sample data, shown the way the app shows it.',
    },
    limit: '{fact:codes.limit}',
    why: {
      title: 'Why a result can say Not checked',
      text: 'Each car reports its own set of readings. Anything your car does not report is shown as Not checked.',
      rows: [
        { k: 'Engine running', v: 'The full check: fault codes, cooling, battery and fuel.' },
        { k: 'Engine off', v: '{fact:check.engineOff} The other checks need a running engine.' },
        { k: 'Cold engine', v: 'The cooling check needs a warm engine. BYKI tells you if the engine is still cold.' },
        { k: 'Best time to check', v: 'After a drive, with the car parked and the engine idling.' },
      ],
    },
  },

  // 6. What stays on your phone (#data): app.features.privacy, without its sign-in and offline claims (C5).
  // The privacy link shows once /privacy is published.
  data: {
    title: 'What stays on your phone',
    lead: '{fact:app.storage}.',
    rows: [
      { k: 'Sharing', v: 'Only what you choose to send on WhatsApp. {fact:ask.send}' },
      { k: 'Deleting', v: '{fact:app.delete}.' },
    ],
    link: 'Privacy policy',
  },

  // 7. What BYKI cannot do (#limits): the "not read" ledger in big words (02 §12.3) with scope.notRead, then
  // the cars BYKI is not for (03 §5.2 adds diesel and plug-in hybrids), app.scope's coding line and 03b's
  // last line without the banned phrase.
  limits: {
    title: 'What BYKI cannot do',
    lead: 'BYKI reads the engine and emissions systems, which is what OBD2 was made for. It does not read the rest of the car.', // [new], from obd2.what
    words: ['ABS', 'Airbag', 'Immobiliser', 'Gearbox', 'Body'],
    notRead: '{fact:scope.notRead}',
    more: [
      '{fact:cars.no}',
      'BYKI does not do coding, programming or service resets.',
      'BYKI gives each system its own result, not one score for the whole car. It does not estimate repair prices.',
    ],
  },

  // The end: the demo (03 §4.8) and "About OBD2" (03b §6.6 links). title and text are [new].
  end: {
    title: 'See a full check for yourself',
    text: 'The demo walks through a check with sample data, one step at a time.',
    obd2: 'About OBD2',
  },
};
