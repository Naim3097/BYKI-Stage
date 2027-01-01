// Written by tools/images.mjs from assets-src/app/screen-ms-live.webp (kind screen; source BYKI app design render (v3), 786 x 1704 WebP: src/assets/screens/ms-live.webp at commit 772ca36, copied unchanged. BYKI's own app design (06 §2.2 [A]). Fixed for the site on 1 January 2027 (the owner's item 7: show every app feature with its screen) by moving pixels of the same screen, no image generator and no new words: the app's "● Langsung" status pill beside the title is covered by the header's own background (03b §2.5: example readings are never labelled live); "Semua 23 bacaan" reads "Semua bacaan", the word moved left over the number.).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 918179c401d59eb4
import avif600 from './screen-ms-live/600.avif';
import webp600 from './screen-ms-live/600.webp';
import avif786 from './screen-ms-live/786.avif';
import webp786 from './screen-ms-live/786.webp';

export default {
  width: 786,
  height: 1704,
  avif: [[600, avif600], [786, avif786]],
  webp: [[600, webp600], [786, webp786]],
  fallback: webp786,
};
