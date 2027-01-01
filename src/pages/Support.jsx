// /support and /ms/support: BYKI support, "The paper", task first (03b §6.9; 02 §12.2). Owner: the guide and support
// builder. Visual reference: the key screen direction/final/support.html (ruling 17).
//
// - The head: Bykie "Present" (06 §3.10 S1, decorative) opens a hand toward the H1, the lead and the task rows, one
//   row per section. "Contact us" joins the rows once a contact detail is set (the key screen).
// - Sections, each a heading on the left and its paths and questions on the right from 1024 px: #buying,
//   #ordering (only while orders are taken), #setup (the old #app and #adapter groups keep their ids on their
//   sub-headings), #connection, #results, #warranty, #contact. 03 §1.4's old #car goes to "Will BYKI work with my
//   car?" and #orders to #buying (ruling C7), as router aliases. Router aliases are fixed, so the ordering section
//   cannot take the old #orders id once the store opens: it is #ordering, right after #buying, where #orders lands.
// - Troubleshooting as visible paths into the guide (02 §12.2); questions as native details (02 §9.13). A link to
//   one question (/support#iphone) opens it.
// - #contact is always on the page, because the footer and /contact lead to it: its rows come from the owner's
//   contact facts, and while none is set its one action is "Join the BYKI Community" (rulings 16 and C55). Never a
//   placeholder. R3 (the owner's item 4, 1 January 2027): no "Support contact details are not published yet." line.
// - #buying's paths: the checker, and the demo only while the owner's Demo switch is on (src/lib/demo.js).
// - The phones (ruling C37): "Which phones" gives the requirement block in running text, and its iPhone line
//   ({fact:app.ios}) on its own line, hidden while the fact is empty (contracts.md 14.4). "Where can I download the
//   app?" gives C55's store line with its Community action until a store link is set in site.config.js, then the
//   links as text, App Store first: the store badges appear only in the footer and the /app head (ruling C47), and
//   Apple allows one App Store badge per layout (docs/revamp/build/badges.md §6).
// - The commerce part (rulings C29 and C30): the prerender shows the store closed, and "How do I order BYKI OBD?"
//   leads to the BYKI Community (with the opening time in before_open). Once GET /api/store says orders are being
//   taken (open, or early access from 7 am), the price question, the ordering section and its task row appear,
//   with every amount and time from the server's answer (brief gate 14). While ordering is paused, sold out or
//   fully reserved, no ordering answer shows: the buy module says why. Nothing here buys: the ordering answers
//   point to /adapter#order.
// - No buy module, no band, no primary pill (03 §4.8): the page's actions are links.
import '../styles/pages/support.css';
import { useEffect, useRef } from 'react';
import { PageHead } from '../components/Sections.jsx';
import { Questions } from '../components/Questions.jsx';
import { Spec } from '../components/Spec.jsx';
import { Picture } from '../components/Picture.jsx';
import { Text, fill } from '../components/Text.jsx';
import { Link, ExternalLink } from '../components/Link.jsx';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { showLink } from '../lib/demo.js';
import { useLocation } from '../router/index.jsx';
import { routeById, isPublished } from '../routes.js';
import { site as config } from '../site.config.js';
import { track } from '../lib/track.js';
import present from '../assets/img/support/bykie-present.js';
import { useStore, rm, lastMinute, myTime, HELD } from './support/store.js';

/** Old fragments (03 §1.4; ruling C7): #car is now "Will BYKI work with my car?"; #orders is the buying section. */
export const aliases = { car: '/support#works', orders: '/support#buying' };

/** S1: 5.25rem wide on phones, 9rem from 768 px, at most 15rem in its three columns from 1024 px (the key screen). */
const PRESENT_SIZES = '(min-width: 64rem) 15rem, (min-width: 48rem) 9rem, 5.25rem';

const TROUBLE = ['not-found', 'pin', 'no-response', 'drops'];
const RESULT_PATHS = [
  ['results', '/guide#results'],
  ['not-checked', '/guide#trouble-not-checked'],
  ['code-returns', '/guide#trouble-code-returns'],
  ['light-no-code', '/guide#trouble-light-no-code'],
  ['codes', '/obd2#codes'],
];

/** True when a page is in this build and, for a legal page, published (as the footer decides). */
function listed(id) {
  const r = routeById(id);
  if (!r) return false;
  return r.publishFlag ? isPublished(r.publishFlag) : true;
}

const has = (s) => typeof s === 'string' && s !== '';
// A Malaysian number from its digits with the country code, the way people write it: 60163336301 -> 016-333 6301.
/**
 * WhatsApp's mark as an outline in the footer glyphs' line style (24 px grid, 1.75 stroke in the text colour, round
 * ends; src/components/StoreLinks.jsx), never in WhatsApp's green. Support only, so no other page carries it.
 */
function WhatsAppGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  );
}

const myNumber = (d) => {
  const n = d.startsWith('60') ? `0${d.slice(2)}` : d;
  if (n.length === 10) return `${n.slice(0, 3)}-${n.slice(3, 6)} ${n.slice(6)}`;
  return n.length === 11 ? `${n.slice(0, 3)}-${n.slice(3, 7)} ${n.slice(7)}` : n;
};

/** A question's answer: the words with their inline links, then an optional link on its own line. */
function answer(text, more) {
  return (
    <>
      <Text as="p" text={text} />
      {more}
    </>
  );
}

const own = (to, label) => (
  <p>
    <Link className="link link--standalone" to={to}>{label}</Link>
  </p>
);

/** A question, or null when its question or answer words are missing: an empty fact makes them null (ruling 16). */
function ask(id, q, text, more) {
  return has(q) && has(text) ? { id, q, a: answer(text, more) } : null;
}

const shown = (items) => items.filter(Boolean);

/**
 * The app store links that are set, as text links, App Store first (ruling C37; plan 3.5). Never the badges here:
 * they appear only in the footer and the /app head (ruling C47; Apple: one App Store badge per layout). Not the
 * class "stores": that is StoreLinks' badge row. The Play link keeps its click event, as before.
 */
function storeLinks(words) {
  return (
    <ul className="store-links" role="list">
      {config.appStore ? <li><ExternalLink className="link link--standalone" href={config.appStore}>{words.appStore}</ExternalLink></li> : null}
      {config.playStore ? <li><ExternalLink className="link link--standalone" href={config.playStore} event="play_store_click">{words.playStore}</ExternalLink></li> : null}
    </ul>
  );
}

function Paths({ items }) {
  return (
    <ul className="paths" role="list">
      {items.map(([key, to, text]) => (
        <li key={key}>
          <Link className="link link--standalone" to={to}>{text}</Link>
        </li>
      ))}
    </ul>
  );
}

function Sec({ id, title, children }) {
  return (
    <section className="sec" id={id} aria-labelledby={`${id}-h`}>
      <div className="grid">
        <div className="grid__half-a">
          <h2 className="t-head sec__h" id={`${id}-h`}>{title}</h2>
        </div>
        <div className="grid__half-b">{children}</div>
      </div>
    </section>
  );
}

/** "A, B or C" in the page's language. */
function list(items, or) {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')}${or}${items[items.length - 1]}`;
}

/** The ordering answers, from the store's open body. A question whose value is missing is left out. */
function orderItems(o, store) {
  const days = (d) => (!d ? '' : d[0] === d[1] ? String(d[0]) : fill(o.days, { from: d[0], to: d[1] }));
  const methods = store.methods.map((m) => o.methods[m]).filter(Boolean);
  const { delivery } = store;
  const i = o.items;
  return shown([
    ask('order-how', i.how.q, i.how.a),
    methods.length ? ask('order-methods', i.methods.q, fill(i.methods.a, { methods: list(methods, o.or) })) : null,
    delivery
      ? ask('order-delivery', i.delivery.q, fill(i.delivery.a, {
        west: rm(delivery.west.fee), east: rm(delivery.east.fee), westDays: days(delivery.west.days), eastDays: days(delivery.east.days),
      }))
      : null,
    ask('order-receipt', i.receipt.q, i.receipt.a),
    ask('order-failed', i.failed.q, i.failed.a),
    ask('order-cancel', i.cancel.q, i.cancel.a, listed('returns') ? own('/returns', i.cancel.link) : null),
    store.max ? ask('order-workshop', i.workshop.q, fill(i.workshop.a, { max: store.max })) : null,
  ]);
}

/** The price answer: the dated launch wording while the launch price applies (03b §2.5), else the price alone. */
function priceAnswer(p, store, lang) {
  if (store.price === null) return null;
  const price = rm(store.price);
  if (store.launch) {
    const at = lastMinute(store.launch.until, lang);
    const until = at ? fill(p.when, at) : null;
    if (until) return fill(p.launch, { price, until, next: rm(store.launch.next) });
  }
  return fill(p.a, { price });
}

export default function Support() {
  const { lang } = usePage();
  const w = useWords('support');
  const loc = useLocation();
  const store = useStore(lang);

  const taking = Boolean(store?.taking);

  // A link to one question (/support#iphone) opens it. Three cases Layout does not scroll for, handled here
  // until request guide-support-001 is applied:
  // - an old fragment this page answers with an alias (#car, #orders): App replaces the address after this effect
  //   has run, and on a first load no location update follows, so the page goes to the alias's target itself;
  // - the same alias during a later visit: the address is replaced in place, with no new history key;
  // - a fragment whose target appears only once the store answers (#ordering, #price).
  const seen = useRef(loc.key);
  const pending = useRef(null);
  useEffect(() => {
    let id = loc.hash ? loc.hash.slice(1) : '';
    try { id = decodeURIComponent(id); } catch { /* keep it as it is */ }
    const alias = Object.prototype.hasOwnProperty.call(aliases, id) ? aliases[id] : null;
    const target = alias ? alias.slice(alias.indexOf('#') + 1) : id;
    const el = target ? document.getElementById(target) : null;
    const replaced = seen.current === loc.key && loc.action === 'hash';
    seen.current = loc.key;
    pending.current = el ? null : target || null;
    if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    if (alias || replaced) el.scrollIntoView({ block: 'start' });
  }, [loc.key, loc.hash]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = taking && pending.current ? document.getElementById(pending.current) : null;
    if (!el) return;
    pending.current = null;
    if (el.tagName === 'DETAILS') el.open = true;
    el.scrollIntoView({ block: 'start' });
  }, [taking]);

  const c = w.contact;
  const contact = [
    has(c.emailValue)
      ? {
        k: c.email,
        v: (
          <a className="link" href={`mailto:${c.emailValue}`} onClick={() => track('contact_click', { method: 'email', placement: 'support_contact' })}>
            {c.emailValue}
          </a>
        ),
      }
      : null,
    has(c.phoneValue)
      ? {
        k: c.phone,
        v: (
          <a className="link" href={`tel:${c.phoneValue.replace(/[^\d+]/g, '')}`} onClick={() => track('contact_click', { method: 'phone', placement: 'support_contact' })}>
            {c.phoneValue}
          </a>
        ),
      }
      : null,
    has(c.hoursValue) ? { k: c.hours, v: c.hoursValue } : null,
  ].filter(Boolean);
  const reachable = has(config.whatsapp) || contact.some((r) => r.k !== c.hours);

  const b = w.buying;
  const price = taking ? priceAnswer(b.price, store, lang) : null;
  // Before the store opens, ordering leads to the BYKI Community (C29), with the opening time once it is known.
  const opens = store?.opensAt ? myTime(store.opensAt, lang, { weekday: true }) : null;
  const order = (opens && fill(b.order.before, opens)) || b.order.a;
  const buying = shown([
    ...b.items.map((it) => {
      if (it.id === 'works') return ask(it.id, it.q, it.a, own('/compatibility', it.link));
      if (it.id === 'why-adapter') return ask(it.id, it.q, has(it.a) && reachable ? `${it.a} ${it.help}` : it.a);
      // C37's iPhone line on its own line, hidden while app.ios is empty (the string is then null).
      if (it.id === 'phones') return ask(it.id, it.q, it.a, has(it.ios) ? <Text as="p" text={it.ios} /> : null);
      return ask(it.id, it.q, it.a);
    }),
    // While orders are taken the price takes the community answer's place; while they are held, neither shows.
    taking ? ask(b.price.id, b.price.q, price) : null,
    !taking && !HELD.has(store?.state) ? ask(b.order.id, b.order.q, order) : null,
  ]);

  const s = w.setup;
  const app = shown(s.app.items.map((it) => {
    if (it.id !== 'download') return ask(it.id, it.q, it.a);
    // Ruling C55: the store line with its Community action until a store link is set; then the links themselves.
    // Under either, the iPhone tester line while the App Store link is not set (the owner, 1 January 2027, item 11).
    const ios = !config.appStore && has(it.iphone) ? <Text as="p" text={it.iphone} /> : null;
    return config.appStore || config.playStore ? { id: it.id, q: it.q, a: <>{storeLinks(it.stores)}{ios}</> } : ask(it.id, it.q, it.a, ios);
  }));
  const adapter = shown(s.adapter.items.map((it) => ask(it.id, it.q, it.a)));

  const cn = w.connection;
  const connection = shown(cn.items.map((it) => ask(it.id, it.q, it.a, own('/guide#trouble', it.link))));
  const results = shown(w.results.items.map((it) => ask(it.id, it.q, it.a)));
  const orders = taking ? orderItems(w.orders, store) : [];

  const tasks = [
    ['buying', w.tasks.buying],
    ...(orders.length ? [['ordering', w.tasks.orders]] : []),
    ['setup', w.tasks.setup],
    ['connection', w.tasks.connection],
    ['results', w.tasks.results],
    ['warranty', w.tasks.warranty],
    ...(reachable ? [['contact', w.tasks.contact]] : []),
  ];

  return (
    <div className="wrap">
      <PageHead className="shead" titleClassName="t-page" title={w.head.h} lead={<Text text={w.head.lead} />}>
        <div className="shead__fig">
          <Picture image={present} alt="" sizes={PRESENT_SIZES} imgClassName="shead__img" />
        </div>
        <nav className="shead__tasks" aria-label={w.head.tasks}>
          <ul className="tasks" role="list">
            {tasks.map(([id, label]) => (
              <li key={id}>
                <Link className="tasks__link" to={`/support#${id}`}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </PageHead>

      <Sec id="buying" title={b.h}>
        <Paths
          items={[
            ['compatibility', '/compatibility', b.paths.compatibility],
            ['demo', '/demo', b.paths.demo],
          ].filter(([, to]) => showLink(to))}
        />
        <Questions items={buying} />
      </Sec>

      {orders.length ? (
        <Sec id="ordering" title={w.orders.h}>
          <Questions items={orders} />
        </Sec>
      ) : null}

      <Sec id="setup" title={s.h}>
        <Paths
          items={[
            ['start', '/guide#start', s.paths.start],
            ['connect', '/guide#connect', s.paths.connect],
          ]}
        />
        <h3 className="sec__sub" id="app">{s.app.h}</h3>
        <Questions items={app} />
        <h3 className="sec__sub" id="adapter">{s.adapter.h}</h3>
        <Questions items={adapter} />
      </Sec>

      <Sec id="connection" title={cn.h}>
        <Paths items={TROUBLE.map((id) => [id, `/guide#trouble-${id}`, cn.paths[id]])} />
        <Questions items={connection} />
      </Sec>

      <Sec id="results" title={w.results.h}>
        <Paths items={RESULT_PATHS.map(([id, to]) => [id, to, w.results.paths[id]])} />
        <Questions items={results} />
      </Sec>

      <Sec id="warranty" title={w.warranty.h}>
        <Text as="p" className="t-lead" text={w.warranty.lead} />
        {listed('returns') ? (
          <p className="support__more">
            <Link className="link link--standalone" to="/returns">{w.warranty.returns}</Link>
          </p>
        ) : null}
      </Sec>

      <Sec id="contact" title={c.h}>
        <p className="t-lead">{c.lead}</p>
        {/* WhatsApp (the owner, 1 January 2027: "Make the number clickable"; then "The Whatsapp, just make it icon"): the
            mark stands for the word, and the mark and the number are one link that opens a chat with BYKI. */}
        {has(config.whatsapp) ? (
          <p className="contact__wa">
            <ExternalLink className="link" href={`https://wa.me/${config.whatsapp}`} onClick={() => track('contact_click', { method: 'whatsapp', placement: 'support_contact' })}>
              <WhatsAppGlyph /><span className="u-sr">{c.whatsapp} </span>{myNumber(config.whatsapp)}
            </ExternalLink>
          </p>
        ) : null}
        {contact.length ? <Spec className="contact__rows" rows={contact} /> : null}
        {reachable ? null : (
          <p className="support__more">
            <Link className="link link--standalone" to="/community">{c.status.action}</Link>
          </p>
        )}
      </Sec>
    </div>
  );
}
