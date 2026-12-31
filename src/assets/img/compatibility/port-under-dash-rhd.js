// Written by tools/images.mjs from assets-src/compatibility/port-under-dash-rhd.jpg (kind scene; source generated).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 1e4b602e4392d96a
import avif480 from './port-under-dash-rhd/480.avif';
import webp480 from './port-under-dash-rhd/480.webp';
import avif768 from './port-under-dash-rhd/768.avif';
import webp768 from './port-under-dash-rhd/768.webp';
import avif1080 from './port-under-dash-rhd/1080.avif';
import webp1080 from './port-under-dash-rhd/1080.webp';
import avif1440 from './port-under-dash-rhd/1440.avif';
import webp1440 from './port-under-dash-rhd/1440.webp';
import avif1920 from './port-under-dash-rhd/1920.avif';
import webp1920 from './port-under-dash-rhd/1920.webp';

export default {
  width: 1920,
  height: 1280,
  avif: [[480, avif480], [768, avif768], [1080, avif1080], [1440, avif1440], [1920, avif1920]],
  webp: [[480, webp480], [768, webp768], [1080, webp1080], [1440, webp1440], [1920, webp1920]],
  fallback: webp1080,
};
