// One name per thing (03b §2.4). The app's terms in both languages, and the variants the content check
// refuses (07 §11.1, hard failure 5). Read by tools/check_content.mjs only; never by the browser.
//
// Shape: { en, ms, avoid: { en: [...], ms: [...] }, allowIn?: [route ids], note }
//   avoid    phrases that must not appear in that language's words, legal Markdown or demo data
//            (matched case-insensitively on word boundaries, unless the entry says `caseSensitive`)
//   allowIn  route ids where an avoided phrase is allowed (the /obd2 glossary may say "DTC")
// [NR] marks Malay a native speaker still has to approve (03b §8).
// R3 Malay rewrite (the owner's item 1, 1 January 2027; docs/revamp/refinement/13-malay-voice.md §2.4): the English
// words Malaysians use stay English in Malay copy (adapter, app, Support, dashboard, ignition, idle, scanner, browser,
// ground). No Malay avoid lists yet: 13-malay-voice §4.2 step 5 adds them once every page, the demo data and the legal
// pages are rewritten, or the build would fail on the lines still waiting.

export const glossary = [
  { en: 'BYKI OBD', ms: 'BYKI OBD', avoid: { en: ['BYKI OBD2', 'the dongle', 'the scanner'], ms: ['BYKI OBD2'] },
    note: "The adapter's name. Search terms such as \"OBD2 car scanner\" in a page title are a category, not a name" },
  { en: 'adapter', ms: 'adapter', avoid: { en: [], ms: [] },
    note: '[NR] Generic word after the first mention. Malay keeps the English word and spelling (the owner\'s brief): never "penyesuai" or "adaptor". Legal pages keep theirs until the lawyer\'s pass' },
  { en: 'BYKI app', ms: 'app BYKI', avoid: { en: [], ms: [] },
    note: '[NR] Malay word order "app BYKI"; "app" alone after the first mention. Never "aplikasi" in site copy; legal pages keep it until the lawyer\'s pass' },
  { en: 'Support (the menu item and page)', ms: 'Support', avoid: { en: [], ms: [] },
    note: '[NR] "Sokongan" reads as "backing". Page heading "Support BYKI"; "help" is "bantuan"; the link "contact support" is "hubungi kami"' },
  { en: 'OBD2 port', ms: 'port OBD2', avoid: { en: ['OBD socket', 'diagnostic port'], ms: [] }, note: 'Body copy' },
  { en: 'fault code', ms: 'kod kerosakan', avoid: { en: ['error code', 'DTC'], ms: ['DTC'] }, allowIn: ['obd2'],
    note: '"DTC" only in the /obd2 glossary' },
  { en: 'check-engine light', ms: 'lampu check engine', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Check my car', ms: 'Semak kereta saya', avoid: { en: [], ms: [] }, note: "The app's button. The site's verb for the action is \"check\"" },
  { en: 'Check Results', ms: 'Keputusan Semakan', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Normal · Needs a look · Not checked', ms: 'Biasa · Perlu diperiksa · Tidak diperiksa', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Confirmed · Pending · Permanent', ms: 'Disahkan · Belum pasti · Kekal', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Clear codes', ms: 'Padam kod', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Live Data', ms: 'Data Langsung', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Drive Mode', ms: 'Mod Pandu', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Ask a mechanic', ms: 'Tanya mekanik', avoid: { en: ['Ask a Mechanic'], ms: ['Tanya Mekanik'] }, caseSensitive: true,
    note: 'Lower-case m in both languages' },
  { en: 'Engine · Cooling · Battery · Fuel', ms: 'Enjin · Penyejukan · Bateri · Bahan api', avoid: { en: [], ms: ['Minyak'] },
    note: 'Never "Minyak" for the Fuel system' },
  { en: 'Connect · Connected', ms: 'Sambung · Bersambung', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Send', ms: 'Hantar', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Settings · History · Service', ms: 'Tetapan · Sejarah · Servis', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Nearby devices', ms: 'Peranti berdekatan', avoid: { en: [], ms: [] }, note: "Android's own permission name" },
  { en: 'ignition', ms: 'ignition', avoid: { en: [], ms: [] },
    note: '[NR] "Turn the ignition on" is "Hidupkan ignition"; "ignition ON" as printed on the key barrel. Never "suis pencucuh"' },
  { en: 'dashboard', ms: 'dashboard', avoid: { en: [], ms: [] }, note: '[NR] Where the port is. Never "papan pemuka"' },
  { en: 'idle, idling', ms: 'idle', avoid: { en: [], ms: [] }, note: '[NR] "enjin idle", "biarkan enjin idle". Never "melahu"' },
  { en: 'scanner, scan tool', ms: 'scanner', avoid: { en: [], ms: [] },
    note: '[NR] The noun people search for ("scanner kereta"); a workshop scan tool is "scanner bengkel". Never "pengimbas" or "alat imbas". The verb stays "semak" (check_content warns on "scan" outside the method line)' },
  { en: 'browser', ms: 'browser', avoid: { en: [], ms: [] }, note: '[NR] Never "pelayar"' },
  { en: 'ground (pins 4 and 5)', ms: 'ground', avoid: { en: [], ms: [] }, note: '[NR] Never "bumi"' },
  { en: 'parked', ms: 'diparkir', avoid: { en: [], ms: [] }, note: '[NR] Never "diletakkan"' },
  { en: 'Ordering is paused', ms: 'Pesanan ditutup sementara', avoid: { en: [], ms: [] },
    note: '[NR] Paused, not postponed: never "ditangguhkan". One name for the state everywhere' },
  { en: 'soon · straight away', ms: 'tidak lama lagi · dengan segera', avoid: { en: [], ms: [] },
    note: '[NR] "Dalam masa terdekat" may stand for soon. Never "segera" for soon: on safety lines the two stay different' },
  { en: 'Sample data · Sample car', ms: 'Data contoh · Kereta contoh', avoid: { en: [], ms: [] }, note: "[NR] The app's header and sample mode" },
  { en: 'Example readings', ms: 'Bacaan contoh', avoid: { en: [], ms: [] }, note: 'Still illustrations on the site' },
  { en: 'Simulation', ms: 'Simulasi', avoid: { en: [], ms: [] }, note: 'Demo only' },
  { en: 'pairing code', ms: 'kod gandingan', avoid: { en: [], ms: ['kod berpasangan'] }, note: '' },
  { en: 'partner workshop · mechanic', ms: 'bengkel rakan kongsi · mekanik', avoid: { en: [], ms: [] }, note: '' },
  { en: 'compatibility', ms: 'keserasian', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Tested · Expected to work · Not tested yet · Not supported', ms: 'Telah diuji · Dijangka berfungsi · Belum diuji · Tidak disokong',
    avoid: { en: [], ms: [] }, note: '[NR] Checker verdicts' },
  { en: 'lifetime warranty', ms: 'waranti seumur hidup', avoid: { en: [], ms: [] }, note: 'Always with a link to the warranty terms' },
  { en: 'launch price', ms: 'harga pelancaran', avoid: { en: ['early bird'], ms: ['early bird'] }, note: '[NR] Not "early bird" in visitor copy' },
  { en: 'order number', ms: 'nombor pesanan', avoid: { en: [], ms: [] }, note: '' },
  { en: 'Bluetooth LE', ms: 'Bluetooth LE', avoid: { en: [], ms: [] }, note: '"Bluetooth Low Energy (Bluetooth LE)" the first time on a page' },
];
