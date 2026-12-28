import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import logo from '../assets/brand/logo.webp';
import { Go, LocaleProvider, languages, pathIn, plainPath, useLocale } from '../i18n.jsx';
import { nav, site } from '../site.config.js';
import { Button, ChevRight, GlyphClose, GlyphMenu, Label } from './kit.jsx';

/** The language switch: plain words. The same page opens in the other language. */
function Languages({ full, className = '', tabIndex }) {
  const { lang, c } = useLocale();
  const { pathname, hash } = useLocation();
  const plain = plainPath(pathname);
  return (
    <nav className={`lang ${className}`} aria-label={c.site.language}>
      {languages.map((l, i) => (
        <Fragment key={l.id}>
          {i > 0 && <span className="lang__dot" aria-hidden="true">·</span>}
          {l.id === lang ? (
            <span className="is-here" aria-current="true" lang={l.tag}>{full ? l.name : l.short}</span>
          ) : (
            <Link to={`${pathIn(l.id, plain)}${hash}`} lang={l.tag} hrefLang={l.tag} tabIndex={tabIndex}
              aria-label={full ? undefined : l.name} title={full ? undefined : l.name}>
              {full ? l.name : l.short}
            </Link>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

function Header() {
  const { c, path } = useLocale();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    if (!open) return undefined;
    const key = (e) => e.key === 'Escape' && setOpen(false);
    const wide = window.matchMedia('(min-width: 941px)');
    const close = () => wide.matches && setOpen(false);
    window.addEventListener('keydown', key);
    wide.addEventListener('change', close);
    return () => {
      window.removeEventListener('keydown', key);
      wide.removeEventListener('change', close);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <header className={`head${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
        <div className="wrap head__in">
          <Go to="/" className="head__logo" aria-label={c.site.home}>
            <img src={logo} alt="BYKI" width="720" height="186" />
          </Go>
          <nav className="head__nav" aria-label={c.site.mainNav}>
            {nav.map((key) => (
              <NavLink key={key} to={path(`/${key}`)} className={({ isActive }) => (isActive ? 'is-here' : undefined)}>
                {c.site.nav[key]}
              </NavLink>
            ))}
          </nav>
          <Languages className="head__lang" />
          <Button to="/adapter#order" small className="head__cta">{c.site.order}</Button>
          <button type="button" className="head__menu" aria-expanded={open} aria-controls="menu"
            aria-label={open ? c.site.menuClose : c.site.menuOpen} onClick={() => setOpen(!open)}>
            {open ? <GlyphClose /> : <GlyphMenu />}
          </button>
        </div>
      </header>
      <div id="menu" className={`menu${open ? ' is-open' : ''}`} aria-hidden={!open}>
        <nav aria-label={c.site.mainNav}>
          <ul className="rows">
            {[...nav, 'about'].map((key) => (
              <li key={key}>
                <Go className="row" to={`/${key}`} tabIndex={open ? 0 : -1}>
                  <span className="row__name">{c.site.nav[key]}</span>
                  <ChevRight className="row__chev" />
                </Go>
              </li>
            ))}
          </ul>
        </nav>
        <div className="menu__foot">
          <Languages full className="menu__lang" tabIndex={open ? 0 : -1} />
          <Button to="/adapter#order" tabIndex={open ? 0 : -1}>{c.site.order}</Button>
        </div>
      </div>
    </>
  );
}

function Footer() {
  const { c } = useLocale();
  const f = c.site.foot;
  const cols = [
    [f.product, [['/app', f.app], ['/adapter', f.adapter], ['/compatibility', f.compatibility]]],
    [f.help, [['/guide', f.guide], ['/obd2', f.obd2], ['/support', f.support]]],
    [f.company, [['/about', f.about], ['/privacy', f.privacy]]],
  ];
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot__top">
          <div className="foot__brand">
            <Go to="/" aria-label={c.site.home}><img src={logo} alt="BYKI" width="720" height="186" loading="lazy" /></Go>
            <p>{c.site.brandLine}</p>
          </div>
          {cols.map(([name, links]) => (
            <nav className="foot__col" key={name} aria-label={name}>
              <Label>{name}</Label>
              {links.map(([to, text]) => <Go key={to} to={to}>{text}</Go>)}
            </nav>
          ))}
        </div>
        <div className="foot__base">
          <p>© {new Date().getFullYear()} {site.company}{site.registration && ` (${site.registration})`} · {f.origin}</p>
          <Languages full />
        </div>
      </div>
    </footer>
  );
}

function Frame() {
  const { c } = useLocale();
  const { pathname, hash } = useLocation();

  // A new page opens at its top; a link to a part of a page goes to that part,
  // gliding when the part is on the page already open.
  const last = useRef(null);
  useEffect(() => {
    const same = last.current === pathname;
    last.current = pathname;
    if (hash) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const go = () => document.getElementById(hash.slice(1))
        ?.scrollIntoView({ block: 'start', behavior: same && !calm ? 'smooth' : 'auto' });
      const t = setTimeout(go, same ? 0 : 80);
      return () => clearTimeout(t);
    }
    if (!same) window.scrollTo(0, 0);
    return undefined;
  }, [pathname, hash]);

  // Each part of a page comes in once, as it is reached.
  useEffect(() => {
    const parts = document.querySelectorAll('[data-reveal]:not(.is-in)');
    if (!('IntersectionObserver' in window)) {
      parts.forEach((p) => p.classList.add('is-in'));
      return undefined;
    }
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          seen.unobserve(e.target);
        }
      }),
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    parts.forEach((p) => seen.observe(p));
    return () => seen.disconnect();
  }, [pathname]);

  return (
    <div className="page">
      <a className="skip" href="#main">{c.site.skip}</a>
      <Header />
      <main id="main"><Outlet /></main>
      <Footer />
    </div>
  );
}

/** The frame every page sits in, in one language. */
export default function Layout({ lang }) {
  return (
    <LocaleProvider lang={lang}>
      <Frame />
    </LocaleProvider>
  );
}
