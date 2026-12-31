// The coolant ruler on /how-it-works #results (02 §3, §10.1 M8; the signal direction's ruler, kit p25).
// Owner: the how-it-works page builder. One real reading, once on the site: 88 °C on a 40 to 120 °C scale with
// the normal band from 75 to 110 °C, the demo's sample data (src/demo/sample-data.json, ranges.coolant and the
// coolant reading; 04 §6.7). It is labelled as sample data, framed by the page's one set of corner marks, and
// its figure is the page's one XL readout.
// The positions live in how-it-works.css (no style attributes under the CSP): the band from 43.75% to 87.5%,
// the needle at 60% (a box from the scale's start to the reading, the needle at its end, so nothing reaches
// past the scale). ruler.test.js keeps them, this scale, the words' figure and the fact live.coolant in step
// with the sample data. M8: the needle travels from the scale's start to 88 °C once, when it enters the view
// (1,000 ms, transform only). Its CSS already shows the reading, so no script and reduced motion show 88 °C.
import { useRef } from 'react';
import { Status } from '../../components/Rows.jsx';
import { useNeedle } from '../../lib/useMotion.js';

/** Ticks every 5 °C from 40 to 120 (x = °C - 40 in an 80-unit drawing), longer every 20 °C. */
const TICKS = Array.from({ length: 17 }, (_, i) => i * 5);
/** The figures under the major ticks. */
const NUMBERS = [40, 60, 80, 100, 120];
/** Keeps a figure and its unit on one line ("110 °C" from the facts file arrives with a plain space). */
const keepUnits = (text) => text.replace(/(\d) (°C)/g, '$1\u00A0$2');

export function Ruler({ label, figure, unit, state, caption }) {
  const needle = useRef(null);
  useNeedle(needle, 'translateX(-100%)', 'translateX(0%)');
  return (
    <figure className="ruler marks">
      {/* Readout's markup for an XL readout (src/components/Readout.jsx), written here so the page loads no Readout chunk (R1+, C50). */}
      <div className="ro ro--xl ruler__ro">
        <p className="ro__label">{label}</p>
        <p className="ro__fig">{figure}<span className="ro__unit">{unit}</span></p>
        <Status tone="ok" className="ruler__state">{state}</Status>
      </div>
      <div className="scale" aria-hidden="true">
        <span className="scale__track" />
        <svg className="scale__ticks" viewBox="0 0 80 26" preserveAspectRatio="none" focusable="false">
          {TICKS.map((t) => {
            const x = t === 0 ? 0.1 : t === 80 ? 79.9 : t;
            const major = t % 20 === 0;
            return (
              <line
                key={t}
                className={major ? 'is-major' : undefined}
                x1={x}
                x2={x}
                y1={major ? 15 : 19}
                y2="26"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        <span className="scale__band" />
        <span className="scale__needle" ref={needle} />
      </div>
      <p className="scale__nums" aria-hidden="true">
        {NUMBERS.map((n) => <span key={n}>{n}</span>)}
      </p>
      <figcaption className="ruler__cap">{keepUnits(caption)}</figcaption>
    </figure>
  );
}
