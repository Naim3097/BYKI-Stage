// The hero stage (02 §9.4; final direction home.html and product.html). Owner: the design-system builder.
// Home, /adapter and About.
//
//   <Hero image={device.image} alt={w.hero.alt} labelledBy="hero-h">
//     <h1 className="hero__title" id="hero-h" lang="ms">Kereta anda <span className="lit">ada suara.</span></h1>
//     <Text as="p" className="hero__lead t-lead" text={w.hero.lead} />
//     <Text as="p" className="hero__req" text={w.hero.req} />
//     <Limit className="hero__limit">{w.hero.limit}</Limit>
//     <Actions stack className="hero__actions">...</Actions>
//   </Hero>
//
// Anatomy and order: the picture, then claim, conditions, action, the same in the DOM and on screen.
// - Phones: the picture sits in a band clamp(260px, 75vw, 440px) tall, device at the right, fading to black
//   over its lower third so the H1 rises 52 px into it. 1024 px and up: the picture fills the stage behind
//   the copy under --hero-shade; the copy column is at most 42.5rem or 52vw.
// - The picture is the page's LCP: Picture priority (fetchpriority high, preloaded), width and height set.
//   No sweep by default (DIRECTION I3, 31 December: no light sweeps over the pictures); a page may still pass
//   `sweep` for M1 (one band of light, 1,100 ms, after decode). Reduced motion and no script: the still.
// - Props: image (an images.mjs module, device pictures only through src/data/media.js), narrow (optional
//   art-directed phone crop), alt (ruling 18: "The BYKI OBD adapter" / "Penyesuai BYKI OBD"), sizes,
//   note (a picture note; ruling 18 removed the render note, so normally none; the R1+ Home hero's is
//   app.screens), aside (R1+, contracts.md §14.11: a node rendered inside the picture box after the picture and
//   before the note, such as HOME's PhoneFrame and FloatChip; a PhoneFrame or FloatChip passed directly sits
//   above the shade, placed by the page's CSS, and inside the hero; absent, nothing changes), sweep (true: M1;
//   false by default), id, labelledBy, className, and any data-* attribute. A page title (/adapter, About) is an
//   H1 with hero__title hero__title--page (the t-display role); hero__title alone is the t-hero role.
// - Only one lit phrase per view: the H1's .lit; the primary is the one green fill, so the header action
//   stays an outline (M5).
import { useRef } from 'react';
import { Picture } from './Picture.jsx';
import { useSweep } from '../lib/useMotion.js';

export function Hero({
  image, narrow, alt, sizes = '100vw', note, aside, sweep = false, labelledBy, className, children, ...rest
}) {
  const media = useRef(null);
  useSweep(sweep ? media : NO_REF);
  return (
    <section {...rest} className={['hero', 'stage', className].filter(Boolean).join(' ')} aria-labelledby={labelledBy}>
      <div className={sweep ? 'hero__media u-sweep' : 'hero__media'} ref={media}>
        <Picture image={image} narrow={narrow} alt={alt ?? ''} sizes={sizes} priority imgClassName="hero__img" />
        {aside}
        {note ? <p className="hero__note">{note}</p> : null}
      </div>
      <div className="hero__copy wrap">
        <div className="hero__text">{children}</div>
      </div>
    </section>
  );
}
const NO_REF = { current: null };
