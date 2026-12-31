// tools/check_content.mjs: one passing fixture, then each rule with a failing one (07 §11.5).
// Each test writes a small project into a fresh temporary folder, so module caching never mixes them.
// [NR] The Malay strings below are fixture text written for the tests, never shown on the site.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkContent, digitsOf, knownTarget } from './check_content.mjs';

const made = [];
after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
/** A value as words-file source: single quotes, no imports (07 §6.2). */
function src(value, indent = '') {
  if (typeof value === 'string') return q(value);
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return String(value);
  const next = `${indent}  `;
  if (Array.isArray(value)) return `[\n${value.map((v) => `${next}${src(v, next)},`).join('\n')}\n${indent}]`;
  return `{\n${Object.entries(value).map(([k, v]) => `${next}${/^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k)}: ${src(v, next)},`).join('\n')}\n${indent}}`;
}

const meta = (title, description) => ({
  title,
  description,
  ogAlt: 'BYKI. A green light arrow on black.',
  updated: '2026-12-01',
});

const base = () => ({
  words: {
    en: {
      site: { brand: 'BYKI' },
      home: {
        meta: meta('BYKI OBD and the BYKI app', 'Plug the BYKI OBD adapter into your car and read what it reports in the BYKI app on your phone.'),
        heading: 'Kereta anda ada suara.',
        body: 'Works on petrol cars with an OBD2 port. Read the [guide](/guide) or see {fact:app.phone}.',
        steps: ['Plug it in', 'Open the app', 'Check my car'],
      },
      guide: { meta: meta('User guide | BYKI', 'How to plug in the BYKI OBD adapter, pair it with the BYKI app and read the results for your car.') },
    },
    ms: {
      site: { brand: 'BYKI' },
      home: {
        meta: meta('BYKI OBD dan aplikasi BYKI', 'Pasang penyesuai BYKI OBD pada kereta anda dan baca laporannya dalam aplikasi BYKI pada telefon anda.'),
        heading: 'Kereta anda ada suara.',
        body: 'Berfungsi pada kereta petrol dengan port OBD2. Baca [panduan](/ms/guide) atau lihat {fact:app.phone}.',
        steps: ['Pasangkan', 'Buka aplikasi', 'Semak kereta saya'],
      },
      guide: { meta: meta('Panduan pengguna | BYKI', 'Cara memasang penyesuai BYKI OBD, menggandingkannya dengan aplikasi BYKI dan membaca keputusan kereta anda.') },
    },
  },
  table: [
    { id: 'home', path: '/', page: 'Home', words: ['home'] },
    { id: 'guide', path: '/guide', page: 'Guide', words: ['guide'] },
    { id: 'warranty', path: '/warranty', page: 'Legal', words: ['legal'], publishFlag: 'warranty', legal: 'warranty' },
  ],
  extraWords: { en: { legal: { meta: meta('Warranty | BYKI', 'The BYKI OBD warranty: what it covers, how long it lasts and how to make a claim with BYKI support.') } }, ms: { legal: { meta: meta('Waranti | BYKI', 'Waranti BYKI OBD: apa yang dilindungi, berapa lama dan cara membuat tuntutan melalui sokongan BYKI.') } } },
  facts: { 'app.phone': { status: 'confirmed', en: 'Android phones', ms: 'telefon Android' }, 'secret.thing': { status: 'never', en: 'x', ms: 'x' } },
  glossary: [{ en: 'fault code', ms: 'kod kerosakan', avoid: { en: ['error code'], ms: [] } }],
  registry: { warranty: { published: true, version: '0.1', approval: 'pending', effective: null, changes: [] } },
  legal: {
    en: { warranty: '## What is covered {#covered}\n\nThe adapter, for one year.\n' },
    ms: { warranty: '## Apa yang dilindungi {#covered}\n\nPenyesuai, selama satu tahun.\n' },
  },
  demo: null,
  email: null,
  siteConfig: null,
  allow: [],
});

/** Writes a fixture project; `change` edits the plain description before it is written. */
function project(change = () => {}) {
  const p = base();
  change(p);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'byki-check-content-'));
  made.push(root);
  const write = (rel, text) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  };
  for (const lang of ['en', 'ms']) {
    const all = { ...p.words[lang], ...(p.extraWords[lang] ?? {}) };
    for (const [id, value] of Object.entries(all)) if (value !== undefined) write(`src/content/${lang}/${id}.js`, typeof value === 'string' ? value : `export default ${src(value)};\n`);
  }
  write('src/route-table.js', `export const table = ${JSON.stringify(p.table)};\nexport const notFoundEntry = null;\n`);
  write('src/content/facts.js', `export const facts = ${JSON.stringify(p.facts)};\n`);
  write('src/content/glossary.js', `export const glossary = ${JSON.stringify(p.glossary)};\n`);
  write('src/site.config.js', p.siteConfig ?? "export const site = { name: 'BYKI' };\nexport const externalHosts = ['play.google.com', 'wa.me'];\n");
  if (p.registry) write('content/legal/registry.js', `export const legal = ${JSON.stringify(p.registry)};\n`);
  for (const lang of ['en', 'ms']) for (const [k, text] of Object.entries(p.legal[lang] ?? {})) if (text !== undefined) write(`content/legal/${lang}/${k}.md`, text);
  if (p.demo) write('src/demo/sample-data.json', JSON.stringify(p.demo));
  if (p.email) write('server/email/templates/sample.js', p.email);
  return { root, allow: p.allow };
}

const run = (fixture, env = {}) => checkContent({ root: fixture.root, env, today: '2026-12-29', allow: fixture.allow });
const rulesOf = (r) => r.raw.map((p) => p.rule);
async function fails(change, rule, env) {
  const r = await run(project(change), env);
  assert.ok(rulesOf(r).includes(rule), `expected a "${rule}" problem, got: ${r.problems.join(' | ') || 'none'}`);
  return r;
}

test('the passing fixture passes', async () => {
  const r = await run(project());
  assert.deepEqual(r.problems, []);
  assert.ok(r.stats.strings > 10);
});

test('meta: title over 60 characters, missing "| BYKI", short description, future or fake updated date', async () => {
  await fails((p) => { p.words.en.guide.meta.title = `${'A very long title '.repeat(4)}| BYKI`; }, 'meta');
  await fails((p) => { p.words.ms.guide.meta.title = 'Panduan pengguna'; }, 'meta');
  await fails((p) => { p.words.en.guide.meta.description = 'Too short.'; }, 'meta');
  await fails((p) => { p.words.en.guide.meta.updated = '2027-03-01'; }, 'meta');
  await fails((p) => { p.words.ms.guide.meta.updated = '2026-02-30'; }, 'meta');
  await fails((p) => { delete p.words.ms.guide.meta.ogAlt; }, 'meta');
  await fails((p) => { p.words.ms.guide = undefined; }, 'meta');
});

test('parity: keys, list lengths, tokens and digits', async () => {
  await fails((p) => { p.words.ms.home.extra = 'Hanya dalam bahasa Melayu.'; }, 'parity');
  await fails((p) => { p.words.ms.home.steps.pop(); }, 'parity');
  await fails((p) => { p.words.ms.home.body = 'Berfungsi pada kereta petrol dengan port OBD2. Baca [panduan](/ms/guide).'; }, 'parity-tokens');
  await fails((p) => { p.words.ms.home.heading = 'Kereta anda ada 2 suara.'; }, 'parity-digits');
  assert.deepEqual(digitsOf('Step 2 of 3 {fact:a1.b2} [see 4](/x9)'), ['2', '3', '4']);
});

test('dashes: em dash, en dash, spaced hyphen and double hyphen in words, legal text, demo data and emails', async () => {
  await fails((p) => { p.words.en.home.heading = 'Your car \u2014 with a voice'; p.words.ms.home.heading = 'Kereta \u2014 bersuara'; }, 'dash');
  await fails((p) => { p.words.en.home.heading = 'Pages 1\u20133'; p.words.ms.home.heading = 'Halaman 1\u20133'; }, 'dash');
  await fails((p) => { p.words.en.home.heading = 'Plug in - then check'; p.words.ms.home.heading = 'Pasang - kemudian semak'; }, 'dash');
  await fails((p) => { p.legal.en.warranty += '\nOne year -- from delivery.\n'; }, 'dash');
  await fails((p) => { p.demo = { en: { title: 'Sample car \u2014 example' }, ms: { title: 'Kereta contoh' } }; }, 'dash');
  await fails((p) => { p.email = "export const subject = 'Your order \u2014 shipped';\n"; }, 'dash');
  // a list marker in legal Markdown is not a dash
  const r = await run(project((p) => { p.legal.en.warranty += '\n- The adapter\n'; p.legal.ms.warranty += '\n- Penyesuai\n'; }));
  assert.deepEqual(r.problems, []);
});

test('banned phrases (03b §2.5), in each language and both', async () => {
  await fails((p) => { p.words.en.home.heading = 'Mechanic, in your pocket'; }, 'banned');
  await fails((p) => { p.words.en.home.heading = 'Works with every car'; }, 'banned');
  await fails((p) => { p.words.en.home.heading = 'Your health score is 92%'; p.words.ms.home.heading = 'Skor 92%'; }, 'banned');
  // "AI" is case-sensitive and whole-word: "AIR" passes, "AI" fails
  const ok = await run(project((p) => { p.words.en.home.heading = 'Check the AIR intake'; }));
  assert.ok(!rulesOf(ok).includes('banned'), ok.problems.join(' | '));
  await fails((p) => { p.words.en.home.heading = 'Powered by AI'; }, 'banned');
});

test('ruling C37: the iOS bans in words, legal text and demo data; the true platform lines pass', async () => {
  await fails((p) => { p.words.en.home.heading = 'iPhone is not supported yet.'; }, 'banned');
  await fails((p) => { p.words.ms.home.heading = 'iPhone belum disokong.'; }, 'banned');
  await fails((p) => { p.words.en.home.heading = 'The BYKI app runs on Android phones only.'; }, 'banned');
  await fails((p) => { p.legal.en.warranty += '\niPhone is not supported yet.\n'; }, 'banned');
  await fails((p) => { p.demo = { en: { title: 'For Android phones only' }, ms: { title: 'Kereta contoh' } }; }, 'banned');
  const ok = await run(project((p) => {
    p.words.en.home.heading = 'Works with Android phones and iPhone. The BYKI app also works on iPhone.';
    p.words.ms.home.heading = 'Boleh digunakan pada telefon Android dan iPhone.';
  }));
  assert.deepEqual(ok.problems, []);
});

test('glossary: an avoided variant fails, except where allowIn lets it stay', async () => {
  await fails((p) => { p.words.en.home.heading = 'Read the error code'; }, 'glossary');
  const ok = await run(project((p) => { p.glossary[0].allowIn = ['home']; p.words.en.home.heading = 'Read the error code'; }));
  assert.ok(!rulesOf(ok).includes('glossary'), ok.problems.join(' | '));
});

test('typed facts: voltage, frequency, Android or iOS version, OBDBLE, OBDII, RM and a digit', async () => {
  for (const [en, ms] of [['Runs on 12 V', 'Pada 12 V'], ['At 2.4 GHz', 'Pada 2.4 GHz'], ['Needs Android 8', 'Perlu Android 8'], ['Needs iOS 16', 'Perlu iOS 16'], ['Pair with OBDBLE', 'Ganding OBDBLE'], ['Reads OBDII cars', 'Baca kereta OBDII'], ['Only RM89', 'Hanya RM89']]) {
    await fails((p) => { p.words.en.home.heading = en; p.words.ms.home.heading = ms; }, 'typed-fact');
  }
  await fails((p) => { p.email = "export const line = 'Look for OBDBLE in Bluetooth';\n"; }, 'typed-fact');
  // ruling C37: naming iOS is fine; only a version number must come from {fact:app.ios}
  const ok = await run(project((p) => { p.words.en.home.heading = 'Works on Android and iOS'; p.words.ms.home.heading = 'Berfungsi pada Android dan iOS'; }));
  assert.ok(!rulesOf(ok).includes('typed-fact'), ok.problems.join(' | '));
});

test('placeholders in square brackets, in words and in a published legal page; a link is not one', async () => {
  await fails((p) => { p.words.en.home.heading = 'Call us on [phone]'; p.words.ms.home.heading = 'Hubungi [phone]'; }, 'placeholder');
  await fails((p) => { p.legal.en.warranty += '\nEffective [date].\n'; }, 'placeholder');
  const ok = await run(project((p) => { p.registry.warranty.published = false; p.legal.en.warranty += '\nEffective [date].\n'; }));
  assert.ok(!rulesOf(ok).includes('placeholder'), 'an unpublished legal draft may hold placeholders');
});

test('the store and social links in src/site.config.js: https, on a host in externalHosts (request CHROME-to-SYS)', async () => {
  const config = (site, hosts = ['play.google.com', 'apps.apple.com', 'wa.me']) => `export const site = ${JSON.stringify(site)};\nexport const externalHosts = ${JSON.stringify(hosts)};\n`;
  const ok = await run(project((p) => {
    p.siteConfig = config({
      name: 'BYKI',
      appStore: 'https://apps.apple.com/my/app/byki/id0000000000',
      playStore: 'https://play.google.com/store/apps/details?id=example.byki',
      social: [{ id: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/byki.example' }, { id: 'x', name: 'X', url: '' }],
    }, ['play.google.com', 'apps.apple.com', 'www.instagram.com', 'instagram.com', 'wa.me']);
  }));
  assert.deepEqual(ok.problems, []);
  // empty links are fine: they hide their badge, link or row
  const empty = await run(project((p) => { p.siteConfig = config({ name: 'BYKI', appStore: '', playStore: '', social: [] }); }));
  assert.deepEqual(empty.problems, []);
  await fails((p) => { p.siteConfig = config({ name: 'BYKI', appStore: 'https://apps.apple.com/my/app/byki/id0000000000' }, ['play.google.com', 'wa.me']); }, 'link');
  await fails((p) => { p.siteConfig = config({ name: 'BYKI', social: [{ id: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/byki.example' }] }); }, 'link');
  await fails((p) => { p.siteConfig = config({ name: 'BYKI', playStore: 'http://play.google.com/store/apps/details?id=example.byki' }); }, 'link');
  await fails((p) => { p.siteConfig = config({ name: 'BYKI', social: { instagram: 'https://www.instagram.com/byki.example' } }); }, 'link');
});

test('characters: HTML, emoji and arrows in words', async () => {
  await fails((p) => { p.words.en.home.heading = 'Your car <b>talks</b>'; }, 'characters');
  await fails((p) => { p.words.en.home.heading = 'Your car talks \u{1F697}'; }, 'characters');
  await fails((p) => { p.words.en.home.heading = 'Read more \u2192'; }, 'characters');
  const ok = await run(project((p) => { p.words.en.home.heading = 'BYKI\u00AE'; p.words.ms.home.heading = 'BYKI\u00AE'; }));
  assert.ok(!rulesOf(ok).includes('characters'), '\u00AE is not an emoji');
});

test('format: the strict words parser, unclosed strong, links and tokens', async () => {
  await fails((p) => { p.words.en.guide = "import x from './x.js';\nexport default { meta: x };\n"; }, 'format');
  await fails((p) => { p.words.en.guide = 'export default { meta: { title: "Double quotes | BYKI" } };\n'; }, 'format');
  await fails((p) => { p.words.en.home.heading = 'A **bold claim'; }, 'format');
  await fails((p) => { p.words.en.home.body = 'Read the [guide](/no-such-page) or see {fact:app.phone}.'; }, 'link');
  await fails((p) => { p.words.en.home.body = 'Read the [guide](https://example.com/x) or see {fact:app.phone}.'; }, 'link');
  await fails((p) => { p.words.en.home.body = 'Read the [guide](http://wa.me/x) or see {fact:app.phone}.'; }, 'link');
  await fails((p) => { p.words.en.home.body = 'Read the [guide](/guide) or see {fact:app.unknown}.'; p.words.ms.home.body = 'Baca [panduan](/ms/guide) atau lihat {fact:app.unknown}.'; }, 'token');
  await fails((p) => { p.words.en.home.body = 'Read the [guide](/guide) or see {fact:secret.thing}.'; p.words.ms.home.body = 'Baca [panduan](/ms/guide) atau lihat {fact:secret.thing}.'; }, 'token');
  await fails((p) => { p.words.en.home.body = 'Read the [guide](/guide) or see {fact:app.phone} {the price}.'; }, 'token');
  assert.equal(knownTarget('/ms/guide#pairing', base().table), true);
  assert.equal(knownTarget('/offers/launch', [{ path: '/offers/:slug' }]), true);
  assert.equal(knownTarget('/offers/', [{ path: '/offers/:slug' }]), false);
});

test('legal: registry entries, both languages, matching headings, versions and dates', async () => {
  await fails((p) => { p.registry = null; }, 'legal');
  await fails((p) => { delete p.registry.warranty; }, 'legal');
  await fails((p) => { p.legal.ms.warranty = undefined; }, 'legal');
  await fails((p) => { p.legal.ms.warranty = '## Apa yang dilindungi {#cover}\n\nPenyesuai.\n'; }, 'legal');
  await fails((p) => { p.registry.warranty.version = null; }, 'legal');
  await fails((p) => { p.registry.warranty.approval = 'approved'; }, 'legal');
  await fails((p) => { p.registry.warranty.effective = '2027-02-30'; }, 'legal');
  // published and empty: a warning on previews, a failure on production
  const preview = await run(project((p) => { p.legal.en.warranty = ''; p.legal.ms.warranty = ''; }), { VERCEL_ENV: 'preview' });
  assert.ok(!rulesOf(preview).includes('legal'), preview.problems.join(' | '));
  assert.ok(preview.warnings.some((w) => w.includes('empty')));
  await fails((p) => { p.legal.en.warranty = ''; p.legal.ms.warranty = ''; }, 'legal', { VERCEL_ENV: 'production' });
  // pending approval with no date is a warning, not a failure (ruling C2)
  const pending = await run(project());
  assert.ok(pending.warnings.some((w) => w.includes('ruling C2')));
});

test('the commerce gate: production with the hint open needs the five commerce pages published, approved and dated', async () => {
  // on production the hint opens only with COMMERCE_MODE=open and SALES_APPROVED=yes (07 §4.5)
  await fails(() => {}, 'commerce-gate', { VERCEL_ENV: 'production', COMMERCE_MODE: 'open', SALES_APPROVED: 'yes' });
  const unapproved = await run(project(), { VERCEL_ENV: 'production', COMMERCE_MODE: 'open' });
  assert.ok(!rulesOf(unapproved).includes('commerce-gate'), 'without SALES_APPROVED the hint stays closed');
  const closed = await run(project(), { VERCEL_ENV: 'production' });
  assert.ok(!rulesOf(closed).includes('commerce-gate'));
  const preview = await run(project(), { VERCEL_ENV: 'preview', COMMERCE_MODE: 'open' });
  assert.ok(!rulesOf(preview).includes('commerce-gate'));
});

test('the allow list: an entry lets one line through by file and key; it needs a reason; unused entries warn', async () => {
  const change = (p) => { p.demo = { en: { readings: ['Battery 12.6 V'] }, ms: { readings: ['Bateri 12.6 V'] } }; };
  await fails(change, 'typed-fact');
  const allowed = await run(project((p) => {
    change(p);
    p.allow = [
      { file: 'src/demo/sample-data.json', rule: 'typed-fact', key: 'en.readings', reason: 'example readings are data' },
      { file: 'src/demo/sample-data.json', rule: 'typed-fact', key: 'ms.readings', reason: 'example readings are data' },
    ];
  }));
  assert.deepEqual(allowed.problems, []);
  assert.equal(allowed.stats.allowed, 2);
  await fails((p) => { change(p); p.allow = [{ file: 'src/demo/sample-data.json', rule: 'typed-fact', key: 'en.readings' }]; }, 'allow');
  const unused = await run(project((p) => { p.demo = { en: { title: 'Sample car' }, ms: { title: 'Kereta contoh' } }; p.allow = [{ file: 'src/demo/sample-data.json', rule: 'dash', reason: 'none needed' }]; }));
  assert.ok(unused.warnings.some((w) => w.includes('matches nothing')));
});

test('warnings: context rules and long repeated strings never fail', async () => {
  const long = 'This sentence is long enough to count as a repeated string across two pages.';
  const r = await run(project((p) => {
    p.words.en.home.offer = 'Free if you order today';
    p.words.ms.home.offer = 'Percuma jika anda memesan hari ini';
    p.words.en.home.repeat = long;
    p.words.ms.home.repeat = 'Ayat ini cukup panjang untuk dikira sebagai ayat berulang dalam dua halaman.';
    p.words.en.guide.repeat = long;
    p.words.ms.guide.repeat = 'Ayat ini cukup panjang untuk dikira sebagai ayat berulang dalam dua halaman.';
  }));
  assert.deepEqual(r.problems, []);
  assert.ok(r.warnings.some((w) => w.includes('"free" next to a condition')));
  assert.ok(r.warnings.some((w) => w.includes('the same long string')));
});
