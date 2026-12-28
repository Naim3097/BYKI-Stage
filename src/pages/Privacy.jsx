import { Facts, TextLink } from '../components/kit.jsx';
import { Doc, PageHead, Part } from '../components/page.jsx';
import { longDate, useLocale, usePage } from '../i18n.jsx';
import { site } from '../site.config.js';

const ids = ['short', 'website', 'ordering', 'app', 'rights', 'contact'];

export default function Privacy() {
  const { c, lang } = useLocale();
  const t = c.privacy;
  usePage(t.meta);
  const [email, whatsapp, company, registration, address] = t.contact.rows;
  const reach = [
    site.email && [email, site.email],
    site.whatsapp && [whatsapp, `+${site.whatsapp}`],
    [company, site.company],
    site.registration && [registration, site.registration],
    site.address && [address, site.address],
  ].filter(Boolean);

  return (
    <>
      <PageHead label={t.head.label} title={t.head.h}
        lead={t.head.lead(site.company, longDate(lang, site.privacyUpdated))} />

      <Doc parts={ids.map((id) => [id, t[id].nav])}>
        <Part id="short" title={t.short.h}>
          <Facts items={t.short.facts} />
        </Part>

        <Part id="website" title={t.website.h}>
          {t.website.texts.map((text) => <p className="text" key={text}>{text}</p>)}
        </Part>

        <Part id="ordering" title={t.ordering.h}>
          <p className="text">{t.ordering.text}</p>
          <Facts items={t.ordering.facts} />
          <p className="text">{t.ordering.after}</p>
        </Part>

        <Part id="app" title={t.app.h}>
          <p className="text">{t.app.text}</p>
          <Facts items={t.app.facts} />
          <p className="text">{t.app.after}</p>
        </Part>

        <Part id="rights" title={t.rights.h}>
          {t.rights.texts.map((text) => <p className="text" key={text}>{text}</p>)}
        </Part>

        <Part id="contact" title={t.contact.h}>
          <Facts items={reach} />
          <TextLink to="/support#contact">{t.contact.link}</TextLink>
        </Part>
      </Doc>
    </>
  );
}
