// Words with inline formatting (07 §6.2 rule 2). A words string may hold **strong** and [label](/path#id);
// no HTML. null, undefined and '' render nothing: an empty fact hides its line (03b §4.1 rule 2).
//
//   <Text as="p" className="buy__text" text={w.buy.closed.text} />
//   <Text text={w.buy.price} values={{ price: store.price }} />   {name} tokens filled at run time
//
// Internal links go through the router's Link (localised to /ms on Malay pages); outside links only to the
// hosts in src/site.config.js (externalHosts), as https.
import { Link } from '../router/index.jsx';
import { externalHosts } from '../site.config.js';
import { fill } from '../lib/fill.js';

// fill() lives in src/lib/fill.js (request obd2-002), so a page that only fills {name} tokens can import it
// without this chunk; it is re-exported here so existing imports keep working.
export { fill };

// C50 trim (BUILDS-1): the development messages test import.meta.env?.DEV in place, as Button.jsx does, so the
// production build folds them away (a helper function kept every message in the shipped JS).

/** True for https links to the hosts words may link to (Google Play, WhatsApp). */
export function isAllowedExternal(href) {
  try {
    const u = new URL(href);
    return u.protocol === 'https:' && externalHosts.includes(u.hostname);
  } catch {
    return false;
  }
}

/** The inline nodes of one words string. */
export function inline(text) {
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  const out = [];
  let last = 0;
  let n = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      out.push(<strong key={`s${n++}`}>{m[1]}</strong>);
    } else {
      const label = m[2];
      const href = m[3];
      if (href.startsWith('/')) out.push(<Link key={`l${n++}`} to={href} className="link">{label}</Link>);
      else if (href.startsWith('mailto:') || href.startsWith('tel:')) out.push(<a key={`l${n++}`} href={href} className="link">{label}</a>);
      else if (isAllowedExternal(href)) out.push(<a key={`l${n++}`} href={href} className="link" rel="noopener noreferrer">{label}</a>);
      else {
        if (import.meta.env?.DEV) console.error(`[Text] link refused (not a site path or an allowed host): ${href}`);
        out.push(label);
      }
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Renders a words string. `as` is the element (span by default); other props go to it. */
export function Text({ as: Tag = 'span', text, values, children, ...rest }) {
  const raw = text !== undefined ? text : children;
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw !== 'string') return <Tag {...rest}>{raw}</Tag>;
  const s = fill(raw, values);
  if (s === null || s === '') return null;
  return <Tag {...rest}>{inline(s)}</Tag>;
}
