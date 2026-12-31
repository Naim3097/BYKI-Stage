// Written by tools/images.mjs from assets-src/shared/device-render.jpg (kind device; source Brand Kit v2.0, p40, row 37, designer file device.jpg (docs/revamp/brand-kit/images/page-40-img1-2000x1126.jpg), copied unchanged).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 48f1d79164e863b1
import avif480 from './device-render/480.avif';
import webp480 from './device-render/480.webp';
import avif768 from './device-render/768.avif';
import webp768 from './device-render/768.webp';
import avif1080 from './device-render/1080.avif';
import webp1080 from './device-render/1080.webp';
import avif1440 from './device-render/1440.avif';
import webp1440 from './device-render/1440.webp';
import avif1920 from './device-render/1920.avif';
import webp1920 from './device-render/1920.webp';

export default {
  width: 1920,
  height: 1081,
  avif: [[480, avif480], [768, avif768], [1080, avif1080], [1440, avif1440], [1920, avif1920]],
  webp: [[480, webp480], [768, webp768], [1080, webp1080], [1440, webp1440], [1920, webp1920]],
  fallback: webp1080,
};
