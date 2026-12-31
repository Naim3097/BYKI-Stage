# BYKI website

The website of BYKI Auto Tech Sdn Bhd: BYKI OBD (the adapter) and the BYKI app.
In English and Bahasa Malaysia. React 18, Vite 6, React Router 6, plain CSS. No UI library, no analytics, no cookies.

## Run it

```
npm install
npm run dev      # http://localhost:5180
npm run check    # checks the wording files (see below)
npm run build    # writes dist/
npm run preview  # serves dist/ on http://localhost:5181
```

Node 20 or newer.

## Two languages

English is at `/`, Bahasa Malaysia at `/ms`, with the same page names (`/app` and `/ms/app`).
The reader picks the language in the header (EN · BM), in the phone menu or in the footer, and stays on the same page.
The site does not switch language by itself.

Every word a visitor reads is in two files with the same entries:

```
src/content/en.js   English
src/content/ms.js   Bahasa Malaysia
```

Each page has one entry (`home`, `app`, `adapter`, `compatibility`, `guide`, `obd2`, `support`, `about`, `privacy`, `lost`),
and each of those starts with `meta`: the page's title and description for search engines.
To change wording, change it in both files. `npm run check` fails if an entry is in one file and not the other,
or if a line has a dash doing a comma's job.

Each page tells search engines its language and its twin in the other language (canonical and hreflang links).
For those links to be right when the site is live, set `url` in `src/site.config.js`.

## How the site is worded

- Say plainly what a thing is and what it does. A heading is a description or the reader's own question
  ("How to read a fault code", "Is my car compatible with BYKI?").
- No metaphors, no clever two-part headings, no slogans. The one brand line is "Mechanic, in your pocket".
  It appears in the Home heading, the footer and the share picture, and nowhere else.
- The same thing has the same name everywhere: fault code, check-engine light, OBD2 port, BYKI OBD, BYKI app.
- Malay uses the app's own words (Semak kereta saya, Data Langsung, Mod Pandu, Kod kerosakan, Penyesuai),
  so the site and the app agree.

## Before it goes live: `src/site.config.js`

Every value there that is left empty hides the thing that needs it, so the site never shows a placeholder.

| Value | What it switches on |
| --- | --- |
| `url` | The site's address, for the language and canonical links. Without it the site uses the address it is opened at |
| `whatsapp` | The order button, the support button. Without it the site says "Ordering opens soon." |
| `adapter.price` | The price on the order section and in Support |
| `adapter.facts` | Size, weight, operating temperature, certification and box contents in the adapter's specification table |
| `email` | The email button in Support, the row on the About and Privacy pages |
| `registration`, `address` | The company details |
| `playStore` | The Google Play button. Without it the site says "Coming soon to Google Play." |
| `privacyUpdated` | The date on the Privacy page, as `2026-12-28`. Change it when that page changes |

`adapter.facts.box` is wording, so it has an English and a Malay value.

## Where things are

```
src/site.config.js      company details, contact, price, the adapter's measured facts
src/content/            every word a visitor reads: en.js, ms.js
src/i18n.jsx            the two languages: links, page title and description, language links for search engines
src/data/obd2.js        the OBD2 reference, without words: pins, protocols, services, readings, fault-code reader
src/data/screens.js     the app screens the site shows, per language
src/styles/tokens.css   BYKI's colours, type and spacing, taken from the app (lib/ui)
src/styles/kit.css      the kit: statement, label, buttons, rows, facts, steps, spec, table, fold, scale, phone
src/components/kit.jsx  the same kit as React parts
src/components/         Layout (header, footer, language switch), page shapes, Instrument, Connector, Decoder, Order
src/pages/              Home, App, Adapter, Compatibility, Guide, OBD2, Support, About, Privacy, 404
tools/images.mjs        turns the image masters in assets-src/ into the site's AVIF and WebP files
tools/check_content.mjs the wording check behind `npm run check`
```

## Images, share cards and icons

`tools/import_assets.py` is gone (request assets-006): it wrote the old art, logos, screens, `public/share.jpg`
and icons, which the Brand Kit files replace. Nothing imports pictures from the app repository any more.

- **Pictures:** each master sits in `assets-src/<page>/` with a sidecar JSON. `npm run images` writes
  `src/assets/img/<page>/` (and `public/img/404/` for the 404). See `docs/revamp/build/contracts.md` §12.7.
- **Share cards:** `npm run og` renders `public/og/<lang>/<card>.jpg` from the words (`meta.ogLine`).
- **Icons:** rasterised once from the kit vectors; the recipe is in `docs/revamp/build/assets-log.md`.
- **The demo phone's font:** `node tools/demo/subset-inter.mjs` writes `src/demo/inter-demo.woff2`.
- The four held app screens (`freeze`, `readiness` and their Malay twins) and the 13 kept ones stay in
  `src/assets/screens/`, imported by nothing (06 §2.2).

## Rules the site keeps

- No em dashes in anything a visitor reads. Commas, full stops, colons, or "·".
- One green button per screen. The rest are glass.
- No icon tiles, cards in stacks, pills or highlight boxes. Lists sit bare on the field with hairlines.
- BYKI's mark is the chevron, flat and sharp.
- Claims stay honest: Android only, OBD2 cars only, engine and emissions only. No ratings, no "works with all cars".

## Hosting

Any static host. `vercel.json` sends every path to `index.html` so page links work when opened directly.
On another host, set the same rule (serve `index.html` for unknown paths).

The pages are drawn in the browser. Before the search work starts, have the build write each page as its own
HTML file (prerendering), so search engines read the words without running the site first.
