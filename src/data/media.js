// The one swap point for device pictures (06 A7, §9.4; rulings 18 and C15). Owner: the assets builder
// (contracts.md §9); the foundation wrote the first stub.
//
// Every device slot imports `device` from here and nowhere else: the Home hero, the /adapter hero,
// /demo step 1 and the checkout thumbnail. Never share cards, JSON-LD or emails (06 A6, A11).
//   image        K1, the Brand Kit render (kit p40, row 37) at 480 to 1920 px: assets-src/shared/device-render
//   thumb        K2, its 1:1 crop at 160, 240 and 360 px, for /checkout: assets-src/checkout/device-thumb
//   provisional  false. The owner confirmed on 29 December 2026 that the render shows the BYKI OBD adapter
//                buyers receive (ruling 18), so no render note is shown. While it is true, <Picture> shows
//                site words media.deviceCaption beside the picture, and a production build with the commerce
//                hint open fails (ruling C15, tools/prerender.mjs).
//   alt          ruling 18's alt text for `image`, by language: <Picture image={device.image} alt={device.alt[lang]}>.
//                The demo's sample data drops its own alt and caption for this (ruling C4). The checkout
//                thumbnail uses alt="" because the product name sits beside it (06 §3.14).
//
// To swap in photos of the retail unit later: run them through tools/images.mjs (kind photo, source
// shoot-<date>), point image and thumb at the new modules, and keep provisional false.
//
// buyStudio: the owner's purchase picture (31 December 2026; DIRECTION I1): the adapter floating between two hands
// on a warm studio backdrop, 1080 x 1448 (about 3:4) at 480, 768 and 1080 px (assets-src/shared/buy-studio). Only
// the purchase section shows it (src/commerce/BuyModule.jsx), at its own ratio, on the studio surface. Never K1 there.
import deviceRender from '../assets/img/shared/device-render.js';
import deviceThumb from '../assets/img/checkout/device-thumb.js';
import buyStudioImage from '../assets/img/shared/buy-studio.js';

export const buyStudio = buyStudioImage;

export const device = {
  image: deviceRender,
  thumb: deviceThumb,
  provisional: false,
  alt: {
    en: 'The BYKI OBD adapter',
    ms: 'Penyesuai BYKI OBD', // [NR] a native Malay speaker reviews it (03b §8)
  },
};
