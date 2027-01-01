// The phone and tablet menu (03 §2.5; 02 §9.2; final direction home.html, the sheet). Owner: the
// design-system builder. Rendered by the header only after hydration: without script, the header's Menu link
// goes to the footer, which lists every page.
// - Items in the lower half, within thumb reach: the first group at 28 px, the second at body size, the
//   language switch with full names (current by weight, aria-current="true"), then the state's one action
//   (green on the stage) and a second Close at the bottom right.
// - Sheet.jsx traps focus, closes on Escape and locks the page behind.
import { Link, LanguageLink } from '../router/index.jsx';
import { languages, langIds } from '../i18n/index.js';
import { navigation, routeById } from '../routes.js';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { Sheet, SheetClose } from './Sheet.jsx';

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
      <ul className="sheet__langs" role="list" aria-label={site.chrome.languages}>
        {langIds.map((l) => (
          <li key={l}>
            <LanguageLink className="sheet__small" lang={l} aria-current={l === lang ? 'true' : undefined} onClick={onClose}>
              {languages[l].name}
            </LanguageLink>
          </li>
        ))}
      </ul>
      <div className="sheet__foot">
        <Link className="btn btn--primary" to={action.to} data-primary="" onClick={onClose}>{action.label}</Link>
        <SheetClose onClose={onClose} opener={opener}>{site.chrome.close}</SheetClose>
      </div>
    </Sheet>
  );
}
