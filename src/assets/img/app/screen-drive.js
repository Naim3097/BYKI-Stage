// Written by tools/images.mjs from assets-src/app/screen-drive.webp (kind screen; source BYKI app design render (v3), 786 x 1704 WebP: src/assets/screens/drive.webp at commit 772ca36 (retired in 06 §2.2 for its "Live" pill and 3.4 km in 1 min; back for the owner's item 7). BYKI's own app design (06 §2.2 [A]). Fixed for the site on 1 January 2027 (the owner's item 7: show every app feature with its screen) by moving pixels of the same screen, no image generator and no new words: the app's "● Live" status pill beside the title is covered by the header's own background (03b §2.5: example readings are never labelled live); the drive's time reads "2 min" (3.4 km at 103 km/h), the "2" taken from "2,300 rpm" on the same screen and set on the row's baseline, 9 px before "min" as every value sits before its unit.).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: f52aba256a044f84
import avif600 from './screen-drive/600.avif';
import webp600 from './screen-drive/600.webp';
import avif786 from './screen-drive/786.avif';
import webp786 from './screen-drive/786.webp';

export default {
  width: 786,
  height: 1704,
  avif: [[600, avif600], [786, avif786]],
  webp: [[600, webp600], [786, webp786]],
  fallback: webp786,
};
