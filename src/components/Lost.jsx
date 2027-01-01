// The 404 (03b §6.12; 07 §4.6; 02 §12; final direction 404.html): "The pause", on paper, with Bykie
// "Thinking" (06 A8, K10). Owner: the design-system builder (from Phase 4).
//   <Lost />                     unknown client paths, in the current language, inside the normal Layout
//   <LostBilingual words />      both languages in one page, for 404.html (a static file cannot know the
//                                visitor's language; public/recover.js puts Malay first on /ms paths)
//   <LostDocument words site />  404.html's whole frame: skip links, the logo-only header, LostBilingual and
//                                the footer's company line (request design-system-000 asks render404 to use it)
// No eyebrow label and no promise line. Bykie is decorative (alt="", 06 A13) and comes from the static files
// the assets step writes with tools/images.mjs (assets-src/404/bykie-thinking.json, output public/img/404/),
// because 404.html loads no app script and no hashed asset module.
// The suggestions leave out the Demo page while the owner's Demo switch is off (src/lib/demo.js).
import logo from '../assets/brand/byki-logo-reversed.svg';
import { Link } from '../router/index.jsx';
import { pathIn } from '../i18n/index.js';
import { useWords } from '../content/index.js';
import { CompanyLine } from './Footer.jsx';
import { showLink } from '../lib/demo.js';

const BYKIE = '/img/404/bykie-thinking';
// Rendered width: its height is clamp(11rem, 44vw, 22rem) and the figure is 0.5375 as wide as tall.
const BYKIE_SIZES = '(min-width: 50rem) 190px, (min-width: 25rem) 24vw, 95px';

/** Bykie "Thinking": 258 x 480 and 344 x 640, AVIF then WebP. Eager: it is in the first view. */
export function Bykie() {
  return (
    <picture className="lost__pic">
      <source type="image/avif" srcSet={`${BYKIE}-480.avif 258w, ${BYKIE}-640.avif 344w`} sizes={BYKIE_SIZES} />
      <source type="image/webp" srcSet={`${BYKIE}-480.webp 258w, ${BYKIE}-640.webp 344w`} sizes={BYKIE_SIZES} />
      <img className="lost__bykie" src={`${BYKIE}-480.webp`} alt="" width="258" height="480" decoding="async" />
    </picture>
  );
}

export function Lost() {
  const w = useWords('lost');
  return (
    <div className="lost">
      <div className="wrap">
        <div className="lost__in">
          <Bykie />
          <div className="lost__text">
            <h1 className="lost__h">{w.heading}</h1>
            <div className="lost__blocks">
              <div className="lost__block">
                <p className="lost__p">{w.text}</p>
                <ul className="lost__links" role="list">
                  {w.links.filter((l) => showLink(l.to)).map((l) => (
                    <li key={l.to}><Link className="link link--standalone" to={l.to}>{l.label}</Link></li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Both languages in one page, for 404.html. `words` is { en, ms } (the lost words of each language).
 * Plain links: 404.html loads no app script, only /recover.js, which puts the Malay heading line and block
 * first on /ms paths (it moves the elements marked data-lang) and sets the title from data-title. The
 * second heading line is styled by position (.lost__line + .lost__line), so it stays the quieter one.
 */
export function LostBilingual({ words }) {
  return (
    <div className="lost">
      <div className="wrap">
        <div className="lost__in">
          <Bykie />
          <div className="lost__text">
            <h1 className="lost__h">
              <span className="lost__line" lang="en" data-lang="en">{words.en.heading}</span>
              <span className="lost__line" lang="ms" data-lang="ms">{words.ms.heading}</span>
            </h1>
            <div className="lost__blocks lost__blocks--two">
              {['en', 'ms'].map((lang) => (
                <div className="lost__block" lang={lang} data-lang={lang} data-title={words[lang].meta?.title} key={lang}>
                  <p className="lost__p">{words[lang].text}</p>
                  <ul className="lost__links" role="list">
                    {words[lang].links.filter((l) => showLink(l.to)).map((l) => (
                      <li key={l.to}><a className="link link--standalone" href={pathIn(lang, l.to)}>{l.label}</a></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 404.html's frame (final direction 404.html): a skip link per language (recover.js puts the Malay one first
 * on /ms paths), the header with the logo alone, the content, and a bare footer with the company line, in the
 * light tone the footer takes under a page that ends on paper (visual pass, footer.css).
 * `words` is { en, ms } lost words; `site` is { en, ms } site words. No React runs on this page.
 */
export function LostDocument({ words, site }) {
  return (
    <div className="site p-lost paper">
      <a className="skip" href="#main" lang="en" data-lang="en">{site.en.chrome.skip}</a>
      <a className="skip" href="#main" lang="ms" data-lang="ms">{site.ms.chrome.skip}</a>
      <header className="hdr stage">
        <div className="hdr__in">
          <a className="hdr__logo" href="/"><img src={logo} alt="BYKI" width="584" height="148" /></a>
        </div>
      </header>
      <main id="main">
        <LostBilingual words={words} />
      </main>
      <footer className="ftr ftr--bare mist">
        <div className="wrap">
          <div className="ftr__base">
            <CompanyLine words={site.en.footer} />
          </div>
        </div>
      </footer>
    </div>
  );
}
