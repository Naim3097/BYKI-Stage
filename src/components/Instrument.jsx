// A reading the way the app's Live Data shows it: one large number on its scale,
// then bare rows with small scales. The numbers here are examples, and the panel says so.
import { useEffect, useRef, useState } from 'react';
import { useLocale } from '../i18n.jsx';
import { Label, Mini, Scale, State } from './kit.jsx';

// The same calm, repeatable trace the app's drawings use: three slow waves.
const wave = (t, base, swing, seed) =>
  base + swing * (0.55 * Math.sin(t / 5 + seed) + 0.3 * Math.sin(t / 2.3 + 2 * seed) + 0.15 * Math.sin(t / 1.1 + 3 * seed));

const signed = (n) => (n > 0 ? `+${n}` : String(n).replace('-', '\u2212'));

export default function Instrument() {
  const { c } = useLocale();
  const w = c.instrument;
  const [t, setT] = useState(0);
  const box = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let timer = null;
    const run = (on) => {
      clearInterval(timer);
      timer = on ? setInterval(() => setT((v) => v + 1), 1500) : null;
    };
    const seen = new IntersectionObserver(([e]) => run(e.isIntersecting), { threshold: 0.2 });
    if (box.current) seen.observe(box.current);
    return () => {
      seen.disconnect();
      clearInterval(timer);
    };
  }, []);

  const coolant = Math.round(wave(t, 88, 2.6, 0.7));
  const volts = wave(t, 14.1, 0.16, 1.9);
  const trim = Math.round(wave(t, 3, 2.4, 3.1));
  const rpm = Math.round(wave(t, 744, 18, 0.2));
  const load = Math.round(wave(t, 22, 2.2, 2.6));

  return (
    <figure className="instrument glass" ref={box}>
      <figcaption className="sr">{w.caption}</figcaption>
      <div className="instrument__head">
        <Label>{w.coolant}</Label>
        <State>{w.live}</State>
      </div>
      <div className="instrument__hero">
        <p className="numeral" aria-label={`${coolant} ${w.degrees}`}>
          <span className="numeral__n">{coolant}</span>
          <span className="numeral__unit">°C</span>
        </p>
        <State>{w.normal}</State>
      </div>
      <Scale lo={40} hi={120} from={75} to={110} value={coolant} step={10}
        name={w.scale} />
      <ul className="rows instrument__rows">
        <li className="row">
          <span className="row__name">{w.battery}</span>
          <Mini lo={11} hi={16} from={12.8} to={15} value={volts} />
          <span className="row__value num">{volts.toFixed(1)}<small> V</small></span>
        </li>
        <li className="row">
          <span className="row__name">{w.trim}</span>
          <Mini lo={-30} hi={30} from={-20} to={20} value={trim} />
          <span className="row__value num">{signed(trim)}<small> %</small></span>
        </li>
        <li className="row">
          <span className="row__name">{w.rpm}</span>
          <Mini lo={0} hi={7000} value={rpm} />
          <span className="row__value num">{rpm}<small> rpm</small></span>
        </li>
        <li className="row">
          <span className="row__name">{w.load}</span>
          <Mini lo={0} hi={100} value={load} />
          <span className="row__value num">{load}<small> %</small></span>
        </li>
      </ul>
      <p className="small instrument__note">{w.note}</p>
    </figure>
  );
}
