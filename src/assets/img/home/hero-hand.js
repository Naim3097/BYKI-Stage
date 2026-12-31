// Written by tools/images.mjs from assets-src/home/hero-hand.png (kind device-scene; source generated).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 2940d539679ee06f
import avif480 from './hero-hand/480.avif';
import webp480 from './hero-hand/480.webp';
import avif768 from './hero-hand/768.avif';
import webp768 from './hero-hand/768.webp';
import avif1080 from './hero-hand/1080.avif';
import webp1080 from './hero-hand/1080.webp';

export default {
  width: 1080,
  height: 1350,
  avif: [[480, avif480], [768, avif768], [1080, avif1080]],
  webp: [[480, webp480], [768, webp768], [1080, webp1080]],
  fallback: webp1080,
};
