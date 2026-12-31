// Links. Inside the site use Link (from the router, re-exported here): English paths are written
// everywhere and become /ms/... on Malay pages. Outside the site use ExternalLink, which allows only the
// hosts in src/site.config.js (Google Play, WhatsApp) and can send a track() event.
import { externalHosts } from '../site.config.js';
import { track } from '../lib/track.js';
import { isAllowedExternal } from './Text.jsx';

export { Link, LanguageLink, localize, navigate } from '../router/index.jsx';

/**
 * A link to an allowed outside host. `event` is a track() event name ('play_store_click',
 * 'whatsapp_click') and `placement` one of the fixed placements (src/lib/track-events.js).
 * An empty href renders nothing (an owner link not set yet hides, like an empty fact).
 */
export function ExternalLink({ href, event, placement, onClick, children, ...rest }) {
  if (!href) return null;
  if (!isAllowedExternal(href)) {
    if (import.meta.env?.DEV) console.error(`<ExternalLink href="${href}">: only ${externalHosts.join(', ')} over https`);
    return null;
  }
  return (
    <a
      {...rest}
      href={href}
      rel="noopener noreferrer"
      onClick={(e) => {
        onClick?.(e);
        if (event) track(event, placement ? { placement } : {});
      }}
    >
      {children}
    </a>
  );
}
