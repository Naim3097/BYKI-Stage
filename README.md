# BYKI website

The website of BYKI Auto Tech Sdn Bhd: BYKI OBD (the adapter) and the BYKI app.
In English and Bahasa Malaysia. React 18, Vite 6, plain CSS, a small router of its own, and every page written out
as HTML at build time (prerendered), then brought to life in the browser. No UI library, no analytics, no cookies.

## Run it

```
npm install
npm run dev      # http://localhost:5180
npm run check    # the wording, code and demo checks (see below)
npm test         # the tests, the payment service's included
npm run build    # check, build, prerender every page, check the output, check the page weights: writes dist/
npm run preview  # serves dist/ the way Vercel does, on http://localhost:5181
npm run pay:dev  # a stand-in payment service on http://localhost:3001: no money moves (server/README.md)
```

Node 24. To try the order form on this computer, run `npm run pay:dev` in one window and
`VITE_PAY_URL=http://localhost:3001 npm run dev` in another.

## Two languages

English is at `/`, Bahasa Malaysia at `/ms`, with the same page names (`/app` and `/ms/app`).
The reader picks the language in the header (EN · BM), in the phone menu or in the footer, and stays on the same page.
The site does not switch language by itself.

Every word a visitor reads is in a words file per page, one for each language, with the same entries:

```
src/content/en/<page>.js   English
src/content/ms/<page>.js   Bahasa Malaysia
src/content/facts.js       measured facts (sizes, ranges, scope), written into the words as {fact:...}
content/legal/en|ms/*.md   the legal pages (terms, privacy, shipping, returns, warranty, accessibility, promotion)
```

Each page's words start with `meta`: the page's title and description for search engines.
To change wording, change it in both languages. `npm run check` fails if an entry is in one language and not the
other, or if a line breaks the wording rules below. Malay lines marked `[NR]` still need a native speaker's review.

Each page tells search engines its language and its twin in the other language (canonical and hreflang links).
For those links to be right when the site is live, set the site's address (`url` below, or `SITE_URL` on Vercel).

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
| `url` | The site's address, for the language and canonical links. `SITE_URL` on Vercel does the same; set one of them, not both. Without either, a Vercel build uses the project's production address |
| `pay` | The order form: the address of the payment service (`server/README.md`), `https://pay.bykiofficial.com`. `VITE_PAY_URL` points one run on this computer at another service |
| `adapter.price` | The price on the buy section, the order form and Support. Without it (or without `pay`) there is no order form |
| `adapter.delivery` | The delivery fees, for Peninsular Malaysia and for Sabah, Sarawak and Labuan |
| `demo` | `true` shows the Demo page (`/demo`) and every link to it. `false` hides it everywhere; nothing is deleted |
| `whatsapp` | The WhatsApp buttons (Support, the order pages). Without it they are not shown |
| `email`, `phone`, `registration`, `address` | The company's contact details and registration, where pages show them and in the company data for search engines. Empty ones are left out |
| `playStore`, `appStore` | The store buttons. Without them the site says the app is coming |
| `social` | The four networks in the footer: each one becomes a link once its address is set |

The legal pages' versions and dates are in `content/legal/registry.js`.

## Ordering

The buy actions lead to the order form at `/order` (`/ms/order`). The form asks the payment service for the banks and
e-wallets, sends the order to it, and takes the buyer to the payment page it returns. After paying, the buyer comes
back to `/order/<order number>`, which asks the service what became of the order.

The payment service is `server/src/` (with `server/deploy/` and `server/README.md`). It runs on BYKI's own server, not
on Vercel, because Lean.x takes calls only from addresses on its allow list. It works out the amount itself from
`src/site.config.js` and `src/lib/order.js`, so deploy it from the same commit as the website after any price change.
The website's address must be on the service's `ALLOWED_ORIGINS`, or the form cannot load the banks.

The rest of `server/` and `api/index.js` are an earlier order back end of this site. The site no longer calls it;
it is kept for now and can be removed later.

## The beta tester review

`/beta-review?code=...` (and `/ms/beta-review?code=...`) is a page for invited beta testers. It is not in the menu,
the footer or the sitemap, search engines are told not to list it, and robots.txt blocks it. A tester rates BYKI,
writes what worked and what did not, and can then share their own words to Threads. Photos and videos are not sent
to BYKI: they go from the phone to Threads.

Reviews are saved by `api/reviews.js`, a Vercel function, to the `betaReviews` collection in Firestore.
It needs two environment variables on Vercel: `FIREBASE_SERVICE_ACCOUNT` (the service account key) and
`BETA_REVIEW_CODES` (the invite codes, with commas between them). The local preview sends every `/api/` path to
`api/index.js`, so sending a review works on Vercel only.

## Where things are

```
src/site.config.js      company details, contact, price, delivery, the payment service's address, the Demo switch
src/route-table.js      every page: its address, its words, whether it is listed; src/routes.js reads it
src/content/            every word a visitor reads (see "Two languages")
src/pages/              one file per page; Order and OrderStatus for ordering, BetaReview for the review page
src/components/         the parts pages are made of: header, footer, hero, rows, steps, forms, pictures
src/commerce/           the buy section, the phone bar and when ordering is open (ordering.js)
src/lib/order.js        an order for BYKI OBD: what it costs and the checks on it (also used by server/src/)
src/lib/review.js       the beta tester review: its checks and the words for sharing it to Threads
src/styles/             tokens.css (colours, type, spacing), base, components, and one file per page in pages/
src/demo/, Demo.jsx     the Demo page, hidden while `demo` is false
server/src/             the payment service (see "Ordering")
api/reviews.js          saves a beta tester review (a Vercel function at /api/reviews)
content/legal/          the legal pages in Markdown, with their versions in registry.js
tools/                  the checks (check_content, check_code, check_demo, check_dist, budget), prerender.mjs,
                        images.mjs and og.mjs (pictures and share cards), qa/ (browser checks), vite/ (build plugins)
vercel.json             headers and the content security policy, redirects, and the rewrites for /api and order pages
```

## Images, share cards and icons

- **Pictures:** each master sits in `assets-src/<page>/` with a sidecar JSON. `npm run images` writes
  `src/assets/img/<page>/` (and `public/img/404/` for the 404).
- **Share cards:** `npm run og` renders `public/og/<lang>/<card>.jpg` from the words (`meta.ogLine`).
- **The demo phone's font:** `node tools/demo/subset-inter.mjs` writes `src/demo/inter-demo.woff2`.

## Rules the site keeps

- No em dashes in anything a visitor reads. Commas, full stops, colons, or "·".
- One primary button in view at a time (tools/qa checks it).
- Claims stay honest: Android only, OBD2 cars only, engine and emissions only. No ratings, no "works with all cars".
- Prices and fees come from `src/site.config.js` only; the build's output check stops on any other RM amount
  written into a page.

## Hosting

Vercel. `npm run build` writes every page as its own HTML file, so search engines read the words without running
the site, and `vercel.json` sets the headers, the redirects from old addresses, and the rewrites for `/api/` and the
order pages. The pages are static, so another host works too with the same rules, but the beta tester review needs
`api/reviews.js` running as a function, and the payment service runs on BYKI's own server (see "Ordering").
