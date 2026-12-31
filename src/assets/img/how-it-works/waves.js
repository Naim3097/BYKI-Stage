// Written by tools/images.mjs from assets-src/how-it-works/waves.jpg (kind atmosphere; source Brand Kit v2.0, p21 (also p23), row 8, designer file waves.jpg (docs/revamp/brand-kit/images/page-21-img1-2400x1350.jpg), copied unchanged).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: fc78fb85ed33f3ee
import avif1080 from './waves/1080.avif';
import webp1080 from './waves/1080.webp';
import avif1440 from './waves/1440.avif';
import webp1440 from './waves/1440.webp';

export default {
  width: 1440,
  height: 810,
  avif: [[1080, avif1080], [1440, avif1440]],
  webp: [[1080, webp1080], [1440, webp1440]],
  fallback: webp1080,
};
