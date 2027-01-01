// Written by tools/images.mjs from assets-src/app/screen-code.webp (kind screen; source BYKI app design render (v3), 786 x 1704 WebP: src/assets/screens/code.webp at commit 772ca36, copied unchanged. BYKI's own app design (06 §2.2 [A]). Fixed for the site on 1 January 2027 (the owner's item 7: show every app feature with its screen) by moving pixels of the same screen, no image generator and no new words: the row "Readings when it was set" (Freeze Frame, gate 8) is taken out and the rows below it move up 110 px; the buttons stay where they were.).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 9fde5fa35cec0fdd
import avif600 from './screen-code/600.avif';
import webp600 from './screen-code/600.webp';
import avif786 from './screen-code/786.avif';
import webp786 from './screen-code/786.webp';

export default {
  width: 786,
  height: 1704,
  avif: [[600, avif600], [786, avif786]],
  webp: [[600, webp600], [786, webp786]],
  fallback: webp786,
};
