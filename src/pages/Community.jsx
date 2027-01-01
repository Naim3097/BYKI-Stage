// /community and /ms/community: the BYKI Community, "The invitation" (ruling C29, amended by C30). Owner: the
// community builder.
//
// Until the store opens, every buy-intent action on the site leads here. Two sections, both light (the visual pass
// of 31 December 2026, DIRECTION 3 and rule T2: no dark-to-studio flip). First the invitation, on paper, in C29's
// order: the heading; the store lines and the join line; the owner's two reasons; one primary (the on-light ink
// pill), "Join on WhatsApp", that opens the group's invite link; and one small note. No image, no WhatsApp icon or
// logo. Then the purchase section (ruling C38; BuyModule, full variant) as #order on the studio surface, starting
// with a short ramp from paper (data-from, rule T3); no `bridge`, nothing crosses the edge (T1). On /community the
// section leaves out its own Community action and members' line, because the invitation above says both (request
// READ-to-BUY). From 1024 px the invitation is as tall as its words, so the purchase section's top shows in the
// first view.
// - The store lines follow GET /api/store as the buy module does (BuyModule.jsx), through the shared store
//   (src/commerce/store.js: one request per language, asked again at stateUntil, so an open tab moves to the early
//   access line at 7 am and to the after wording at 9 am by itself). ./community/line.js says which lines each answer
//   gets. The purchase section right below states the store's state in its status slot and reason line ("Orders
//   open soon.", the opening time), so since R1 wave 2 (31 December 2026) the invitation no longer repeats it, and
//   its join line has no "Until then": closed, waitlist and anything unknown show the join line only; before_open,
//   while early access is on, the members line (C30), then the join line; early_access the early access line, the
//   join line, and "Order with your code" to the section's code form (#order, on this page) as the secondary action
//   (C30); open, paused, sold_out and all_reserved the join line only (C29). Only `state`, `opensAt` and
//   `earlyAccessAt` are read: never a price (gate 14). `data-line` on the section names the answer's lines (soon,
//   when, early or after), for QA.
// - While the commerce hint is closed (how the site ships) the server always answers closed (store-state.js, rule
//   `mode`: the same COMMERCE_MODE builds the hint), so, like the buy module, the page asks nothing and shows the
//   closed wording from the first paint: nothing shifts. With the hint open, the server render and the first client
//   render show the neutral wording that is true in every state (no opening line, the join line), as the buy module
//   shows its neutral shell; after hydration store.js loads in its own chunk and the answer decides. A failed request
//   keeps the neutral wording. From the opening on, the answer is open, so nothing shifts then either.
// - Layout shift before the opening (Phase 4c integration, fix round 1). Before 9 am (before_open, early_access)
//   the answer adds a line above the join line and, in early access, the secondary "Order with your code".
//   Unheld, that pushed the reasons, the actions, the note and the footer down once: CLS 0.09 to 0.15 on phones,
//   over C14's 0.05. C29's order stays (the store lines first). Only in a build with the commerce hint open, the
//   section gets `invite--live`, and below 1024 px community.css holds, per width band and language, the height of
//   the tallest store lines (before_open with the members line) in `invite__lines`, and a second row for the pill
//   where it would wrap. The counts were measured when that set also held the opening line, so since R1 wave 2 they
//   hold more than the tallest set needs: no shift, only more room (to trim when /community is redrawn in R2).
//   The closed build has no `invite--live`.
//   The trade-off: from 9 am, phones and tablets show that held room as space under the join line, and phones also
//   under the green button, until a later deploy takes the held-room rules out of community.css. By then the page
//   is reached only from the footer. From 1024 px nothing is held: the heading sits beside the invitation, and the
//   shift there measured 0.004 to 0.034 from 1024 to 1920 px (06:30 and 07:00, answer held back 1.5 s), under the
//   limit.
// - The join link is the fact community.whatsappUrl, opened with rel="noopener noreferrer" (C29). It is an <a>
//   with the primary pill's classes and data-primary, because <ExternalLink> refuses chat.whatsapp.com until
//   request community-001 adds the host to externalHosts; then <ExternalLink> can take over.
// - The click sends community_join (request community-002 adds it to the allow-list; analytics is off at launch,
//   so nothing is sent).
// - The next-action bar is placed as on every stage page. It steps aside while the invitation's primary, the
//   purchase section (#order, data-aside) or the footer is in view.
import { useEffect, useState } from 'react';
import '../styles/pages/community.css';
import { Chapter } from '../components/Sections.jsx';
import { Rows, Row } from '../components/Rows.jsx';
import { Actions, ButtonLink } from '../components/Button.jsx';
import { NextBar } from '../components/Bars.jsx';
import { BuyModule } from '../commerce/BuyModule.jsx';
import { fill } from '../components/Text.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { useHydrated } from '../lib/hydrated.js';
import { commerceHint } from '../lib/env.js';
import { track } from '../lib/track.js';
import { lineFor } from './community/line.js';

const INVITE = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/;

/** Built with the commerce hint open: the store lines arrive after hydration, so community.css holds their room. */
const LIVE = commerceHint === 'open';

/** What the server renders: the closed wording while the hint is closed, else the wording true in every state. */
const RENDERED = { line: LIVE ? 'after' : 'soon', when: null, earlyAt: null };

const answers = new Map(); // lang -> the last answer, so a page reached by client-side navigation starts from it

/**
 * The store's answer for the page's language, or null: always null on the server and in the first client render
 * (hydration matches, 07 §4.8). After hydration it loads ../commerce/store.js in its own chunk and follows the shared
 * answer, which store.js asks for again at stateUntil. Only answers count: while loading, and after a failed
 * request, the last answer (or the server's render) stays.
 */
function useStoreAnswerLive() {
  const { lang } = usePage();
  const hydrated = useHydrated();
  const [answer, setAnswer] = useState(() => answers.get(lang) ?? null);
  useEffect(() => {
    let alive = true;
    let stop = null;
    import('../commerce/store.js')
      .then((s) => {
        if (!alive) return;
        stop = s.watchStore(lang, (e) => {
          if (e.status !== 'ready' || !e.body) return;
          answers.set(lang, e.body);
          setAnswer(e.body);
        });
      })
      .catch(() => {}); // the chunk did not load: the server's render stays
    return () => {
      alive = false;
      stop?.();
    };
  }, [lang]);
  return hydrated ? answer : null;
}

/** The hint is fixed when the site is built: with it closed the bundle keeps none of the code above. */
const useStoreAnswer = commerceHint === 'open' ? useStoreAnswerLive : () => null;

export default function Community() {
  const { lang } = usePage();
  const w = useWords('community');
  const s = lineFor(useStoreAnswer(), lang) ?? RENDERED;

  // The purchase section below says "Orders open soon." and the opening time: here only C30's lines.
  const opening = s.line === 'early' ? w.early.open : null;
  const first = s.line === 'when' && s.earlyAt ? fill(w.early.first, s.earlyAt) : null;
  const href = typeof w.join.href === 'string' && INVITE.test(w.join.href) ? w.join.href : null;

  return (
    <>
      <Chapter surface="paper" end className={LIVE ? 'invite invite--live' : 'invite'} labelledBy="invite-h" data-line={s.line}>
        <div className="grid">
          <h1 className="invite__title t-display grid__half-a" id="invite-h">{w.title}</h1>
          <div className="invite__body grid__half-b">
            <div className="invite__lines">
              {opening ? <p className="invite__when t-lead">{opening}</p> : null}
              {first ? <p className="invite__first t-lead">{first}</p> : null}
              <p className="invite__lead t-lead">{w.after}</p>
            </div>
            {w.reasons.length ? <Rows className="invite__why">
              {w.reasons.map((r) => <Row key={r} title={r} />)}
            </Rows> : null}
            {href ? (
              <>
                <Actions stack className="invite__act">
                  <a
                    className="btn btn--primary"
                    data-primary=""
                    href={href}
                    rel="noopener noreferrer"
                    onClick={() => track('community_join', { language: lang })}
                  >
                    {w.join.label}
                  </a>
                  {s.line === 'early' ? (
                    <ButtonLink to="/community#order" variant="secondary">{w.early.order}</ButtonLink>
                  ) : null}
                </Actions>
                <p className="invite__note t-note">{w.note}</p>
              </>
            ) : null}
          </div>
        </div>
      </Chapter>
      <Chapter id="order" surface="studio" data-from="paper" end data-aside="">
        <BuyModule variant="full" />
      </Chapter>
      <NextBar />
    </>
  );
}
