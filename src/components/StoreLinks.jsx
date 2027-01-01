// The app store badges and BYKI's social links (rulings C37, C50 trim T1, C54; plan 3.5; the owner, 31 December
// 2026 about 23:05: "Social Media icon? App download badge? Have them ready, we will provide actual link later.").
// Two components, so a caller pays only for what it shows. Both import nothing but the site config.
//
// StoreLinks: a badge shows only once its store link is set in src/site.config.js (site.appStore, site.playStore).
// That is the stores' own rule, not a choice: Apple's badge may be used only for an app that is in the App Store,
// and Google's badge must lead to the app's Google Play page (docs/revamp/build/badges.md §6, §7). So the badges
// are ready and appear the moment the owner's links are set. While neither is set it renders its children (a
// page's C55 store line), or nothing.
//
//   <StoreLinks lang={lang} words={f.stores} className="ftr__stores" />                         the footer
//   <StoreLinks lang={lang} words={w.stores}><Text as="p" text={w.storeLine} /></StoreLinks>   a page
//
//   lang: the page's language, 'en' or 'ms', for the badge file.
//   words: { appStore, playStore, playBadge }: appStore is the App Store badge's own words, its alt text
//   ("Download on the App Store", "Muat turun pada App Store"); playStore is the Google Play text link
//   ("Google Play" in both languages); playBadge the Google Play badge's alt text, once its file is placed.
//   Markup: ul.stores[role=list], App Store first. The App Store link holds Apple's badge, public/badges/
//   <lang>/app-store.svg, never altered (badges.md §2): an <img> 120 x 40, lazy, 40 px tall (footer.css).
//   Google Play: its badge once PLAY_BADGE is true, else a text link (badges.md §8: the official file waits on
//   the owner). Each link is rel="noopener noreferrer", in the same tab. The caller lays the list out through
//   className and keeps 10 px of clear space around a badge.
//
// SocialLinks: BYKI's accounts from site.social, each drawn as its network's glyph (SOCIAL_GLYPHS below). The row
// always shows; a glyph is a link once its account's url is set, and a plain picture with the network's name
// until then (no dead links, no placeholder words). While site.social is [] it renders nothing.
//
//   <SocialLinks label={f.follow} className="ftr__social" />     label: the row's name, "Follow BYKI"
//
//   Markup: nav[aria-label] (div[role=group] while no account has a url) > ul[role=list] > li > a.social__item
//   (aria-label: the network's name) or span.social__item[role=img], holding the glyph (aria-hidden).
//
// - Store and social hosts must be in externalHosts (the go-live lane adds them with the links); check_content
//   fails the build on a link that is not https or not on a listed host.
// - No click events in R1: analytics is off at launch.
import { site } from '../site.config.js';

/** Google Play's official badge: true once public/badges/{en,ms}/google-play.png is placed (badges.md §8). */
const PLAY_BADGE = false;

export function StoreLinks(props) {
  if (!site.appStore && !site.playStore) return props.children ?? null;
  const w = props.words || {};
  const lang = props.lang === 'ms' ? 'ms' : 'en';
  return (
    <ul className={['stores', props.className].filter(Boolean).join(' ')} role="list">
      {site.appStore ? (
        <li>
          <a className="stores__link" href={site.appStore} rel="noopener noreferrer">
            <img className="stores__badge" src={`/badges/${lang}/app-store.svg`} width="120" height="40" alt={w.appStore} loading="lazy" decoding="async" />
          </a>
        </li>
      ) : null}
      {site.playStore ? (
        <li>
          {PLAY_BADGE ? (
            <a className="stores__link" href={site.playStore} rel="noopener noreferrer">
              <img className="stores__badge stores__badge--play" src={`/badges/${lang}/google-play.png`} width="135" height="52" alt={w.playBadge || w.playStore} loading="lazy" decoding="async" />
            </a>
          ) : <a className="link link--standalone" href={site.playStore} rel="noopener noreferrer">{w.playStore}</a>}
        </li>
      ) : null}
    </ul>
  );
}

// The glyphs: one line style for all (24 px grid, a 1.75 stroke in the text colour, round ends), so the row reads
// as one set on light and dark footers and in forced colours. Drawn by hand as simple outlines of each network's
// mark; never recoloured into the networks' brand colours.
const SOCIAL_GLYPHS = {
  facebook: ['M7 10v4h3v7h4v-7h3l1-4h-4V8a1 1 0 0 1 1-1h3V3h-3a5 5 0 0 0-5 5v2H7z'],
  instagram: ['M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z', 'M9 12a3 3 0 1 0 6 0a3 3 0 0 0-6 0', 'M16.5 7.5v.01'],
  threads: ['M19 7.5c-1.333-3-3.667-4.5-7-4.5c-5 0-8 2.5-8 9s3.5 9 8 9s7-3 7-5s-1-5-7-5c-2.5 0-3 1.25-3 2.5c0 1.5 1 2.5 2.5 2.5c2.5 0 3.5-1.5 3.5-5s-2-4-3-4s-1.833.333-2.5 1'],
  tiktok: ['M21 7.917v4.034a9.948 9.948 0 0 1-5-1.951v4.5a6.5 6.5 0 1 1-8-6.326v4.326a2.5 2.5 0 1 0 4 2V3h4.083A6.005 6.005 0 0 0 21 7.917z'],
  youtube: ['M2 8a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z', 'M10 9l5 3-5 3z'],
};

function Glyph({ id }) {
  const paths = SOCIAL_GLYPHS[id];
  return paths ? (
    <svg className="social__glyph" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {paths.map((d) => <path key={d} d={d} />)}
    </svg>
  ) : null;
}

export function SocialLinks({ label, className }) {
  if (!site.social?.[0]) return null; // an empty list: the build folds this away
  const nets = site.social.filter((n) => SOCIAL_GLYPHS[n.id]);
  const linked = nets.some((n) => n.url);
  const items = (
    <ul className="social" role="list">
      {nets.map((n) => (
        <li key={n.id}>
          {n.url
            ? <a className="social__item" href={n.url} rel="noopener noreferrer" aria-label={n.name}><Glyph id={n.id} /></a>
            : <span className="social__item" role="img" aria-label={n.name}><Glyph id={n.id} /></span>}
        </li>
      ))}
    </ul>
  );
  if (!nets.length) return null;
  return linked
    ? <nav className={className} aria-label={label}>{items}</nav>
    : <div className={className} role="group" aria-label={label}>{items}</div>;
}
