import { useState } from 'react';
import Connector from '../components/Connector.jsx';
import Decoder from '../components/Decoder.jsx';
import { Facts, State, TextLink } from '../components/kit.jsx';
import { Doc, PageHead, Part } from '../components/page.jsx';
import { alwaysPins, protocols, readings, services } from '../data/obd2.js';
import { useLocale, usePage } from '../i18n.jsx';

const ids = ['what', 'socket', 'codes', 'light', 'services', 'readings', 'tests', 'words'];

/** The port and the five protocols: the one selected shows the pins it uses. */
function Socket({ t }) {
  const [on, setOn] = useState('can');
  const now = protocols.find((p) => p.id === on);
  return (
    <div className="socket">
      <div>
        <Connector lit={now.pins} used={alwaysPins} />
        <p className="small socket__pins num">
          {now.pins.map((n) => t.pin(n, t.pins[n])).join(' · ')}
        </p>
      </div>
      <ul className="rows">
        {protocols.map((p) => (
          <li key={p.id}>
            <button type="button" className={`row${p.id === on ? ' is-on' : ''}`} aria-pressed={p.id === on}
              onClick={() => setOn(p.id)} onMouseEnter={() => setOn(p.id)} onFocus={() => setOn(p.id)}>
              <span className="row__name">{p.name}<small>{t.protocols[p.id][0]}</small></span>
              <span className="row__note num">{t.protocols[p.id][1]}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Head = ({ cols }) => (
  <thead>
    <tr>{cols.map((col) => <th scope="col" key={col}>{col}</th>)}</tr>
  </thead>
);

export default function Obd2() {
  const { c } = useLocale();
  const t = c.obd2;
  usePage(t.meta);

  return (
    <>
      <PageHead label={t.head.label} title={t.head.h} lead={t.head.lead} />

      <Doc parts={ids.map((id) => [id, t[id].nav])}>
        <Part id="what" title={t.what.h}>
          {t.what.texts.map((text) => <p className="text" key={text}>{text}</p>)}
          <Facts items={t.what.facts} />
        </Part>

        <Part id="socket" title={t.socket.h}>
          <p className="text">{t.socket.text}</p>
          <Socket t={t.socket} />
          <p className="text">{t.socket.after}</p>
          <h3 className="heading">{t.socket.tableH}</h3>
          <div className="table-scroll">
            <table className="table">
              <Head cols={t.socket.cols} />
              <tbody>
                {protocols.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.name}</th>
                    <td>{p.standard}</td>
                    <td className="num">{p.pins.join(', ')}</td>
                    <td className="num">{t.socket.protocols[p.id][1]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">{t.socket.note}</p>
        </Part>

        <Part id="codes" title={t.codes.h}>
          <p className="text">{t.codes.text}</p>
          <Decoder />
          <h3 className="heading">{t.codes.kindsH}</h3>
          <Facts items={t.codes.facts} />
          <p className="text">{t.codes.after}</p>
        </Part>

        <Part id="light" title={t.light.h}>
          <Facts items={t.light.facts} />
          <p className="text">{t.light.after}</p>
        </Part>

        <Part id="services" title={t.services.h}>
          <p className="text">{t.services.text}</p>
          <div className="table-scroll">
            <table className="table">
              <Head cols={t.services.cols} />
              <tbody>
                {services.map(([no, used]) => (
                  <tr key={no}>
                    <th scope="row" className="num">{no}</th>
                    <td className="is-ink">{t.services.rows[no][0]}</td>
                    <td>{t.services.rows[no][1]}</td>
                    <td><State tone={used ? 'ok' : 'none'}>{used ? c.site.yes : c.site.no}</State></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Part>

        <Part id="readings" title={t.readings.h}>
          <p className="text">{t.readings.text}</p>
          <div className="table-scroll">
            <table className="table table--wide">
              <Head cols={t.readings.cols} />
              <tbody>
                {readings.map(([pid, unit]) => (
                  <tr key={pid}>
                    <th scope="row" className="num">{pid}</th>
                    <td className="is-ink">{t.readings.rows[pid][0]}</td>
                    <td className="num">{t.readings.units[unit] || unit}</td>
                    <td>{t.readings.rows[pid][1]}</td>
                    <td className="num">{t.readings.rows[pid][2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">{t.readings.note}</p>
        </Part>

        <Part id="tests" title={t.tests.h}>
          <p className="text">{t.tests.text}</p>
          <Facts items={t.tests.monitors} />
          <p className="text">{t.tests.after}</p>
          <h3 className="heading">{t.tests.frameH}</h3>
          <p className="text">{t.tests.frameText}</p>
          <TextLink to="/app#tests">{t.tests.link}</TextLink>
        </Part>

        <Part id="words" title={t.words.h}>
          <Facts items={t.words.items} />
        </Part>
      </Doc>
    </>
  );
}
