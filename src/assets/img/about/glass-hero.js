// Written by tools/images.mjs from assets-src/about/glass-hero.jpg (kind atmosphere; source Brand Kit v2.0, p1 (also p23, p40), row 1, designer file glass-hero.jpg (docs/revamp/brand-kit/images/page-01-img1-2400x1350.jpg), copied unchanged).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 094771b3b64ca60a
import avif480 from './glass-hero/480.avif';
import webp480 from './glass-hero/480.webp';
import avif768 from './glass-hero/768.avif';
import webp768 from './glass-hero/768.webp';
import avif1080 from './glass-hero/1080.avif';
import webp1080 from './glass-hero/1080.webp';
import avif1440 from './glass-hero/1440.avif';
import webp1440 from './glass-hero/1440.webp';
import avif1920 from './glass-hero/1920.avif';
import webp1920 from './glass-hero/1920.webp';

export default {
  width: 1920,
  height: 1080,
  avif: [[480, avif480], [768, avif768], [1080, avif1080], [1440, avif1440], [1920, avif1920]],
  webp: [[480, webp480], [768, webp768], [1080, webp1080], [1440, webp1440], [1920, webp1920]],
  fallback: webp1080,
};
