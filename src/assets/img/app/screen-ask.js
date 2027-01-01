// Written by tools/images.mjs from assets-src/app/screen-ask.webp (kind screen; source BYKI app design image in the v3 renders' style, 786 x 1704 WebP, made for the site on 31 December 2026 (visual pass, VIS:HOME2): an HTML page drawn with the tokens the demo phone takes from the v3 renders (src/demo/demo.css: the pale blue field, Inter from tools/demo/fonts, the 44 px round back button, caps labels, hairline rows, the glass card, the green primary button), rendered at 393 x 852 CSS px and 2x with headless Chrome. Not made with an image generator. Words only: no WhatsApp logo or other trademark artwork. The words are the site's own: src/content/en/home.js ask, src/content/en/demo.js screens.ask, the results screens' values (Engine no fault codes, Cooling 98 °C, Battery 14.0 V) and the fact ask.send.).
// Do not edit: change the master or its sidecar, then run npm run images.
// hash: 163983020facbb26
import avif600 from './screen-ask/600.avif';
import webp600 from './screen-ask/600.webp';
import avif786 from './screen-ask/786.avif';
import webp786 from './screen-ask/786.webp';

export default {
  width: 786,
  height: 1704,
  avif: [[600, avif600], [786, avif786]],
  webp: [[600, webp600], [786, webp786]],
  fallback: webp786,
};
