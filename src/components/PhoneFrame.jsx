// PhoneFrame: one neutral phone holding a design screen (plan 3.5 "App showcase", rulings C41, C53; R1+).
// Owner: SYS. Contract: docs/revamp/build/contracts.md §14.11.
//
//   import screen from '../assets/img/app/screen-results-open.js';   // screen-ms-results-open.js on /ms pages
//   <PhoneFrame screen={screen} alt={w.phoneAlt} tilt={-12} size="lg" eager />
//
// - screen: an image-pipeline module (src/assets/img/app/screen-<id>.js): only C23's checking, results,
//   results-open and service, with their ms- twins on Malay pages. Its width and height go on the <img>, so the
//   frame holds its size before the file arrives (CLS 0).
// - alt: from the page's words, with C23's prefix "Design image of the BYKI app: " / "Imej reka bentuk aplikasi
//   BYKI: " (development warns without it).
// - tilt: degrees about the vertical axis, -16 to 16, rounded to an even number: a static rotateY with
//   perspective, never a rotation in the screen plane, no motion. Negative turns the phone's left edge away.
// - size: 'lg' (200 px wide at 390, 260 px at 1440), 'md' (220 px, the default) or 'sm' (160 px). A page sets
//   --pf-w on the frame or any ancestor in its own CSS to override the width; then it passes sizes too.
// - eager: loading="eager" only (the Home hero). Never fetchpriority or a preload: the page's LCP stays K1.
// - sizes: the screen's rendered width for the browser's pick (default per size).
// - It renders no note: the caller shows app.screens once per composition (Hero note or a figure caption).
// - Look (showcase.css): a thin uniform dark bezel with a satin edge, rounded corners, flat glass, a glare at
//   38.66 degrees over the screen; no logo, notch, island or buttons. On stage, graphite and forest it stands
//   on the green light pool; on paper and mist on a soft neutral shadow.
import '../styles/showcase.css';

const SIZES = { lg: '(min-width: 48rem) 248px, 190px', md: '210px', sm: '152px' };
const srcset = (list) => list.map(([w, url]) => `${url} ${w}w`).join(', ');

export function PhoneFrame({ screen, alt, tilt = 0, size = 'md', eager = false, sizes, className }) {
  if (import.meta.env?.DEV && !/^(Design image of the BYKI app|Imej reka bentuk aplikasi BYKI): /.test(alt ?? '')) {
    console.error('<PhoneFrame> alt needs C23\'s prefix "Design image of the BYKI app: " or "Imej reka bentuk aplikasi BYKI: "');
  }
  if (!screen) return null;
  const t = Math.max(-16, Math.min(16, Math.round(tilt / 2) * 2));
  const z = sizes || SIZES[size];
  return (
    <div className={['pf', `pf--${size}`, className].filter(Boolean).join(' ')} data-tilt={t || undefined}>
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
