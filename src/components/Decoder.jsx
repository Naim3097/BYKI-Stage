// A fault code, taken apart: enter one and see what each character means.
import { useState } from 'react';
import { readCode } from '../data/obd2.js';
import { useLocale } from '../i18n.jsx';
import { Label } from './kit.jsx';

const EXAMPLES = ['P0171', 'P0300', 'P0420', 'U0100', 'P1259'];

export default function Decoder() {
  const { c } = useLocale();
  const t = c.obd2.decoder;
  const [text, setText] = useState('P0171');
  const read = readCode(text);
  const typed = text.trim().length > 0;

  // The four characters' meanings, in the reader's language.
  const parts = read && (() => {
    const from = read.standard ? t.standard : t.maker;
    const named = read.area === 'powertrain' ? t.powertrain[read.third] : read.area === 'network' ? t.network[read.third] : null;
    return [
      [read.system, t.parts[0], t.systems[read.system][0], t.systems[read.system][1]],
      [read.second, t.parts[1], from[0], from[1]],
      [read.third, t.parts[2], named || (read.standard ? t.group(read.third) : t.makerArea), ''],
      [read.last, t.parts[3], t.fault(read.last), ''],
    ];
  })();

  return (
    <div className="decoder">
      <label className="field decoder__field">
        <Label as="span">{t.field}</Label>
        <input value={text} maxLength={5} inputMode="text" autoCapitalize="characters" autoComplete="off" spellCheck="false"
          placeholder="P0171" aria-describedby="decoder-help"
          onChange={(e) => setText(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
      </label>
      <p className="small decoder__try" id="decoder-help">
        {t.examples}{' '}
        {EXAMPLES.map((code, i) => (
          <span key={code}>
            <button type="button" onClick={() => setText(code)} aria-label={t.show(code)}>{code}</button>
            {i < EXAMPLES.length - 1 && ' · '}
          </span>
        ))}
      </p>

      <div className="decoder__out" aria-live="polite">
        {read ? (
          <>
            <ol className="decoder__parts">
              {parts.map(([chars, name, value, more]) => (
                <li key={name}>
                  <span className="decoder__char num" aria-hidden="true">{chars}</span>
                  <Label as="span">{name}</Label>
                  <span className="decoder__value">{value}</span>
                  {more && <span className="decoder__more">{more}</span>}
                </li>
              ))}
            </ol>
            <p className="decoder__title">
              {read.title
                ? <><strong lang="en">{read.title}.</strong> {t.withTitle}</>
                : read.standard ? t.standardOnly : t.makerOnly}
            </p>
          </>
        ) : (
          <p className="decoder__title">{typed ? t.invalid : t.empty}</p>
        )}
      </div>
    </div>
  );
}
