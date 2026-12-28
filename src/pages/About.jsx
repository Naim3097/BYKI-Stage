import { Chevrons, Facts, Rows, Spec } from '../components/kit.jsx';
import { Band, PageHead } from '../components/page.jsx';
import { useLocale, usePage } from '../i18n.jsx';
import { site } from '../site.config.js';

const productPages = ['/adapter', '/app', '/guide', '/obd2'];

export default function About() {
  const { c } = useLocale();
  const t = c.about;
  usePage(t.meta);
  const [company, registration, address, email, country] = t.details.rows;

  return (
    <>
      <PageHead
        label={t.head.label}
        title={t.head.h}
        lead={t.head.lead(site.company)}
        media={<div className="about__mark"><Chevrons count={3} from={0.7} to={0} /></div>}
      />

      <Band label={t.why.label} title={t.why.h}>
        {t.why.texts.map((text, i) => <p className={i === 0 ? 'lead' : 'text'} key={text}>{text}</p>)}
      </Band>

      <Band label={t.how.label} title={t.how.h}>
        <Facts items={t.how.facts} />
      </Band>

      <Band label={t.products.label} title={t.products.h}>
        <Rows items={t.products.rows.map(([name, note], i) => ({ name, note, to: productPages[i] }))} />
      </Band>

      <Band id="details" label={t.details.label} title={t.details.h}>
        <Spec
          rows={[
            [company, site.company],
            [registration, site.registration],
            [address, site.address],
            [email, site.email],
            [country, t.details.country],
          ]}
        />
      </Band>
    </>
  );
}
