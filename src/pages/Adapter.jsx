import adapter from '../assets/art/adapter.webp';
import Order from '../components/Order.jsx';
import { Button, Chevrons, Facts, Spec, Steps, TextLink } from '../components/kit.jsx';
import { Band, PageHead } from '../components/page.jsx';
import { useLocale, usePage } from '../i18n.jsx';
import { site } from '../site.config.js';

export default function Adapter() {
  const { c } = useLocale();
  const t = c.adapter;
  usePage(t.meta);

  return (
    <>
      <PageHead
        label={t.head.label}
        title={t.head.h}
        lead={t.head.lead}
        media={(
          <div className="adapter-stage adapter-stage--head">
            <Chevrons count={3} from={0.5} to={0} className="adapter-stage__chevrons" />
            <img src={adapter} alt={c.site.adapterAlt} width="434" height="561" />
          </div>
        )}
      >
        <div className="actions">
          <Button to="#order">{c.site.order}</Button>
          <Button to="#specifications" kind="glass">{t.head.spec}</Button>
        </div>
      </PageHead>

      <Band label={t.lights.label} title={t.lights.h} lead={t.lights.lead}>
        <Facts items={t.lights.facts} />
      </Band>

      <Band id="fitting" label={t.fitting.label} title={t.fitting.h}
        aside={<TextLink to="/compatibility#port">{t.fitting.link}</TextLink>}>
        <Steps items={t.fitting.steps} />
      </Band>

      <Band id="specifications" label={t.spec.label} title={t.spec.h} lead={t.spec.lead}
        aside={<TextLink to="/compatibility">{t.spec.link}</TextLink>}>
        <Spec rows={t.spec.rows(site.adapter.facts)} />
      </Band>

      <Band id="care" label={t.care.label} title={t.care.h}>
        <ul className="plain">
          {t.care.items.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </Band>

      <Band id="warranty" label={t.warranty.label} title={t.warranty.h}>
        <p className="lead">{t.warranty.lead}</p>
        <TextLink to="/support#contact">{t.warranty.link}</TextLink>
      </Band>

      <Order />
    </>
  );
}
