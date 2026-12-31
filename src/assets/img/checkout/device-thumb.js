// Written by tools/images.mjs from assets-src/checkout/device-thumb.jpg (kind device; source Brand Kit v2.0, p40, row 37, designer file device.jpg (docs/revamp/brand-kit/images/page-40-img1-2000x1126.jpg), copied unchanged; the same master as K1).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 2d0cf47432c84bad
import avif160 from './device-thumb/160.avif';
import webp160 from './device-thumb/160.webp';
import avif240 from './device-thumb/240.avif';
import webp240 from './device-thumb/240.webp';
import avif360 from './device-thumb/360.avif';
import webp360 from './device-thumb/360.webp';

export default {
  width: 360,
  height: 360,
  avif: [[160, avif160], [240, avif240], [360, avif360]],
  webp: [[160, webp160], [240, webp240], [360, webp360]],
  fallback: webp360,
};
