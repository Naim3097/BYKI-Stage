// Written by tools/images.mjs from assets-src/demo/light-arrow.jpg (kind atmosphere; source Brand Kit v2.0, p23 (also p34, p42), row 9, designer file blur.jpg (docs/revamp/brand-kit/images/page-23-img1-2400x1350.jpg), copied unchanged).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: b78e0e5f59bbf2c9
import avif768 from './light-arrow/768.avif';
import webp768 from './light-arrow/768.webp';
import avif1080 from './light-arrow/1080.avif';
import webp1080 from './light-arrow/1080.webp';
import avif1440 from './light-arrow/1440.avif';
import webp1440 from './light-arrow/1440.webp';
import avif1920 from './light-arrow/1920.avif';
import webp1920 from './light-arrow/1920.webp';

export default {
  width: 1920,
  height: 1080,
  avif: [[768, avif768], [1080, avif1080], [1440, avif1440], [1920, avif1920]],
  webp: [[768, webp768], [1080, webp1080], [1440, webp1440], [1920, webp1920]],
  fallback: webp1080,
};
