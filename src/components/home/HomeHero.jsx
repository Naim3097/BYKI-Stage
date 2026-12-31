// The Home hero (visual pass, 31 December 2026; DIRECTION section 2). Owner: HOME.
//
// The owner's photo of a hand holding BYKI OBD (src/assets/img/home/hero-hand.js), recreated as a full-bleed
// composition: the CSS field (home.css, --hf-*) continues the photo's own backdrop across the whole width, the
// photo stands on the right with its left, top and right edges feathered into that field, and its lowest part
// dissolves into the field, which evens out to one colour on the hero's last row (no edge of the photo shows
// anywhere). The words sit on the left in ink.
// - Phones (under 768 px): the words first, then the narrow crop (hero-hand-narrow.js) full width, its top and
//   bottom feathered into the field. Tablets (768 to 1023 px): the same order
//   with the whole photo. From 1024 px: the photo behind the words' column, on the right.
// - The field is three masked layers over the hero's own background (one per key row of the photo, home.css), so
//   it needs no image of its own. The section under the hero starts its ramp from the hero's even last row.
// - The photo is the page's LCP: Picture priority (one preload per source set), width and height from the module.
// - data-hero: view.js finds the hero by it (heroGone), and the header draws its over-the-hero look while it shows.
import { Picture } from '../Picture.jsx';

/** The photo's rendered width: the narrow crop full width on phones, the whole photo full width on tablets, and
    from 1024 px 1.04 times the hero's height (home.css: --pw), the hero filling the first screen (40rem to 90rem,
    at most 75% of the width) and the photo keeping its 1080 px scale above that (666 to 1123 px wide). */
const SIZES = '(max-width: 1023px) 100vw, min(1123px, max(666px, min(104vh, 78vw)))';

export function HomeHero({ image, narrow, alt, labelledBy, children }) {
  return (
    <section className="mhero" data-hero="" aria-labelledby={labelledBy}>
      <div className="mhero__field" aria-hidden="true"><i /><i /><i /></div>
      <div className="mhero__copy wrap">
        <div className="mhero__text">{children}</div>
      </div>
      <div className="mhero__media">
        <Picture image={image} narrow={narrow} alt={alt} sizes={SIZES} priority imgClassName="mhero__img" />
      </div>
    </section>
  );
}
