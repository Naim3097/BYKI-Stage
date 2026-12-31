// The app store links and BYKI's social links (rulings C37, C50 trim T1, C54; plan 3.5). Owner: SYS.
// Two components, so a caller pays only for what it shows. Both import nothing but the site config.
//
// StoreLinks: a store link shows only once it is set in src/site.config.js (site.appStore, site.playStore).
// While neither is set it renders its children (a page's C55 store line), or nothing; the build then drops
// everything but that line, so it costs next to nothing until a store link exists.
//
//   <StoreLinks lang={lang} words={f.stores} className="ftr__stores" />                         the footer
//   <StoreLinks lang={lang} words={w.stores}><Text as="p" text={w.storeLine} /></StoreLinks>   a page
//
//   lang: the page's language, 'en' or 'ms', for the badge file.
//   words: { appStore, playStore }: appStore is the App Store badge's own words, its alt text ("Download on
//   the App Store", "Muat turun pada App Store"); playStore is the Google Play link's text ("Google Play" in
//   both languages). docs/revamp/build/badges.md §4.
//   Markup: ul.stores[role=list], App Store first. The App Store link holds Apple's badge, public/badges/
//   <lang>/app-store.svg, never altered (badges.md §2): an <img> 120 x 40, lazy, which base.css sizes by its
//   aspect, 40 px tall at least. Google Play is a text link until official badge files are approved (badges.md
//   §8). Each link is a.link.link--standalone (a 44 px target), rel="noopener noreferrer", in the same tab.
//   The caller lays the list out through className and keeps 10 px of clear space around the badge.
//
// SocialLinks: BYKI's accounts, each once its entry in site.social has a url; nothing while none has.
// The build cannot read a list's length ahead, but it can read its first entry: while site.social is [], the
// first line returns null and the build drops the rest, so the row costs nothing until an account is set
// (request CHROME-to-SYS, 31 December; contracts.md §14.8).
//
//   <SocialLinks label={f.follow} className="ftr__social" />     label: the row's name, "Follow BYKI"
//
//   Markup: nav[aria-label] > ul[role=list] > li > a.link.link--standalone (the network's name, from
//   site.social), rel="noopener noreferrer", in the same tab.
//
// - Store and social hosts must be in externalHosts (the go-live lane adds them with the links); check_content
//   fails the build on a link that is not https or not on a listed host.
// - No click events in R1: analytics is off at launch.
import { site } from '../site.config.js';

export function StoreLinks(props) {
  if (!site.appStore && !site.playStore) return props.children ?? null;
  const w = props.words || {};
  return (
    <ul className={['stores', props.className].filter(Boolean).join(' ')} role="list">
      {site.appStore ? (
        <li>
          <a className="link link--standalone" href={site.appStore} rel="noopener noreferrer">
            <img className="stores__badge" src={`/badges/${props.lang === 'ms' ? 'ms' : 'en'}/app-store.svg`} width="120" height="40" alt={w.appStore} loading="lazy" decoding="async" />
          </a>
        </li>
      ) : null}
      {site.playStore ? <li><a className="link link--standalone" href={site.playStore} rel="noopener noreferrer">{w.playStore}</a></li> : null}
    </ul>
  );
}

export function SocialLinks({ label, className }) {
  if (!site.social?.[0]) return null; // an empty list: the build folds this away (see above)
  const nets = site.social.filter((n) => n.url);
  return nets.length ? (
    <nav className={className} aria-label={label}>
      <ul role="list">
        {nets.map((n) => <li key={n.id}><a className="link link--standalone" href={n.url} rel="noopener noreferrer">{n.name}</a></li>)}
      </ul>
    </nav>
  ) : null;
}
