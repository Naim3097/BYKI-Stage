// Analytics (07 §12). At launch the mode is 'off' (src/site.config.js, analytics.mode): track() returns
// at once, nothing is sent, no cookie is set and no provider code is bundled. Adapters for the later
// tiers ('cookieless', 'ga4') are added as dynamic imports when the owner turns a tier on, together with
// the privacy page update and, for 'ga4', the consent banner (src/components/Consent.jsx).
//
// The allow-list (./track-events.js) loads only when an event is actually tracked, or in development: with the
// mode 'off' no page carries it in its first load (07 §14; integration, 30 December 2026: about 1 KB gzip on
// every page, which the JS budget needs with the commerce hint open).
import { site } from '../site.config.js';

let consent = 'unset'; // 'granted' | 'denied'; never stored before the banner exists

const dev = () => Boolean(import.meta.env?.DEV);
const mode = () => site.analytics?.mode ?? 'off';

/** Sends one event if the mode and consent allow; drops unknown events and parameters. */
export function track(event, params = {}) {
  if (mode() === 'off' && !dev()) return;
  import('./track-events.js').then(({ sanitize }) => {
    const clean = sanitize(event, params);
    if (!clean) {
      if (dev()) console.warn(`[track] unknown event "${event}" dropped. Add it to src/lib/track-events.js through a request.`);
      return;
    }
    if (clean.dropped.length && dev()) console.warn(`[track] ${event}: dropped ${clean.dropped.join(', ')} (not on the allow-list)`);
    if (mode() === 'off') return;
    if (mode() === 'ga4' && consent !== 'granted') return; // nothing before opt-in, and nothing queued
    // No adapter is built yet: the owner has not turned a tier on (D18).
  }, () => {});
}

/** 'granted' or 'denied', from the consent banner. Nothing from before consent is ever sent. */
export function setConsent(choice) {
  if (choice === 'granted' || choice === 'denied') consent = choice;
}
