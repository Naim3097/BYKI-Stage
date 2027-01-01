// The fault-code decoder in /obd2#codes: "the decoded code P · 0 · 1 · 71 in corner marks, with the code picker"
// (02 §3, §12.2; 03 §4.1; 04 §5.7). Owner: the obd2 builder.
//
// - The picker (segmented text, 02 §9.15) shows one of four examples; the field reads any code the visitor
//   types. The readout shows the last code that could be read, so a partly typed code leaves it as it was.
// - Errors follow 02 §9.14: never while typing; when the field loses focus, or on Enter.
// - The standard titles of the common codes load on first use (07 §14), when the field takes focus. The four
//   examples carry their own, so the first view (P0171) is complete without script. Titles are English in
//   every language, with lang="en" (04 §6.11).
// - The readout and its sentence are announced politely when they change.
// - track(): select_content for a picked example; decoder_use (standard, maker or invalid) for a typed code.
//   What was typed is never sent (03 §7.3).
// - The corner marks are the one lit object of this view (02 §9.6). The link goes to the demo's step for the
//   two codes it explains, otherwise to the demo's start (04 §5.7); it shows only while the owner's Demo switch is
//   on (src/lib/demo.js).
import { useRef, useState } from 'react';
import { Seg } from '../../components/Controls.jsx';
import { useWords } from '../../content/index.js';
import { Marks } from '../../components/Readout.jsx';
import { Link } from '../../components/Link.jsx';
import { fill } from '../../lib/fill.js'; // request obd2-002: fill() without the Text chunk
import { track } from '../../lib/track.js';
import { demoOn } from '../../lib/demo.js';
import { examples, demoCodes, loadTitles, readCode } from '../../data/obd2.js';

const EXAMPLE_TITLES = Object.fromEntries(examples);
const OPTIONS = examples.map(([code]) => ({ value: code, label: code }));

/** Letters and digits only, in capitals, at most five: what the field keeps of what was typed. */
const clean = (value) => String(value).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

/** A label's middle dot stays with the word before it, so a wrapped line never starts with "·". */
const keepDot = (text) => String(text).replace(/ · /g, '\u00a0· ');

/** The four parts of a code and what each means, in the page's language. */
function partsOf(read, t) {
  const from = read.standard ? t.standard : t.maker;
  const named = read.area === 'powertrain' ? t.powertrain[read.third]
    : read.area === 'network' ? t.network[read.third] : null;
  return [
    { chars: read.system, name: t.parts[0], value: t.systems[read.system][0], more: t.systems[read.system][1] },
    { chars: read.second, name: t.parts[1], value: from[0], more: from[1] },
    { chars: read.third, name: t.parts[2], value: named || (read.standard ? fill(t.group, { x: read.third }) : t.makerArea) },
    { chars: read.last, name: t.parts[3], value: fill(t.fault, { n: read.last }) },
  ];
}

export function Decoder({ t, id = 'obd2-code' }) {
  const [shown, setShown] = useState(examples[0][0]);
  const [picked, setPicked] = useState(true);
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const [titles, setTitles] = useState(EXAMPLE_TITLES);
  const tracked = useRef(null);
  const prefix = useWords('site')?.chrome?.error ?? null; // the hidden error prefix, as Field takes it

  const warm = () => {
    loadTitles().then((all) => setTitles((now) => ({ ...all, ...now }))).catch(() => {});
  };

  const pick = (code) => {
    setShown(code);
    setPicked(true);
    setText('');
    setError(null);
    track('select_content', { content_type: 'fault_code', item_id: code });
  };

  const type = (e) => {
    const next = clean(e.target.value);
    setText(next);
    setError(null);
    const read = readCode(next);
    if (!read) return;
    setShown(read.code);
    setPicked(false);
    if (tracked.current !== read.code) {
      tracked.current = read.code;
      track('decoder_use', { kind: read.standard ? 'standard' : 'maker' });
    }
  };

  /** On leaving the field (submit false) or on Enter (submit true): say what is wrong, if anything. */
  const check = (submit) => {
    if (!text) {
      if (submit) setError(t.empty);
      return;
    }
    if (readCode(text)) return;
    setError(t.invalid);
    track('decoder_use', { kind: 'invalid' });
  };

  const read = readCode(shown);
  const parts = partsOf(read, t);
  const title = titles[read.code] || null;
  const toDemo = demoCodes.includes(read.code);

  return (
    <div className="decoder">
      <div className="decoder__controls">
        <Seg className="decoder__pick doc__seg" label={t.pick} options={OPTIONS} value={picked ? shown : null} onChange={pick} />
        {/* Form.jsx's Field markup, written here so /obd2 does not load the form kit for one input (07 §14; the
            JS budget with the commerce hint open). Keep it in step with Field: label, hint, input, error. */}
        <div className={`field decoder__field${error ? ' field--invalid' : ''}`}>
          <label className="field__label" htmlFor={id}>{t.field}</label>
          {t.hint ? <span className="field__hint" id={`${id}-h`}>{t.hint}</span> : null}
          <input
            id={id}
            className="field__input"
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={[t.hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined}
            value={text}
            onChange={type}
            onFocus={warm}
            onBlur={() => check(false)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              check(true);
            }}
            maxLength={5}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="done"
          />
          {error ? <p className="field__error" id={`${id}-e`}>{prefix ? <span className="u-sr">{`${prefix} `}</span> : null}{error}</p> : null}
        </div>
      </div>

      <div className="decode" aria-live="polite">
        <Marks className="decode__frame">
          <p className="ro__label">{keepDot(picked ? t.label : t.labelTyped)}</p>
          <ol className="decode__parts" role="list" aria-label={read.code}>
            {parts.map((p) => (
              <li className="decode__part" key={p.name}>
                <span className="ro__label decode__name">{p.name}</span>
                <span className="decode__ch">{p.chars}</span>
                <span className="decode__text">
                  <span className="decode__value">{p.value}</span>
                  {p.more ? <span className="decode__more">{p.more}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        </Marks>
        <p className="decode__say">
          {title ? <><strong lang="en">{`${title}.`}</strong> {t.withTitle}</> : (read.standard ? t.standardOnly : t.makerOnly)}
        </p>
        {demoOn() ? (
          <p className="decode__next">
            <Link className="link link--standalone" to={toDemo ? `/demo?step=understand&code=${read.code}` : '/demo'}>
              {toDemo ? t.demo : t.demoOther}
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
