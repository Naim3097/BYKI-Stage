// The OBD2 port (SAE J1962), as you see it under the dashboard: sixteen pins in two rows.
import { useLocale } from '../i18n.jsx';

const TOP = [1, 2, 3, 4, 5, 6, 7, 8];
const LOW = [9, 10, 11, 12, 13, 14, 15, 16];

export default function Connector({ lit = [], used = [], className = '' }) {
  const { c } = useLocale();
  const pin = (n, x, y, numberY) => {
    const on = lit.includes(n);
    const has = used.includes(n);
    return (
      <g key={n}>
        <rect x={x - 8} y={y} width="16" height="22" rx="3.5"
          fill={on ? 'var(--green)' : has ? 'var(--ink)' : 'none'}
          stroke={on ? 'var(--green)' : has ? 'var(--ink)' : 'var(--tick)'} strokeWidth="1.4"
          style={{ transition: 'fill 0.25s, stroke 0.25s' }} />
        <text x={x} y={numberY} textAnchor="middle" fontSize="10.5" fontWeight={on ? 700 : 400}
          fill={on ? 'var(--green-ink)' : 'var(--body)'} style={{ fontVariantNumeric: 'tabular-nums' }}>{n}</text>
      </g>
    );
  };
  return (
    <svg className={`connector ${className}`} viewBox="0 0 320 150" role="img"
      aria-label={lit.length ? c.connector.marked(lit.join(', ')) : c.connector.plain}>
      <path d="M26 22H294Q309 22 306.6 36.6L296 110.4Q293.6 125 279 125H41Q26.4 125 24 110.4L13.4 36.6Q11 22 26 22Z"
        fill="rgba(255,255,255,0.42)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
      {TOP.map((n, i) => pin(n, 55 + i * 30, 40, 16))}
      {LOW.map((n, i) => pin(n, 62 + i * 28, 84, 142))}
    </svg>
  );
}
