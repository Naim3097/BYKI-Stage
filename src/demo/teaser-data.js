// The Home teaser's data (ruling C6; 04 §13 as amended): the check's rows and the code card, from the demo's
// sample data. Owner: the demo builder. Data only: no React, no CSS, no Inter, no data file download.
// tools/demo/build-data.mjs writes ./teaser.json from src/demo/sample-data.json (both languages, facts filled,
// about 2 KB); npm run check (check_demo) fails while it is out of date.
import teaser from './teaser.json';

/**
 * The teaser in a language ('en' or 'ms'):
 *   sample       "Sample data", for the labels
 *   scan         { label, rows: [{ title, value, dot: 'ok' | 'bad' }], caption }   Home #scan
 *   understand   { label, code, say, other, caption }                              Home #understand
 *                (`other` is the same sentence in the other language)
 *   cta          "Try the demo";  fullCheck  "See a full check in the demo"
 */
export function teaserData(lang) {
  return teaser[lang === 'ms' ? 'ms' : 'en'];
}
