// Words for the guide route (English). Owner: the page builder; meta by the foundation. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// Meta source: 03 §6.2 (ruling C8); ogLine and ogLit: request assets-002.
// Page words: 03b §6.7, keeping the old guide (772ca36 src/content/en.js:510-645) and adapter.care (412-421), with
// launch fixes §7 (connect, the PIN item), §13 (no "on your make of car"), §14 (the clearing note), §15 (Drive Mode)
// and §16 (clearing with the engine off), and 03b §5 row 22 (plugged in). Marked here:
// - [new]: a line no document gives word for word (ruling C21);
// - [Q7]: the old line named the adapter's Power light; the lights are provisional until the owner confirms the
//   retail unit (facts.js adapter.lights), so the light is left out;
// - [C5]: Ask a mechanic is not called free or a partner workshop until the owner confirms (facts.js ask.*).
// Bluetooth names, PINs and other adapter facts come only as {fact:id} (brief gate 3).
// iOS (ruling C37, R1 wave 1, 31 December 2026): the permission lines are neutral (C37's permission line: no
// platform's permission name and no button label), and the store line names both stores with C55's action.
// R1 wave 2 (31 December 2026, rulings C47 and C55): the store line links to /community; once a store link is set,
// #start shows the links that are set, as text (start.stores: the badges' own words), never the badges.
export default {
  meta: {
    title: 'BYKI user guide: set up and use BYKI OBD | BYKI',
    description: 'Plug in BYKI OBD, connect it in the BYKI app, check your car, read the results and fix connection problems, step by step.',
    ogAlt: 'BYKI. BYKI user guide.',
    ogLine: 'BYKI user guide',
    ogLit: 'user guide',
    updated: '2026-12-31',
  },

  head: {
    h: 'BYKI user guide',
    lead: 'How to set up BYKI OBD and use each feature of the BYKI app.', // R3 (the owner's item 4): "The sections follow the order in which you will use them." is gone
  },

  // #start: the method line once (03b §3, matching the box's quick-start card), then the three steps.
  start: {
    nav: 'Getting started',
    h: 'Getting started',
    method: 'Plug in. Scan. Understand.', // the method line stays in English on both pages until N-1 is approved (03b §3)
    methodLang: 'en',
    steps: [
      {
        title: 'Plug in BYKI OBD',
        text: 'The OBD2 port is under the dashboard on the driver’s side: [see where to find it](/compatibility#port). The adapter only fits one way.', // [Q7] [new] the port link (ruling C22)
      },
      {
        title: 'Open the BYKI app and add your car',
        text: 'Enter the make, model and year once. BYKI uses the make to show the correct meaning of manufacturer fault codes.',
      },
      {
        title: 'Tap Check my car',
        text: 'The check takes {fact:check.time}.', // the old line said the same, with the time typed
      },
    ],
    // Once a store link is set (site.appStore, site.playStore): the links that are set, App Store first, in the
    // badges' own words (docs/revamp/build/badges.md §4 and §8). C47: no badge here.
    stores: {
      appStore: 'Download on the App Store',
      playStore: 'Get it on Google Play',
    },
    soon: 'The BYKI app is coming to Google Play. Join the [BYKI Community](/community) to hear first.', // C55's store line, with its action, while no store link is set; Google Play only (the owner, 1 January 2027, item 11)
    iphone: 'On iPhone? The iPhone app is in testing before its App Store release: [join as a tester](/iphone).', // the tester line (item 11), under the store line or links while site.appStore is empty
    sampleGate: '{fact:app.sample}', // never shown: the line below renders only while this provisional fact is set (Q8)
    sample: 'No adapter yet? Open the app and choose Sample car.',
    link: 'Check if your car is compatible',
  },

  connect: {
    nav: 'Connecting',
    h: 'Connecting to the adapter',
    text: 'Turn the ignition on, open the BYKI app and tap Connect. Your phone lists the adapters it finds. Choose {fact:adapter.bluetoothName}. When the car has answered, the home screen shows Connected in green.',
    facts: [
      { k: 'Adapter name', v: 'BYKI OBD appears as {fact:adapter.bluetoothName} in the BYKI app' },
      { k: 'First connection', v: 'Allow BYKI to find the adapter when your phone asks' }, // C37's neutral permission line
      { k: 'Later connections', v: 'BYKI remembers your adapter. Tap Connect and it reconnects' },
      { k: 'PIN', v: 'Not needed for {fact:adapter.bluetoothName}. If your phone asks for a PIN, see [Troubleshooting](/guide#trouble-pin) below' },
    ],
  },

  check: {
    nav: 'Checking your car',
    h: 'Checking your car',
    text: 'Check my car reads the fault codes stored in your car, then watches the engine. The check takes {fact:check.time}. Leave the engine idling until the check is finished.',
    facts: [
      { k: 'Engine running', v: 'Full check: fault codes, cooling, battery and fuel' },
      { k: 'Engine off', v: 'Fault codes only. The other checks need a running engine' },
      { k: 'Cold engine', v: 'The cooling check needs a warm engine. BYKI tells you if the engine is still cold' },
      { k: 'Best time to check', v: 'After a drive, with the car parked and the engine idling' },
    ],
  },

  results: {
    nav: 'Understanding the results',
    h: 'Understanding the results',
    text: 'The results list four systems: Engine, Cooling, Battery and Fuel. A system that needs attention is moved to the top and opened. Tap any system to see the reading behind the result and its normal range.',
    facts: [
      { k: 'Normal', v: 'The reading is within its normal range' },
      { k: 'Needs a look', v: 'A reading is outside its normal range, or a fault code is stored' },
      { k: 'Not checked', v: 'BYKI could not check this system. The reason is shown' },
    ],
    codesH: 'Fault codes',
    codesText: 'Tap a fault code to open it. BYKI shows what the code means, the symptoms you may notice, the common causes and how soon to act. {fact:codes.limit}',
    codeFacts: [
      { k: 'Confirmed', v: 'The car has detected the fault enough times to be sure. The check-engine light is usually on' },
      { k: 'Pending', v: 'Detected once. If it does not happen again, the car removes it' },
      { k: 'Permanent', v: 'Stays until the car passes its own tests after a repair' },
    ],
    link: 'How to read a fault code',
  },

  clear: {
    nav: 'Clearing fault codes',
    h: 'Clearing fault codes',
    text: 'Clearing erases the stored fault codes and turns the check-engine light off. It does not repair the fault. If the fault is still present, the code and the light will come back.',
    steps: [
      { title: 'Park the car, switch the engine off and leave the ignition on', text: 'BYKI clears fault codes only with the engine off.' },
      { title: 'Open the check results and tap Clear codes', text: 'BYKI asks you to confirm first.' },
      { title: 'Drive as usual', text: 'The car repeats its self-tests over the next few days.' },
    ],
    note: 'Clearing also resets the emission self-tests. They take a few days of normal driving to complete again, so avoid clearing codes just before a vehicle inspection.',
  },

  live: {
    nav: 'Using Live Data',
    h: 'Using Live Data',
    text: 'Live Data shows engine readings while the engine runs. Each reading is drawn on a scale with its normal range marked in green.',
    facts: [
      { k: 'Top of the page', v: 'Any reading that is outside its normal range' },
      { k: 'Tap a reading', v: 'Shows its last two minutes, its normal range, and what high and low values mean' },
      { k: 'All readings', v: 'Lists every reading your car reports, in groups' },
      { k: 'Pause', v: 'Freezes the display so you can read the values' },
    ],
    link: 'What each reading means',
  },

  drive: {
    nav: 'Using Drive Mode',
    h: 'Using Drive Mode',
    texts: [
      'Drive Mode is a simplified display for driving. It shows one large number, three readings and your driving style: Eco, Normal or Power. Below these it shows the distance, time and share of Eco driving for the current trip.',
      'Drive Mode describes your driving. It is not a check of the car, so use Check my car to check the cooling system and the battery. Mount your phone before you set off, and keep your eyes on the road.',
    ],
  },

  ask: {
    nav: 'Asking a mechanic',
    h: 'Asking a mechanic',
    text: 'Ask a mechanic opens WhatsApp with your question and your check ready to send.', // [C5] [new]
    steps: [
      { title: 'Type your question', text: 'Describe what you see, hear or feel.' },
      { title: 'Attach your check', text: 'The mechanic can then see the same fault codes and readings.' },
      { title: 'Press Send in WhatsApp', text: '{fact:ask.send}' },
    ],
    details: '{fact:ask.details}',
  },

  service: {
    nav: 'Service and History',
    h: 'Service reminder and History',
    text: 'In Service, enter the date and odometer reading of your last service. BYKI then shows the distance and time left until the next service is due.',
    facts: [
      { k: 'Interval', v: '{fact:service.interval}' },
      { k: 'History', v: 'Every completed check is saved and can be opened again' },
      { k: 'Copy', v: 'A check can be copied as text and pasted into a message or a note' },
    ],
  },

  // #trouble: one item per problem, each with its own id (03 §1.4), shown open so a link from Support lands on the answer.
  trouble: {
    nav: 'Troubleshooting',
    h: 'Troubleshooting',
    items: [
      {
        id: 'not-found',
        q: '{fact:adapter.bluetoothName} does not appear in the list',
        a: 'Unplug the adapter, plug it in again, wait five seconds and search again in the BYKI app, not in your phone’s Bluetooth settings. Make sure Bluetooth is on and that BYKI is allowed to find the adapter.', // [Q7] C37: the permission without a platform's name
      },
      {
        id: 'pin',
        q: 'My phone asks for a PIN, or shows the adapter under another name', // [new] launch fixes §7, without the typed Classic name
        a: 'You do not need to pair the adapter in your phone’s Bluetooth settings. Those settings show the adapter’s other mode, which the BYKI app does not use ({fact:adapter.classic}). If you paired it there, unpair it. Then open the BYKI app, tap Connect and choose {fact:adapter.bluetoothName}.',
      },
      {
        id: 'no-response',
        q: 'BYKI connects, but the car does not respond',
        a: 'Turn the ignition on. Most cars only respond when the ignition is on or the engine is running. If the car still does not respond, it may not support OBD2.',
        link: 'Check compatibility',
      },
      {
        id: 'drops',
        q: 'The connection drops while driving',
        a: 'Push the adapter fully into the port and keep your phone inside the car. Close any other app that uses the adapter, because the adapter works with one app at a time.',
      },
      {
        id: 'not-checked',
        q: 'Some systems show Not checked',
        a: 'With the engine off, BYKI can only read fault codes. Start the engine and check again. A system also shows Not checked if your car does not report the reading that the check needs.',
      },
      {
        id: 'code-returns',
        q: 'A fault code came back after I cleared it',
        a: 'Clearing a code does not repair the fault. If the fault is still present, the car stores the code again. Ask a mechanic to find the cause.',
      },
      {
        id: 'permanent',
        q: 'A fault code cannot be cleared',
        a: 'It is a permanent code. The car removes it by itself after the repair, once its own tests pass. This usually takes a few days of normal driving.',
      },
      {
        id: 'light-no-code',
        q: 'The check-engine light is on but BYKI finds no fault code',
        a: 'Check again with the engine running. If the light stays on and no code is found, the fault may be in a system that OBD2 does not cover. A workshop scan tool can read those systems.',
      },
    ],
    link: 'More help on the Support page',
  },

  // #care (new, 03b §6.7): adapter.care moves here; the parked line follows 03b §5 row 22 until Q10.
  care: {
    nav: 'Looking after the adapter',
    h: 'Looking after the adapter',
    items: [
      'Plug in and remove the adapter only when the car is parked.',
      'The OBD2 port has power even when the engine is off, so the adapter uses a little battery power while the car is parked. If the car will be parked for more than a few days, unplug it.',
      'Keep the adapter dry. It is made for use inside the cabin.',
      'Remove the adapter before a workshop connects its own scan tool.',
    ],
  },

  safety: {
    nav: 'Safety',
    h: 'Safety',
    items: [
      'Do not use your phone while driving. Mount it, or ask a passenger to use it.',
      'Only run the engine in a well-ventilated place, never in a closed garage.',
      'If a red warning light appears on your dashboard, stop safely first, then check.',
      'BYKI gives you information. It does not replace an inspection by a mechanic.',
    ],
  },
};
