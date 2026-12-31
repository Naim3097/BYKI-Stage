// Exceptions to the content check (07 §6.5), each with a reason. This file is the only way to let a line
// through: rules never get looser (ruling C3). tools/check_content.mjs and tools/check_demo.mjs both read it.
//
// An entry lifts one rule for one file:
//   file    the file, relative to the repository root, with forward slashes
//   rule    the rule id the check prints in brackets: parity, parity-tokens, parity-digits, dash, banned,
//           glossary, typed-fact, placeholder, characters, link, token
//   key     words and JSON data: a key path, which also covers everything under it
//           ('en.readings' covers 'en.readings[0].value')
//   match   text files (Markdown, email templates): the offending text must contain this
//   reason  why the line may stay (required)
//   owner   who removes the entry, and `until` when
// An entry that matches nothing is printed as a warning, so stale exceptions get removed.

export const allow = [
  // Ruling C3: simulated readings in the demo's sample data are exempt by file and key. They are the values
  // and ranges under readings, traces and systems (and the summary's copy of the readings), shown inside the
  // simulation with its label. Page copy in the same file (adapterWords, page.detect, page.scope) is not
  // exempt: the demo builder writes readings there with a space before the unit and takes the Bluetooth name
  // and the Android minimum from facts.js as {fact:id} tokens.
  // (The readings and traces hold numbers, not strings, so they need no entry. Page copy that shows a reading
  // fills it at run time from the data's numbers: {volts} and {voltsRunning}.)
  { file: 'src/demo/sample-data.json', rule: 'typed-fact', key: 'en.systems', reason: 'C3: simulated system values and ranges (demo sample data)', owner: 'demo builder' },
  { file: 'src/demo/sample-data.json', rule: 'typed-fact', key: 'ms.systems', reason: 'C3: simulated system values and ranges (demo sample data)', owner: 'demo builder' },
  { file: 'src/demo/sample-data.json', rule: 'typed-fact', key: 'en.summary.readings', reason: 'C3: the summary repeats the simulated readings', owner: 'demo builder' },
  { file: 'src/demo/sample-data.json', rule: 'typed-fact', key: 'ms.summary.readings', reason: 'C3: the summary repeats the simulated readings', owner: 'demo builder' },
  // The same data as the visitor downloads it: tools/demo/build-data.mjs writes it into the /demo words modules
  // (one language each, preloaded by the router) and the Home teaser extract.
  { file: 'src/content/en/demo.js', rule: 'typed-fact', key: 'systems', reason: 'C3: simulated system values and ranges (generated from the demo sample data)', owner: 'demo builder' },
  { file: 'src/content/ms/demo.js', rule: 'typed-fact', key: 'systems', reason: 'C3: simulated system values and ranges (generated from the demo sample data)', owner: 'demo builder' },
  { file: 'src/content/en/demo.js', rule: 'typed-fact', key: 'summary.readings', reason: 'C3: the summary repeats the simulated readings (generated from the demo sample data)', owner: 'demo builder' },
  { file: 'src/content/ms/demo.js', rule: 'typed-fact', key: 'summary.readings', reason: 'C3: the summary repeats the simulated readings (generated from the demo sample data)', owner: 'demo builder' },
  { file: 'src/demo/teaser.json', rule: 'typed-fact', key: 'en.scan.rows', reason: 'C3 and C6: the Home example check shows the simulated readings (generated from the demo sample data)', owner: 'demo builder' },
  { file: 'src/demo/teaser.json', rule: 'typed-fact', key: 'ms.scan.rows', reason: 'C3 and C6: the Home example check shows the simulated readings (generated from the demo sample data)', owner: 'demo builder' },
  // The Bluetooth name in the simulated connect list is {fact:adapter.bluetoothName} (request demo-001), so it
  // needs no entry.

];
