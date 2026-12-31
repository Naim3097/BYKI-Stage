# tools/qa

The site's QA scripts (07 §13). They test a built site in the installed Chrome (headless, through
`playwright-core`, `channel: 'chrome'`), with `axe-core`, Lighthouse and plain HTTP. Nothing here changes the
site, and nothing is sent anywhere except to the site under test.

Needs `tools/node_modules` (`npm --prefix tools install`) and Google Chrome installed.

## Run it

```sh
# Final QA: build into dist/, start vite preview on 5181, run every check, stop the preview.
node tools/qa/run.mjs --build --build-dir dist

# A build that already exists in dist/ (vite preview on 5181 is started and stopped by the script).
node tools/qa/run.mjs

# Phase 4, while builders work: your own build folder and your own port, never 5181 and never dist/.
BUILD_DIR=<scratch>/dist npm run build
node tools/qa/run.mjs --build-dir <scratch>/dist --port 5212

# A preview that is already running (the script starts nothing and stops nothing).
node tools/qa/run.mjs --base http://localhost:5212 --build-dir <scratch>/dist

# One check, or a few, or a few pages.
node tools/qa/axe.mjs --build-dir <scratch>/dist --port 5212
node tools/qa/run.mjs --only console,axe --pages /,/ms,/adapter,/ms/adapter
node tools/qa/run.mjs --skip lighthouse,shots
```

In Git Bash, a leading `/` in an argument turns into the Git install folder (`/ms` becomes
`C:/Program Files/Git/ms`). The scripts undo that for `--pages` and `--lh-pages`, or write the paths without
the slash (`home,ms/adapter`), or set `MSYS_NO_PATHCONV=1`.

`--build` refuses to run without `--build-dir` (or `BUILD_DIR`), so a Phase 4 run never overwrites `dist/` by
accident. The preview the script starts is stopped by its own process id at the end, also on Ctrl+C. It
refuses a port that is already in use instead of reusing someone else's server.

### Options

| Option | Meaning |
|---|---|
| `--base <url>` | Test this origin and start nothing: a running preview, or a preview deployment |
| `--build-dir <dir>` | The build to read and serve. Default: `BUILD_DIR`, else `dist/` |
| `--port <n>` | Port for the preview the script starts (no `--base`). Default 5181 |
| `--build` | `npm run build` into `--build-dir` first |
| `--run <name>` / `--out <dir>` | Output folder name under `tools/qa/out/`, or another folder |
| `--only <a,b>` / `--skip <a,b>` | Choose checks (run.mjs) |
| `--pages </,/ms/x>` | Only these pages (the 404 views with `/404`) |
| `--widths <320,390>` | Widths for shots and overflow |
| `--concurrency <n>` | Page views at the same time (default 4; INP and Lighthouse always run one at a time) |
| `--lh-runs <n>` / `--lh-pages <list>` | Lighthouse runs per page (default 3) and which pages (default all) |
| `--vercel <file>` | Read redirects and headers from another file (headers, redirects, links) |

A protected preview deployment needs `VERCEL_AUTOMATION_BYPASS_SECRET` in the shell. The header is added
only to requests for the `--base` origin and is never written to a file (07 §13.1). Ruling 10: QA normally
runs locally against a vite preview, where no secret is used.

## Output

`tools/qa/out/<run>/` (git-ignored; `<run>` is the date and time unless `--run` names it):

- `summary.txt` and `summary.json`: the table below and the verdict;
- `<check>.json` per check: every failure (page, width, message, detail, and whether the page is still a
  placeholder), warnings, skipped parts, notes and the measurements;
- `shots/<lang>/<page>-<width>[-reduced|-forced].jpg`;
- `lighthouse/<page>.json`: every run, trimmed.

The console shows a summary table with a column for failures on placeholder pages (pages that still show
`src/pages/<Name>.jsx`): those are expected until the page's builder lands it.

Exit codes: 0 all checks passed (warnings allowed), 1 a check failed or errored, 2 the run could not start.

## The checks

| Script | Fails on |
|---|---|
| `pages.mjs` | The page list from the build and `sitemap.xml`: a sitemap URL without a page, an indexable page missing from the sitemap, a page without its twin, a wrong `lang`, a route in `src/route-table.js` without a page, no `404.html` |
| `shots.mjs` | Full-page JPEGs of every page at 320 to 1920 px, plus reduced motion and forced colours at 390 and 1280 px. A page that does not load, a wrong status, a blank (one-colour) screenshot, and two primary actions in one view at 390 and 1440 px (03 §2.3) |
| `overflow.mjs` | At every width: a document wider than the viewport, any element past either edge (overflow hidden on `<body>` does not excuse it), text clipped by `overflow: hidden` or `clip` |
| `console.mjs` | At 390 and 1280 px, loading and scrolling: console errors and warnings, page errors, failed requests, responses of 400 or more, CSP violations, "hydration" lines, a page that does not hydrate, and any request to another origin |
| `axe.mjs` | axe-core (wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) at 390 and 1280 px, also with each disclosure and sheet open, `<details>` open and the checker result; the required best-practice rules (one H1, heading order, landmarks); targets under 44 px; not exactly one visible H1; WCAG 2.5.3 label in name at 390 and 1440 px, and ruling C12 on the language link |
| `keyboard.mjs` | Tab order not starting with the skip link; the skip link not leading into `<main>`; a focused element that is invisible, has no focus ring, a ring under 3:1, or is entirely hidden (WCAG 2.4.11), walking with Tab and Shift+Tab; a keyboard trap; a sheet that does not take focus, lets it out, or does not close on Escape and return focus |
| `hydration.mjs` | No hydration in 6 s or a hydration line; without JavaScript: no visible H1, wrong `lang`, hidden reveal blocks, no Menu fallback to `#footer`, broken first-view images; client navigation that reloads, keeps the old title, does not focus the H1 or the top; Back that loses the scroll position; a language switch that drops the query or fragment; a fragment target not in view on load; reveal blocks at 390 and 1280 px that are not shown at once with reduced motion, lack `is-in` in the first view or stay hidden when scrolled in (blocks with no box at that width are left out) |
| `motion.mjs` | From `document.getAnimations()` sampled while loading and scrolling: longer than 1.2 s, repeating, more than one moving thing in view at once, moving by layout instead of transform, anything running under reduced motion (07 §10.4) |
| `weight.mjs` | First view at 390 x 844 px, DPR 3, network idle, no scrolling: over 350,000 bytes transferred. Records the LCP element and the heaviest files |
| `inp.mjs` | With the CPU 4x slower: an interaction (disclosures, buttons, a select, a text field, the menu, the language switch) over 200 ms to the next paint in every run (a median over 200 ms with a fast run is a warning). Forms are never submitted |
| `lighthouse.mjs` | Mobile, simulated, median of 3: LCP over 2.5 s, FCP over 1.0 s (C14), CLS over 0.05, TBT over 200 ms, accessibility under 100, best practices under 95, SEO under 100 on indexed pages. Local preview only |
| `redirects.mjs` | Every `vercel.json` redirect (status, Location, destination answers 200, fragment target exists in a real browser); trailing slashes; page statuses; 03 §3.1 to §3.6 cases (`config.mjs`); `recover.js` on the 404; `/start` by browser language |
| `headers.mjs` | A header name set by two `vercel.json` rules for one path; the 07 §5.2 matrix, statically and on live responses; a header sent twice; HSTS on https |
| `links.mjs` | An internal link to nowhere, with capitals or a trailing slash, or into the other language (unless it is a language switch); a fragment that does not resolve as an id or alias; ruling C7's kept anchors and 03 §3.2's aliases; the menu's links. External links are listed, never requested |

Thresholds, widths and lists (kept anchors, aliases, redirect cases, header sample paths) are in
`tools/qa/config.mjs`, each with its source. `tools/qa/qa.test.mjs` tests the pure parts (option parsing,
the redirect headers, motion grouping, the header matrix, Lighthouse trimming) and runs with `npm test`.

## Things to know

- **Local preview against Vercel.** `tools/vite/preview.mjs` mirrors `vercel.json`. Since request
  qa-tools-000 (29 December 2026) its redirects keep the request's query (`/start?utm_source=box` goes to
  `/guide?utm_source=box#start`, 07 §5.3 item 5), and the router replaces a doubled slash in the address
  (`//adapter` is served directly, then shows `/adapter`). Both still need confirming on the first preview
  deployment, where Vercel may answer `//adapter` differently. It compresses with gzip but skips files under 1 kB and the 404, so weight totals
  are close and slightly high, and compression is judged only on a deployment. Vercel's own headers (HSTS,
  `X-Robots-Tag` on previews) are checked only against a deployment.
- **Non-production builds** mark every page noindex by design, so Lighthouse judges SEO without the
  `is-crawlable` audit, on the pages listed in `sitemap.xml`.
- **Noise.** INP and Lighthouse run one page at a time. On this laptop an idle GPU took 200 to 540 ms to
  present the first frame after a click, with no script work at all; `inp.mjs` keeps frames coming with a
  2 px compositor-only animation, after which the same clicks measured 16 to 56 ms. A page over the INP
  limit runs twice more; an interaction fails only when every run is over (other programs only add time),
  and a median over the limit with a fast run is a warning. Each page view first clicks plain text (no
  handler): under 16 ms on a quiet machine; its time is given with every INP failure, and a median of 48 ms
  or more is noted as a busy machine. Lighthouse warms Chrome up with one unjudged run and
  gives a page whose median fails any metric two more runs (some runs show long tasks no script caused,
  which push TBT, FCP and LCP); each run's numbers, the benchmark index and that unattributable time are in
  `lighthouse/<page>.json`. Take final numbers on a quiet machine: close background programs first (here a
  Creative Cloud service kept one core busy all afternoon, and plain-text clicks took a median 120 ms).
- **Stray errors.** A library error outside any check (puppeteer inside Lighthouse threw "Target closed"
  when the laptop went to sleep) is a warning on the running check, and a lost Lighthouse Chrome is replaced.
  An uncaught error stops the run only after the preview and browsers are closed, and the finished checks
  still get their summary (exit 2).
- **Time.** A full run of 38 pages took 26 minutes on this laptop when it was quiet: Lighthouse 10 (3 runs
  per page), the 520 screenshots 4, INP 2.5. On a busy machine Lighthouse took 13 and INP 7 (more pages need
  three runs). `--skip lighthouse,shots`, `--lh-pages` and `--pages` shorten it while working.
- **Nothing outward.** Each browser context aborts requests to any origin but the one under test (the CSP
  allows only `'self'` anyway) and `console.mjs` reports them; external links are never requested;
  Lighthouse runs only against the local preview.
- **No state changes.** The checks fill no form they submit, place no order and call no payment API. They
  type into fields (`inp.mjs`) and open menus, sheets and disclosures, then close the page.
