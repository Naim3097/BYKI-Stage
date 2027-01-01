// Written by tools/images.mjs from assets-src/app/screen-ms-code.webp (kind screen; source BYKI app design render (v3), 786 x 1704 WebP: src/assets/screens/ms-code.webp at commit 772ca36 (retired in 06 §2.2, back for the owner's item 7). BYKI's own app design (06 §2.2 [A]). Fixed for the site on 1 January 2027 (the owner's item 7: show every app feature with its screen) by moving pixels of the same screen, no image generator and no new words: the row "Bacaan ketika ia disimpan" (Freeze Frame, gate 8) is taken out and the rows below it move up 110 px; the buttons stay where they were. Its P0171 name, "Sistem terlalu kurus (lean) Bank 1", is the one the site's Malay uses (ms/app.js head.alt, ms/demo.js).).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 70e709395ac32a11
import avif600 from './screen-ms-code/600.avif';
import webp600 from './screen-ms-code/600.webp';
import avif786 from './screen-ms-code/786.avif';
import webp786 from './screen-ms-code/786.webp';

export default {
  width: 786,
  height: 1704,
  avif: [[600, avif600], [786, avif786]],
  webp: [[600, webp600], [786, webp786]],
  fallback: webp786,
};
