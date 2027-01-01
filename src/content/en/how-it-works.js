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
// R1+ (plan 4.5; ruling C57): cut to about 450 words (at most 470, counted with tools/lib/words.mjs), the
// `link` composition (K1, the waves, a phone with the checking screen) and the #check fan with three callouts.
// Scope words follow scope.reads, scope.notRead and app.bmCodes: never "every code", "each code" or "all faults".
// Kept out: "without signing in" and "without internet" (ruling C5; app.account and app.offline are empty),
// "health score" (the content check bans the phrase even in a denial) and the protocol list
// (adapter.protocols is empty until bench-tested).
export default {
  meta: {
    title: 'How BYKI OBD reads your car’s fault codes | BYKI',
    description: 'How BYKI OBD gets data from your car’s OBD2 port to the BYKI app, what a check reads, what the results mean and what BYKI cannot read.',
    ogAlt: 'BYKI. How BYKI reads your car. Green signal waves on black.',
    ogLine: 'How BYKI reads your car',
    ogLit: 'reads your car',
    updated: '2026-12-31',
  },

  // 1. H1 and lead (03b §6.6 row 1, cut for R1+)
  head: {
    title: 'How BYKI reads your car',
    lead: 'Your car’s engine computer stores a fault code when something is out of range. BYKI reads the codes and readings through the OBD2 port.',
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
      { title: 'Engine computer', text: 'Stores fault codes.' },
      { title: 'OBD2 port', text: 'Under the dashboard.' },
      { title: 'BYKI OBD', text: 'Asks the car for codes and readings.' },
      { title: 'Bluetooth LE', text: 'Bluetooth Low Energy, to your phone.' },
      { title: 'BYKI app', text: 'Compares readings with their normal ranges.' },
      { title: 'Plain-language result', text: 'A word for each system.' },
    ],
    // R3 (the owner's item 4, 1 January 2027): no caption under the path ("Simplified." explained the drawing).
  },

  // 3. What the adapter does (#port, the port drawing with pins 4, 5 and 16). text is 03b's, cut; the pins
  // line is folded into it (obd2.socket.after says it in full on /obd2). R3 (the owner's item 4): the drawing's
  // caption ("OBD2 port: 16 pins in two rows", the old connector line) is gone; /obd2 and /compatibility#port say it.
  port: {
    title: 'What the adapter does',
    text: 'BYKI OBD takes power from pin 16 and asks the car for codes and readings. Pins 4 and 5 are ground.',
    drawing: 'The OBD2 port, pins 4, 5 and 16 highlighted', // [new] the drawing's name
    more: 'More about the OBD2 port', // [new]
  },

  // The link between the adapter and the phone (plan 4.5, Concept B "The voice"): K1, the signal waves and a
  // phone with the checking screen. [new]. The platforms come only from app.platforms (ruling C37).
  link: {
    title: 'From the adapter to your phone',
    text: 'The answers reach the BYKI app by Bluetooth LE, a short-range wireless link.',
    works: 'Works with {fact:app.platforms}.',
  },

  // The design screens (ruling C23): the alt prefix. No note: the owner removed it (31 December 2026, about 23:05).
  screens: {
    checking: 'Design image of the BYKI app: checking a car',
    results: 'Design image of the BYKI app: the results, no fault codes found',
    resultsOpen: 'Design image of the BYKI app: the results, readings opened',
  },

  // 4. What the app does with the answers (#check): the fan of three screens and the plan's three callouts,
  // word for word (plan 4.5). Then, on paper, what BYKI reads: the four systems as hairline rows.
  check: {
    title: 'What the app does with the answers',
    text: 'A check takes {fact:check.time}.',
    calls: [
      'Reads the engine’s stored fault codes',
      'Compares each reading with its normal range',
      'Explains common codes in plain words',
    ],
    reads: 'What BYKI reads', // [new] the heading of the hairline rows on paper (02 §5)
    covers: 'Four systems, {fact:check.count} in all.', // [new]
    rows: [
      { title: 'Engine', desc: 'Fault codes and the check-engine light' },
      { title: 'Cooling', desc: 'Coolant temperature' },
      { title: 'Battery', desc: 'Charging voltage' },
      { title: 'Fuel', desc: 'Fuel mixture' },
    ],
  },

  // 5. What the results mean (#results): the three statuses, the coolant ruler (sample data, 02 §3: 88 °C in its
  // normal range; ruler.test.js keeps it in step), "where, not which part" (codes.limit) and why some results
  // say Not checked.
  results: {
    title: 'What the results mean',
    states: [
      { word: 'Normal', text: 'In its normal range.' },
      { word: 'Needs a look', text: 'Out of range, or a fault code is stored.' },
      { word: 'Not checked', text: '{fact:check.notChecked}' },
    ],
    ruler: {
      label: 'Coolant',
      figure: '88',
      unit: '°C',
      state: 'Normal',
      caption: '88\u00A0°C, normal. Normal range {fact:live.coolant}.',
    },
    limit: '{fact:codes.limit}',
    why: {
      title: 'Why a result can say Not checked',
      rows: [
        { k: 'Engine off', v: '{fact:check.engineOff}' },
        { k: 'Cold engine', v: 'The cooling check needs a warm engine.' },
      ],
    },
  },

  // 6. What stays on your phone (#data): app.features.privacy, without its sign-in and offline claims (C5).
  // The privacy link shows once /privacy is published.
  data: {
    title: 'What stays on your phone',
    lead: '{fact:app.storage}.',
    rows: [
      { k: 'Sharing', v: '{fact:ask.send}' },
      { k: 'Deleting', v: '{fact:app.delete}.' },
    ],
    link: 'Privacy policy',
  },

  // 7. What BYKI cannot do (#limits): scope.reads in a sentence, the "not read" ledger in big words (02 §12.3)
  // with scope.notRead (Home's old ledger points here), the cars BYKI is not for and app.scope's coding line.
  limits: {
    title: 'What BYKI cannot do',
    lead: 'BYKI reads the engine and emissions systems only.', // [new], scope.reads in a sentence
    words: ['ABS', 'Airbag', 'Immobiliser', 'Gearbox', 'Body'],
    notRead: '{fact:scope.notRead}',
    more: [
      '{fact:cars.no}',
      'BYKI does not do coding, programming or service resets.',
    ],
  },

  // The end: the demo (03 §4.8) and "About OBD2" (03b §6.6 links). title and text are [new].
  end: {
    title: 'See a full check for yourself',
    text: 'Six steps with sample data.',
    obd2: 'About OBD2',
  },
};
