import { Facts, Fold, Steps, TextLink } from '../components/kit.jsx';
import { Doc, PageHead, Part } from '../components/page.jsx';
import { useLocale, usePage } from '../i18n.jsx';

const ids = ['start', 'connect', 'check', 'results', 'clear', 'live', 'drive', 'ask', 'service', 'trouble', 'safety'];

export default function Guide() {
  const { c } = useLocale();
  const t = c.guide;
  usePage(t.meta);

  return (
    <>
      <PageHead label={t.head.label} title={t.head.h} lead={t.head.lead} />

      <Doc parts={ids.map((id) => [id, t[id].nav])}>
        <Part id="start" title={t.start.h}>
          <Steps items={t.start.steps} />
          <TextLink to="/compatibility">{t.start.link}</TextLink>
        </Part>

        <Part id="connect" title={t.connect.h}>
          <p className="text">{t.connect.text}</p>
          <Facts items={t.connect.facts} />
        </Part>

        <Part id="check" title={t.check.h}>
          <p className="text">{t.check.text}</p>
          <Facts items={t.check.facts} />
        </Part>

        <Part id="results" title={t.results.h}>
          <p className="text">{t.results.text}</p>
          <Facts items={t.results.facts} />
          <h3 className="heading">{t.results.codesH}</h3>
          <p className="text">{t.results.codesText}</p>
          <Facts items={t.results.codeFacts} />
          <TextLink to="/obd2#codes">{t.results.link}</TextLink>
        </Part>

        <Part id="clear" title={t.clear.h}>
          <p className="text">{t.clear.text}</p>
          <Steps items={t.clear.steps} />
          <p className="text">{t.clear.note}</p>
        </Part>

        <Part id="live" title={t.live.h}>
          <p className="text">{t.live.text}</p>
          <Facts items={t.live.facts} />
          <TextLink to="/obd2#readings">{t.live.link}</TextLink>
        </Part>

        <Part id="drive" title={t.drive.h}>
          {t.drive.texts.map((text) => <p className="text" key={text}>{text}</p>)}
        </Part>

        <Part id="ask" title={t.ask.h}>
          <p className="text">{t.ask.text}</p>
          <Steps items={t.ask.steps} />
        </Part>

        <Part id="service" title={t.service.h}>
          <p className="text">{t.service.text}</p>
          <Facts items={t.service.facts} />
        </Part>

        <Part id="trouble" title={t.trouble.h}>
          <Fold items={t.trouble.items} />
          <TextLink to="/support">{t.trouble.link}</TextLink>
        </Part>

        <Part id="safety" title={t.safety.h}>
          <ul className="plain">
            {t.safety.items.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </Part>
      </Doc>
    </>
  );
}
