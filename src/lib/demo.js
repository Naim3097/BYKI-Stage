// The owner's Demo switch, read in one place (the owner, 1 January 2027: "Completely hide the Demo page from
// public-facing website navigation and access for now, until I explicitly instruct you to make it available").
// src/site.config.js `demo`: false hides the Demo page, true brings everything back. While it is off:
// - /demo and /ms/demo are not routes (src/routes.js), so nothing prerenders them, the sitemap and the 404 page's
//   list of known pages leave them out, and the client router shows the not-found page there;
// - the header, the phone menu and the footer list only routes that exist, so they drop it;
// - every page leaves out its links and buttons to the demo through demoOn() or showLink(), with no empty action
//   row left behind.
// The page, its words, styles, data and tests stay in place (src/pages/Demo.jsx, src/demo/**).
import { site } from '../site.config.js';

/** True when the owner has switched the Demo page on (src/site.config.js `demo: true`). */
export const demoOn = () => site.demo === true;

const DEMO_PATH = /^(?:\/ms)?\/demo(?:[/?#]|$)/;

/** True for a link to the demo: '/demo', '/ms/demo', with or without a query or fragment. */
export const isDemoLink = (to) => typeof to === 'string' && DEMO_PATH.test(to);

/** True when a link may be shown: any link but the demo's, and the demo's only while the switch is on. */
export const showLink = (to) => demoOn() || !isDemoLink(to);
