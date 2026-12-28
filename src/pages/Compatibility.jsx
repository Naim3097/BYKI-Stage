import Connector from '../components/Connector.jsx';
import { Button, Label, Spec, State, Statement } from '../components/kit.jsx';
import { Band, PageHead } from '../components/page.jsx';
import { alwaysPins } from '../data/obd2.js';
import { useLocale, usePage } from '../i18n.jsx';
import { whatsappLink } from '../site.config.js';

export default function Compatibility() {
  const { c } = useLocale();
  const t = c.compatibility;
  usePage(t.meta);
  const ask = whatsappLink(t.close.message);

  return (
    <>
      <PageHead label={t.head.label} title={t.head.h} lead={t.head.lead} />

      <section className="section section--line" id="port">
        <div className="wrap band">
          <div className="copy" data-reveal>
            <Label>{t.port.label}</Label>
            <Statement point={t.port.h} />
            <p className="lead">{t.port.lead}</p>
            <p className="text">{t.port.text}</p>
          </div>
          <div className="port" data-reveal style={{ '--delay': '80ms' }}>
            <Connector used={alwaysPins} />
            <p className="small">{t.port.caption}</p>
          </div>
        </div>
      </section>

      <Band id="engine" label={t.engine.label} title={t.engine.h}>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>{t.engine.cols.map((col) => <th scope="col" key={col}>{col}</th>)}</tr>
            </thead>
            <tbody>
              {t.engine.rows.map(([name, works, note]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td><State tone={works ? 'ok' : 'none'}>{works ? c.site.yes : c.site.no}</State></td>
                  <td>{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Band>

      <Band id="year" label={t.year.label} title={t.year.h} lead={t.year.lead}>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>{t.year.cols.map((col) => <th scope="col" key={col}>{col}</th>)}</tr>
            </thead>
            <tbody>
              {t.year.rows.map(([market, since]) => (
                <tr key={market}>
                  <th scope="row">{market}</th>
                  <td className={/^\d+$/.test(since) ? 'is-ink num' : 'is-ink'}>{since}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text">{t.year.text}</p>
      </Band>

      <Band id="phone" label={t.phone.label} title={t.phone.h}>
        <Spec rows={t.phone.rows} />
      </Band>

      <section className="section section--line" id="reads">
        <div className="wrap" data-reveal>
          <Statement size="m" point={t.reads.h} />
          <div className="two scope">
            <div>
              <Label>{t.reads.allLabel}</Label>
              <ul className="plain">
                {t.reads.all.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </div>
            <div>
              <Label>{t.reads.someLabel}</Label>
              <ul className="plain">
                {t.reads.some.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </div>
          </div>
          <p className="text scope__note">{t.reads.note}</p>
        </div>
      </section>

      <section className="section section--line">
        <div className="wrap close__in" data-reveal>
          <div className="copy">
            <Statement point={t.close.h} />
            {ask && <p className="lead">{t.close.text}</p>}
          </div>
          <div className="actions">
            {ask
              ? <Button href={ask}>{t.close.whatsapp}</Button>
              : <Button to="/support">{t.close.support}</Button>}
            <Button to="/obd2" kind="glass">{t.close.obd2}</Button>
          </div>
        </div>
      </section>
    </>
  );
}
