// Words shared by the legal pages (version line, change log, empty states) (English). Owner: the legal builder. Shape: 07 §6.2 and docs/revamp/build/contracts.md.
// Plain data only. {fact:id} is filled at build time from src/content/facts.js; {name} at run time.
// Lines marked [NR] need a native Malay speaker (03b §8).
// The text of each page is Markdown in content/legal/en/<key>.md; each page's head and meta are in <page>.js.
export default {
  // The legal share card (request assets-002; tools/og.mjs reads meta.ogLine). No ogLit.
  meta: { ogLine: 'BYKI policies and terms' },

  // The line under the lead (03b §7.0: version and effective date at the top). Legal.jsx fills the tokens
  // from content/legal/registry.js and joins the parts with " · ".
  version: 'Version {version}', // [new]
  inForce: 'In force from {date}', // [new] once the owner has approved the text and set its date
  updated: 'Updated {date}', // [new] the newest change, while approval is pending

  // #changes on every legal page (03 §1.2, §1.4): the registry's change log, newest first.
  changes: {
    h: 'Changes', // 03b §7.5 row 13
    lead: 'When we change this page, we update the version and the date at the top and list the change here.', // [new] from en.js:1022
    entry: 'Version {version}, {date}', // [new]
    none: 'No changes yet.', // [new] ruling 16: a page without entries says so
  },

  // The text area while it loads after a move between pages, or when a page has no text (ruling 16).
  loading: 'Loading the text of this page.', // [new]
  missing: 'There is no text on this page yet.', // [new]

  // Dates in the version line and the change log, written the same way on the server and in the browser.
  months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
