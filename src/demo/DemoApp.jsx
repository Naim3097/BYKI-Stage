// The demo page body (04 §3): the bar, the page head, the step list, the labelled phone, the panel, the
// closing band and the live region. Owner: the demo builder. src/pages/Demo.jsx renders it keyed on the
// language, so the other language starts at the step's entry state (04 §5.7).
//
// The server renders step 1 (04 §11). After hydration the address's ?step= and &code= apply (deep links),
// and every later step change replaces the address.
import { useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { fill } from '../components/Text.jsx';
import { usePageWords } from '../content/index.js';
import { track } from '../lib/track.js';
import { usePage } from '../lib/page.js';
import { useLocation } from '../router/index.jsx';
import { DemoController } from './controller.js';
import { fromQuery } from './model.js';
import { Phone } from './Phone.jsx';
import { Bar, Closing, NoScript, Panel, Rail } from './Stage.jsx';

const useIsoLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The phone fit (04 §4.1): a 393 x H design-px screen scaled by k so the whole phone fits under the header
 * and the label (desk) or the bar (phones). k and H are worked out in CSS (src/styles/pages/demo.css), so the
 * phone's box is right before hydration and never shifts (04 §11). The CSS assumes the bar's and the label's
 * usual heights; this corrects them when they measure differently (a long Malay step on a narrow screen, a
 * larger text size). Desks too short for k = 0.77 stop the sticky phone with a media query.
 */
function useFit(refs) {
  useIsoLayout(() => {
    const stage = refs.stage.current;
    if (!stage || typeof ResizeObserver !== 'function') return undefined;
    const parts = [['--bar-h', refs.bar.current], ['--label-h', refs.label.current]];
    const fit = () => {
      for (const [name, el] of parts) {
        const h = el ? el.getBoundingClientRect().height : 0;
        if (h) stage.style.setProperty(name, `${h}px`);
      }
    };
    const ro = new ResizeObserver(fit);
    for (const [, el] of parts) if (el) ro.observe(el);
    return () => ro.disconnect();
  }, [refs]);
}

export function DemoApp() {
  const { lang } = usePage();
  const D = usePageWords();
  const loc = useLocation();
  const [, requestRender] = useReducer((x) => x + 1, 0);
  const ctlRef = useRef(null);
  if (!ctlRef.current) ctlRef.current = new DemoController(D, requestRender, { track, fill });
  const ctl = ctlRef.current;
  const { refs } = ctl;
  useFit(refs);

  // After every commit: inert, focus, the address and the step events.
  useIsoLayout(() => { ctl.afterRender(); });

  useEffect(() => {
    ctl.client = true;
    const onVisibility = () => ctl.onVisibility(document.hidden);
    const onKey = (e) => {
      // Escape closes the phone's sheet, unless a site sheet (the menu) is open and handles it.
      if (e.key !== 'Escape' || !ctl.S.sheet || e.defaultPrevented || document.documentElement.classList.contains('is-locked')) return;
      e.preventDefault();
      ctl.closeSheet();
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('keydown', onKey);
      ctl.dispose();
    };
  }, [ctl]);

  // Deep links (04 §5.7): on arrival, and when a link brings the visitor to /demo with another query.
  useEffect(() => {
    if (loc.action === 'hash' || loc.action === 'native') return;
    const { step, code } = fromQuery(window.location.search);
    ctl.load(step, code);
  }, [loc.key, loc.action, ctl]);

  const P = D.page;
  return (
    <div className="demo">
      <Bar ctl={ctl} />
      <div className="wrap demo__head">
        <div className="demo__title"><h1>{P.title}</h1></div>
        <div className="demo__intro">
          <p className="t-lead demo__lead">{P.lead}</p>
          <p className="demo__method" lang="en">{P.method}</p>
          <p className="t-note demo__langnote">{P.langNote}</p>
        </div>
      </div>
      <div className="wrap demo__body">
        <Rail ctl={ctl} />
        <section className="demo__stage" aria-labelledby="demo-phone-h" ref={refs.stage}>
          <h2 className="u-sr" id="demo-phone-h">{P.phoneHeading}</h2>
          <p className="simlabel demo__label" ref={refs.label}><span className="dot dot--warn" aria-hidden="true" /><span>{D.label.stage}</span></p>
          <Phone ctl={ctl} />
        </section>
        <section className="demo__panel" aria-labelledby="demo-step-h" ref={refs.panel}>
          <NoScript D={D} />
          <Panel ctl={ctl} lang={lang} />
        </section>
      </div>
      {ctl.S.step === 6 ? <Closing ctl={ctl} /> : null}
      <p className="u-sr" role="status" aria-live="polite" ref={refs.live} />
    </div>
  );
}
