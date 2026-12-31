// The footer (03 §2.8, §2.9; 03b §6.0; ruling C54 and refinement plan §3.5, which override "no logo, no brand
// line"). On every page; id="footer" is where the header's Menu link goes without script.
// - Its tone (visual pass, 31 December; DIRECTION rule T3): the footer continues the page's last section. Mist
//   (a calm light footer) under a page that ends light, which is almost every page; raised (the dark one) under
//   a page that ends dark (/demo, /how-it-works). Its top eases out of that last section's colour. footer.css
//   finds the last section with :has(); without :has() the footer is the light one.
// - The brand column: the logo, linking to /, with its clear space (kit p9: X, the width of the I, 40/584 of the
//   logo's width). Drawn here (Logo, the kit's own paths) so it takes the tone: the letters in the surface's text
//   colour and the K in BYKI Green, the kit's primary logo on light (p7) and its reversed logo on dark (p10).
//   Below that space, as separate text and never locked to the logo (kit p26), the tagline with lang="ms".
//   Then the store badges and the social row (src/site.config.js). The store row is left out while both store
//   links are empty (Apple and Google allow their badges only for a live store page, badges.md §6), so the build
//   keeps none of it. The social row shows BYKI's four networks as glyphs, each a link once its url is set (the
//   owner, 31 December 2026: "Have them ready, we will provide actual link later").
// - Four groups. A legal page appears only once it is published (content/legal/registry.js); a group
//   with no links left is not shown. Order status only while the commerce hint is open; Cookie settings only
//   if analytics exists (it does not).
// - Promotion terms: not listed in R1 (C50 trim T4, applied at CHROME's measurement on 31 December: with the
//   early-access gate the footer cost 335 to 343 B of JS on every page of the open build, over CHROME's 250 B).
//   So nothing in the footer links to the terms before early access (plan §8.3 input 13). The gate (C54) comes
//   in R2.
// - The base row: the company line ("© year BYKI Auto Tech Sdn Bhd (SSM number) · address · email · phone",
//   each part hidden while empty, D7), the language switch, and Apple's credit line only while the App Store
//   badge shows (docs/revamp/build/badges.md §5: English on both languages, lang="en"; no Google line).
// - The year never prints below 2027 (C54): the build clock runs in UTC on Vercel, so Thursday's build would
//   otherwise print 2026 on launch day.
// - Checkout chrome: the logo and tagline, the Legal group, Contact and the company line (03 §2.9): no store
//   or social links, so nothing leads away from checkout (badges.md §6).
// - No WhatsApp icon, no personal email or phone, no placeholder (C54, C55).
// - <CompanyLine words={siteWords.footer} /> is the line alone, for frames without the app (404.html).
// Owner: CHROME (refinement plan §9.1).
import { Link, LanguageLink } from '../router/index.jsx';
import { languages, langIds } from '../i18n/index.js';
import { navigation, routeById, isPublished } from '../routes.js';
import { useWords } from '../content/index.js';
import { usePage } from '../lib/page.js';
import { buildYear, commerceHint } from '../lib/env.js';
import { site as config } from '../site.config.js';
import { StoreLinks, SocialLinks } from './StoreLinks.jsx';

/**
 * The BYKI logo in the footer's tone: the kit's vector paths (docs/revamp/brand-kit/vectors, 584 x 148, not
 * redrawn), the letters in currentColor and the K in BYKI Green (footer.css). Decorative here: the link around it
 * carries the name.
 */
function Logo() {
  return (
    <svg className="ftr__mark" viewBox="0 0 584 148" width="584" height="148" aria-hidden="true" focusable="false">
      <path fillRule="evenodd" d="M40 91L182 91C184.761 91 187 93.239 187 96L187 103C187 105.761 184.761 108 182 108L40 108ZM0 0L154.5 0L227 58L227 116C227 133.673 212.673 148 195 148L0 148L0 54L182 54C184.761 54 187 51.761 187 49L187 45C187 42.239 184.761 40 182 40L0 40Z" />
      <path d="M182.5 0L235.5 0L324 70.8L324 148L284 148L284 81.2Z" />
      <path d="M372 0L425 0L341.5 66.8L315 45.6Z" />
      <path d="M390 76L390 148L350 148L350 108Z" />
      <path className="ftr__k" d="M485 0L538 0L445.5 74L538 148L485 148L392.5 74Z" />
      <path d="M544 0L584 0L584 148L544 148Z" />
    </svg>
  );
}

/** True when a route exists in this build and, for a legal page, is published. */
function listed(id) {
  const r = routeById(id);
  if (!r) return false;
  return r.publishFlag ? isPublished(r.publishFlag) : true;
}

function Group({ id, title, links }) {
  if (!links.length) return null;
  return (
    <nav aria-labelledby={`fg-${id}`}>
      <h2 className="ftr__h" id={`fg-${id}`}>{title}</h2>
      <ul className="ftr__list" role="list">
        {links.map((l) => (
          <li key={l.to}><Link className="ftr__link" to={l.to}>{l.label}</Link></li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * "© year BYKI Auto Tech Sdn Bhd (SSM number) · address · email · phone": each part hidden while empty (D7;
 * ruling 16). `words` is the site words' footer block. The year is Math.max(buildYear, 2027) (C54), written as
 * a condition so the build folds it to one number.
 */
export function CompanyLine({ words: f }) {
  const parts = [f.address, f.email, f.phone].filter(Boolean);
  return (
    <p className="ftr__company">
      {`© ${buildYear < 2027 ? 2027 : buildYear} ${f.name ?? ''}`}
      {f.registration ? ` ${f.registration}` : null}
      {parts.map((p, i) => (
        <span key={i}>
          {' · '}
          {p === f.email ? <a className="link link--quiet" href={`mailto:${p}`}>{p}</a> : null}
          {p === f.phone ? <a className="link link--quiet" href={`tel:${p.replace(/[^\d+]/g, '')}`}>{p}</a> : null}
          {p !== f.email && p !== f.phone ? p : null}
        </span>
      ))}
    </p>
  );
}

export function Footer() {
  const { route, lang } = usePage();
  const w = useWords('site');
  const minimal = route.chrome === 'minimal';
  const page = (id) => ({ to: `/${id}`, label: w.pages[id] });
  const pages = (ids) => ids.filter(listed).map(page);

  const legal = pages(navigation.footer.legal);
  if (config.analytics?.mode && config.analytics.mode !== 'off') legal.push({ to: '/privacy#cookies', label: w.footer.cookies });

  const help = [
    ...pages(navigation.footer.help),
    { to: '/support#contact', label: w.footer.contact },
    ...(listed('warranty') ? [{ to: '/warranty#claim', label: w.footer.claim }] : []),
    ...(commerceHint === 'open' && listed('checkout-status') ? [{ to: '/checkout/status', label: w.footer.orderStatus }] : []),
  ];
  // Ruling C29: "BYKI Community" follows About in the Company group (the community builder's line).
  const company = navigation.footer.company.includes('community')
    ? navigation.footer.company
    : navigation.footer.company.flatMap((id) => (id === 'about' ? [id, 'community'] : [id]));

  const f = w.footer;

  return (
    <footer className="ftr mist" id="footer" data-aside="">
      <div className="wrap ftr__in">
        <div className="ftr__brand">
          <Link className="link link--standalone ftr__logo" to="/" aria-label={w.chrome.home}>
            <Logo />
          </Link>
          <p className="u-t2" lang="ms">{f.tagline}</p>
          {minimal ? null : (
            <>
              {config.appStore || config.playStore ? <StoreLinks lang={lang} words={f.stores} className="ftr__stores" /> : null}
              {config.social?.[0] ? <SocialLinks label={f.follow} className="ftr__social" /> : null}
            </>
          )}
        </div>
        <div className="ftr__groups">
          {minimal ? (
            <>
              <Group id="legal" title={f.legal} links={legal} />
              <Group id="help" title={f.help} links={[{ to: '/support#contact', label: f.contact }]} />
            </>
          ) : (
            <>
              <Group id="product" title={f.product} links={pages(navigation.footer.product)} />
              <Group id="help" title={f.help} links={help} />
              <Group id="company" title={f.company} links={pages(company)} />
              <Group id="legal" title={f.legal} links={legal} />
            </>
          )}
        </div>
        <div className="ftr__base">
          <CompanyLine words={f} />
          <ul className="ftr__langs" role="list" aria-label={w.chrome.languages}>
            {langIds.map((l) => (
              <li key={l}>
                <LanguageLink lang={l} aria-current={l === lang ? 'true' : undefined}>{languages[l].name}</LanguageLink>
              </li>
            ))}
          </ul>
          {config.appStore && !minimal ? (
            <p className="ftr__tm" lang="en">
              Apple, the Apple logo and iPhone are trademarks of Apple Inc., registered in the U.S. and other countries.<br />
              App Store is a service mark of Apple Inc., registered in the U.S. and other countries.
            </p>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
