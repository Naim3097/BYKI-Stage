// The OBD2 port as the site draws it (02 §9.5, M2; final direction home.html chapter 1, flows.css .port).
// Owner: the design-system builder. Used by Home chapter 1, the /compatibility verdict and /how-it-works.
//
//   <Connector title="OBD2 port with pins 4, 5 and 16 highlighted" caption="OBD2 port: 16 pins in two rows" />
//
// A 16-pin face in two rows with the pin numbers; the highlighted pins (4, 5 and 16 in the key screens) take
// their light once when the drawing enters the view (M2, 400 ms, opacity). The lit fill reads --mark: light
// on the stage, deep green on paper. No script and reduced motion: lit.
// Props: title (the drawing's accessible name, required), caption (optional figcaption), lit (pin numbers,
// default [4, 5, 16]), light (false: no movement, simply lit), className (e.g. grid__proof).
import { useId, useRef } from 'react';
import { useOnce } from '../lib/useMotion.js';

// Pin n's box: the top row holds 1 to 8, the bottom row 9 to 16 (viewBox 0 0 320 156).
const pin = (n) => (n <= 8
  ? { x: 47 + (n - 1) * 30, y: 43, tx: 55 + (n - 1) * 30, ty: 17 }
  : { x: 54 + (n - 9) * 28, y: 87, tx: 62 + (n - 9) * 28, ty: 149 });
const PINS = Array.from({ length: 16 }, (_, i) => i + 1);
const FACE = 'M26 25H294Q309 25 306.6 39.6L296 113.4Q293.6 128 279 128H41Q26.4 128 24 113.4L13.4 39.6Q11 25 26 25Z';
const NO_REF = { current: null };

export function Connector({ title, caption, lit = [4, 5, 16], light = true, className }) {
  const ref = useRef(null);
  const id = useId();
  useOnce(light ? ref : NO_REF, 'light');
  return (
    <figure ref={ref} className={['port', light && 'u-lightup', className].filter(Boolean).join(' ')}>
      <svg className="port__svg" viewBox="0 0 320 156" role="img" aria-labelledby={id}>
        <title id={id}>{title}</title>
        <path className="port__face" d={FACE} />
        <g className="port__pins">
          {PINS.map((n) => {
            const p = pin(n);
            return <rect key={n} x={p.x} y={p.y} width="16" height="22" rx="3.5" />;
          })}
        </g>
        <g className={light ? 'port__on u-lightup__on' : 'port__on'}>
          {lit.map((n) => {
            const p = pin(n);
            return <rect key={n} x={p.x} y={p.y} width="16" height="22" rx="3.5" />;
          })}
        </g>
        <g className="port__nums" aria-hidden="true" fontSize="13">
          {PINS.map((n) => {
            const p = pin(n);
            return <text key={n} className={lit.includes(n) ? 'is-on' : undefined} x={p.tx} y={p.ty}>{n}</text>;
          })}
        </g>
      </svg>
      {caption ? <figcaption className="t-note">{caption}</figcaption> : null}
    </figure>
  );
}
