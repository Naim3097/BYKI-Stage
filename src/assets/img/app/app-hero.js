// Written by tools/images.mjs from assets-src/app/app-hero.png (kind ui; source owner-supplied: 'Phone with engine tile removed.png', received 31 December 2026 about 23:50).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: a35fa8e46228ca7c
import avif480 from './app-hero/480.avif';
import webp480 from './app-hero/480.webp';
import avif768 from './app-hero/768.avif';
import webp768 from './app-hero/768.webp';
import avif1080 from './app-hero/1080.avif';
import webp1080 from './app-hero/1080.webp';

export default {
  width: 1080,
  height: 1041,
  avif: [[480, avif480], [768, avif768], [1080, avif1080]],
  webp: [[480, webp480], [768, webp768], [1080, webp1080]],
  fallback: webp1080,
};
