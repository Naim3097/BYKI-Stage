// PhoneFrame: one neutral phone holding a design screen, and PhoneRow, a group of them (plan 3.5 "App showcase",
// rulings C41, C53; the visual pass of 31 December, DIRECTION 1.4: one family). Owner: SYS. Contract:
// docs/revamp/build/contracts.md §14.11.
//
//   import screen from '../assets/img/app/screen-results-open.js';   // screen-ms-results-open.js on /ms pages
//   <PhoneFrame screen={screen} alt={w.phoneAlt} size="lg" eager />
//   <PhoneRow label={w.phonesLabel}>
//     <PhoneFrame screen={a} alt={altA} size="sm" />
//     <PhoneFrame screen={b} alt={altB} size="sm" />
//     <PhoneFrame screen={c} alt={altC} size="sm" />
//   </PhoneRow>
//
// - screen: an image-pipeline module (src/assets/img/app/screen-<id>.js), with its ms- twin on Malay pages. Its
//   width and height go on the <img>, so the frame holds its size before the file arrives (CLS 0).
// - alt: from the page's words, with C23's prefix "Design image of the BYKI app: " / "Imej reka bentuk aplikasi
//   BYKI: " (development warns without it).
// - size: 'sm' in a row of three, 'md' (the default) for a single phone or a pair beside words, 'lg' for the one
//   showcase of a page. Widths in showcase.css; there is no other size.
// - tilt: still accepted so old calls keep working, but every phone is front-on (rule P1): it does nothing.
// - eager: loading="eager" only. Never fetchpriority or a preload.
// - sizes: the screen's rendered width for the browser's pick (default per size).
// - It renders no note: the caller shows app.screens once per composition (a figure caption or a note).
// - Look (showcase.css): a thin dark bezel, rounded corners, the screen; front-on, no glare. On paper, mist,
//   studio and the band one soft shadow; on stage, graphite and forest a faint light rim instead.
//
// PhoneRow (rule P3, P4): equal phones on one baseline, evenly spaced, from 768 px; below 768 px a horizontal
// scroll-snap row, one phone per view (about 62vw) with the next one peeking, bleeding to the screen's edges and
// never widening the page. The row takes keyboard focus (tab, then the arrow keys scroll it), so it needs a label
// (label: the group's name, from the page's words). Children: PhoneFrames, or figures that each hold one.
import '../styles/showcase.css';

const SIZES = { lg: '(min-width: 48rem) 308px, 62vw', md: '(min-width: 48rem) 260px, 62vw', sm: '(min-width: 48rem) 214px, 62vw' };
const srcset = (list) => list.map(([w, url]) => `${url} ${w}w`).join(', ');

export function PhoneFrame({ screen, alt, size = 'md', eager = false, sizes, className }) {
  if (import.meta.env?.DEV && !/^(Design image of the BYKI app|Imej reka bentuk aplikasi BYKI): /.test(alt ?? '')) {
    console.error('<PhoneFrame> alt needs C23\'s prefix "Design image of the BYKI app: " or "Imej reka bentuk aplikasi BYKI: "');
  }
  if (!screen) return null;
  const s = SIZES[size] ? size : 'md';
  const z = sizes || SIZES[s];
  return (
    <div className={['pf', `pf--${s}`, className].filter(Boolean).join(' ')}>
      <div className="pf__body">
        <picture className="pf__screen">
          <source type="image/avif" srcSet={srcset(screen.avif)} sizes={z} />
          <source type="image/webp" srcSet={srcset(screen.webp)} sizes={z} />
          <img src={screen.fallback} width={screen.width} height={screen.height} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
        </picture>
      </div>
    </div>
  );
}

export function PhoneRow({ label, className, children }) {
  return (
    <div className={['pf-row', className].filter(Boolean).join(' ')} role="group" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}
