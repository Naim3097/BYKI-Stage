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
| `pay` | The order form. The address of the payment service (see `server/README.md`). Without it the site says "Ordering opens soon." |
| `whatsapp` | The button for questions on the order section, the support button |
| `adapter.price` | The price on the order section and in Support. Without it there is no order form |
| `adapter.delivery` | The delivery fees, for Peninsular Malaysia and for Sabah, Sarawak and Labuan |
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
src/pages/              Home, App, Adapter, Compatibility, Guide, OBD2, Support, About, Privacy, Review, Checkout, OrderStatus, 404
src/lib/review.js       the beta tester review: its checks and the words for sharing it to Threads
src/lib/order.js        an order for BYKI OBD: what it costs and the checks on it (also used by server/)
server/                 the payment service for orders. It runs on BYKI's own server, not on Vercel: server/README.md
api/reviews.js          saves a review (a Vercel function at /api/reviews)
tools/import_assets.py  brings screens, logo, art and the font over from the app repository
tools/check_content.mjs the wording check behind `npm run check`
```

## Bringing assets over from the app again

The app screens are the app's own picture-test images, so the site shows the app as it is, in each language.
After the app's look changes, run its picture tests, then:

```
python tools/import_assets.py "path/to/the app repository"
```

With no path it looks for a folder named `BYKI 2.0` beside this one.

It rewrites `src/assets/`, `public/fonts/`, `public/share.jpg` and the icons. It needs Python with Pillow and fontTools.
The Malay screens come from the app's `test/audit/site_ms_test.dart`:

```
flutter test --run-skipped --update-goldens test/audit/site_ms_test.dart
```

Screens that name a workshop are left out on purpose.

## Rules the site keeps

- No em dashes in anything a visitor reads. Commas, full stops, colons, or "·".
- One green button per screen. The rest are glass.
- No icon tiles, cards in stacks, pills or highlight boxes. Lists sit bare on the field with hairlines.
- BYKI's mark is the chevron, flat and sharp.
- Claims stay honest: Android only, OBD2 cars only, engine and emissions only. No ratings, no "works with all cars".

## The beta tester review

`/beta-review?code=...` (and `/ms/beta-review?code=...`) is a page for invited beta testers. It is not in the menu,
and search engines are told not to list it. A tester rates BYKI, writes what worked and what did not, and can then
share their own words to Threads. Photos and videos are not sent to BYKI: they go from the phone to Threads.

Reviews are saved by `api/reviews.js`, a Vercel function, to the `betaReviews` collection in Firestore.
It needs two environment variables on Vercel: `FIREBASE_SERVICE_ACCOUNT` (the service account key) and
`BETA_REVIEW_CODES` (the invite codes, with commas between them). `npm run dev` does not run the function,
so sending a review works on Vercel only.

## Hosting

Vercel. `vercel.json` sends every path except `/api/` to `index.html` so page links work when opened directly.
The pages themselves are static, so another host works too with the same rule (serve `index.html` for unknown paths),
but the beta tester review needs `api/reviews.js` running as a function.

The pages are drawn in the browser. Before the search work starts, have the build write each page as its own
HTML file (prerendering), so search engines read the words without running the site first.
