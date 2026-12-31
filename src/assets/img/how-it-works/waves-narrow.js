// Written by tools/images.mjs from assets-src/how-it-works/waves.jpg (kind atmosphere; source Brand Kit v2.0, p21 (also p23), row 8, designer file waves.jpg (docs/revamp/brand-kit/images/page-21-img1-2400x1350.jpg), copied unchanged).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: fc78fb85ed33f3ee
import avif600 from './waves-narrow/600.avif';
import webp600 from './waves-narrow/600.webp';
import avif768 from './waves-narrow/768.avif';
import webp768 from './waves-narrow/768.webp';

export default {
  width: 768,
  height: 576,
  avif: [[600, avif600], [768, avif768]],
  webp: [[600, webp600], [768, webp768]],
  fallback: webp768,
};
