// Home words (English). Owner: the Home page builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; a line whose fact is empty
// arrives as null and is hidden (ruling 16).
// Source: 03b §6.1 ("The reveal"), with rulings 14 and 15, C5 (claims without a fact stay out), C10 and C20
// (the quick check prints no year threshold and invents no cars), C16 (the band line), C19 and C21.
// The old site's lines kept by 03 §5 (772ca36 src/content/en.js): home.check, home.codes, home.close.h,
// home.start.link, app.scope (patched), obd2.light.h, adapter.fitting.link, connector.plain and support.car's
// question.
// [new] marks an interface string no document supplies (ruling C21).
// Ruling C37 (iOS is ready, 31 December 2026): phones are named only through {fact:app.platforms} and
// {fact:app.android}, so a change of store state (the two-store rule, plan §2.8) never touches this file. The
// title names no platform for the same reason. The hero's iPhone limit and the ledger's iPhone row are gone.
export default {
  meta: {
    title: 'BYKI OBD | OBD2 car scanner and free app',
    description: 'Plug BYKI OBD into your car’s OBD2 port. The free BYKI app reads engine fault codes and explains them in plain English or Malay. For petrol cars.',
    ogAlt: 'BYKI. Kereta anda ada suara. (Your car has a voice.) A green light arrow on black.',
    ogLine: 'Kereta anda ada suara.',
    ogLit: 'ada suara.',
    updated: '2026-12-31',
  },

  // 1. Hero. The promise stays Malay on both versions (ruling 14); the page sets lang="ms" on it.
  // The requirement line is plan §4.1's; no limit line follows it (C37).
  hero: {
    title: 'Kereta anda ada suara.',
    lit: 'ada suara.',
    lead: 'When the check-engine light comes on, BYKI reads the fault codes your car has stored and explains them in plain English or Bahasa Malaysia. A check takes about one minute, with the BYKI OBD adapter and the free BYKI app.',
    req: '{fact:adapter.cars}\u00A0· Works with {fact:app.platforms}\u00A0· {fact:app.languages}', // a no-break space keeps each dot at the end of its line
  },

  // 2. The light is on (#why): the page's one XL readout.
  light: {
    label: 'Check-engine light',
    figure: 'On',
    title: 'The check-engine light is on. What does it mean?',
    text: 'It means the engine computer has stored a fault code. If the light stays on, the car is usually safe to drive, but have the code read soon. If the light is flashing, reduce speed and have the car checked immediately.',
    link: 'What the check-engine light means',
  },

  // The method line, once, to introduce the three chapters. English on both versions until N-1 (03b §3).
  method: 'Plug in. Scan. Understand.',
  methodLit: 'Understand.',

  // 3. Chapter 1 (#plug-in). Ruling C5: no "no battery"; the power line is the old site's.
  plug: {
    title: 'Plug BYKI OBD into your car',
    text: 'The OBD2 port is under the dashboard on the driver’s side. BYKI OBD fits one way only and takes its power from the car. Turn the ignition on and connect in the BYKI app. There is no PIN to enter.',
    port: 'OBD2 port with pins 4, 5 and 16 highlighted',
    caption: 'OBD2 port: 16 pins in two rows',
    link: 'How to find the OBD2 port',
  },

  // 4. Chapter 2 (#scan). The example check itself comes from the demo's Teaser (ruling C6).
  check: {
    title: 'Check your car in about one minute',
    text: 'Start the engine and tap Check my car. BYKI reads the stored fault codes, then checks the cooling system, the battery and the fuel mixture. Each system gets its own result.',
    link: 'How the check works',
  },

  // 5. Chapter 3 (#understand). The code card comes from the demo's Teaser; the page adds the limit line.
  codes: {
    title: 'Fault codes explained in plain language',
    lead: 'For every fault code your car has stored, BYKI shows:',
    facts: [
      { title: 'Meaning', desc: '{fact:codes.makes}' },
      { title: 'Symptoms', desc: 'What you may notice while driving' },
      { title: 'Common causes', desc: 'What usually causes this code' },
      { title: 'What to do', desc: 'How soon to have it checked' },
    ],
    limit: '{fact:codes.limit}',
    demo: 'See a full check in the demo',
    read: 'How to read a fault code',
  },

  // 6. Ask a mechanic: the page's one band. Ruling C5: not "a partner workshop", not "free".
  ask: {
    line: 'Know before you go.',
    title: 'Take the same information to your mechanic',
    text: 'Ask a mechanic in the BYKI app writes a WhatsApp message with your check attached, if you choose. {fact:ask.send}',
    link: 'More about Ask a mechanic',
  },

  // 7. What you get. Ruling C5: the app row is the fact "Free. Nothing is locked."
  get: {
    title: 'BYKI OBD and the free BYKI app',
    rows: [
      { title: 'BYKI OBD', desc: 'A Bluetooth OBD2 adapter for petrol cars. {fact:adapter.power}' },
      { title: 'BYKI app', desc: '{fact:app.price}' },
      { title: 'Warranty', desc: '{fact:adapter.warranty}. [Read the warranty terms](/warranty).' },
      { title: 'Languages', desc: '{fact:app.languages}, in the app and on this website.' },
    ],
  },

  // What BYKI reads (#limits): app.scope at 772ca36, patched as 03b §6.1 says. yes[3] stays hidden while gated.
  limits: {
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

  // 8. Will it work (#fits), with the quick check. Fields and verdicts from 03b §6.3. The quick check answers
  // only what fuel and an unknown year decide; a petrol car with a year gets its answer on /compatibility,
  // where the threshold year and the tested cars live (rulings C10 and C20).
  fit: {
    title: 'Will BYKI work with my car?',
    // The phone sentences follow C37's requirement block; the iPhone line ({fact:app.ios}) is never inside it.
    text: 'BYKI works with petrol cars that have an OBD2 port. {fact:cars.no} {fact:cars.hybrid} The BYKI app works with {fact:app.platforms}. On Android, it needs {fact:app.android}.',
    guide: 'Read the full guide', // the old site's home.start.link, kept by 03 §5.2 (ruling 4)
    form: {
      make: 'Make',
      year: 'Year',
      fuel: 'Fuel',
      choose: 'Choose',
      makes: ['Perodua', 'Proton'],
      otherMake: 'Other make',
      unknownYear: 'I don’t know',
      fuels: {
        petrol: 'Petrol',
        diesel: 'Diesel',
        hybrid: 'Petrol hybrid (not plug-in)',
        phev: 'Plug-in hybrid',
        ev: 'Electric',
      },
      note: 'Nothing you choose here is saved or sent.',
    },
    verdict: {
      notSupported: 'Not supported',
      notTested: 'Not tested yet',
      diesel: 'BYKI is for petrol cars only. It does not support diesel cars.',
      phev: 'BYKI does not support plug-in hybrids.',
      ev: 'BYKI does not support electric cars. They do not have an engine computer for BYKI to read.',
      hybrid: 'We have not tested BYKI on petrol hybrids yet, so we cannot say whether it will work with your car.',
      unknown: 'Without the year, we cannot tell which OBD2 protocol your car uses. The year is on your car’s ownership certificate (geran).',
      next: 'BYKI OBD is not for this car. A workshop with the right scan tool can check it.',
    },
  },
};
