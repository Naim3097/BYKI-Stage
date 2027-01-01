// The phone and tablet menu (03 §2.5; redesigned 1 January 2027 at the owner's request: "cleaner, sleeker and more
// premium ... a minimalist hamburger-style menu ... clean spacing and a polished opening/closing transition").
// Owner: the design-system builder. Rendered by the header only after hydration: without script, the header's menu
// link goes to the footer, which lists every page.
// - The pages first, in large type, then the smaller pages; at the bottom, within thumb reach, the language switch
//   (full names, current by weight, aria-current="true") and the state's one action, full width. The header's
//   button (a cross while open) closes it; so do Escape and any link.
// - Sheet.jsx traps focus, locks the page behind and fades the menu in and out (the links rise a little as it opens).
import { Link, LanguageLink } from '../router/index.jsx';
import { languages, langIds } from '../i18n/index.js';
import { navigation, routeById } from '../routes.js';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { Sheet } from './Sheet.jsx';

export function Menu({ open, onClose, opener, action }) {
  const { route, lang } = usePage();
  const site = useWords('site');

  // Only routes of this build: the Demo page drops out while its switch is off (src/lib/demo.js).
  const item = (id, cls) => (!routeById(id) ? null : (
    <li key={id}>
      <Link className={cls} to={`/${id}`} aria-current={route.id === id ? 'page' : undefined} onClick={onClose}>
        {site.pages[id]}
      </Link>
    </li>
  ));

  return (
    <Sheet id="menu" open={open} onClose={onClose} opener={opener} label={site.chrome.sheet}>
      <ul className="sheet__main" role="list">
        {navigation.menu.map((id) => item(id, 'sheet__link'))}
      </ul>
      <ul className="sheet__more" role="list">
        {navigation.menuMore.map((id) => item(id, 'sheet__small'))}
      </ul>
      <div className="sheet__foot">
        <ul className="sheet__langs" role="list" aria-label={site.chrome.languages}>
          {langIds.map((l) => (
            <li key={l}>
              <LanguageLink className="sheet__small" lang={l} aria-current={l === lang ? 'true' : undefined} onClick={onClose}>
                {languages[l].name}
              </LanguageLink>
            </li>
          ))}
        </ul>
        <Link className="btn btn--primary sheet__act" to={action.to} data-primary="" onClick={onClose}>{action.label}</Link>
      </div>
    </Sheet>
  );
}
