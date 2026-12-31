// Written by tools/images.mjs from assets-src/shared/sedan.jpg (kind scene; source Brand Kit v2.0, p3, row 3, designer file car.jpg (docs/revamp/brand-kit/images/page-03-img1-2400x1350.jpg), copied unchanged).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 500d14314767832e
import avif768 from './sedan/768.avif';
import webp768 from './sedan/768.webp';
import avif1080 from './sedan/1080.avif';
import webp1080 from './sedan/1080.webp';
import avif1440 from './sedan/1440.avif';
import webp1440 from './sedan/1440.webp';
import avif1920 from './sedan/1920.avif';
import webp1920 from './sedan/1920.webp';

export default {
  width: 1920,
  height: 1080,
  avif: [[768, avif768], [1080, avif1080], [1440, avif1440], [1920, avif1920]],
  webp: [[768, webp768], [1080, webp1080], [1440, webp1440], [1920, webp1920]],
  fallback: webp1080,
};
