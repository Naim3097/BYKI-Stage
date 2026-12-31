// Written by tools/images.mjs from assets-src/app/screen-results.webp (kind screen; source BYKI app design render (v3), 786 x 1704 WebP: src/assets/screens/results.webp at commit 772ca36, copied unchanged. BYKI's own app design (06 §2.2 [A])).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 85d774317fe44ea8
import avif600 from './screen-results/600.avif';
import webp600 from './screen-results/600.webp';
import avif786 from './screen-results/786.avif';
import webp786 from './screen-results/786.webp';

export default {
  width: 786,
  height: 1704,
  avif: [[600, avif600], [786, avif786]],
  webp: [[600, webp600], [786, webp786]],
  fallback: webp786,
};
