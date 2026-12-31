import { Button, Fold, Rows, TextLink } from '../components/kit.jsx';
import { deliveryPrices } from '../components/Order.jsx';
import { Band, PageHead } from '../components/page.jsx';
import { useLocale, usePage } from '../i18n.jsx';
import { site, whatsappLink } from '../site.config.js';

export default function Support() {
  const { c } = useLocale();
  const t = c.support;
  usePage(t.meta);
  const chat = whatsappLink(t.contact.message);

  return (
    <>
      <PageHead label={t.head.label} title={t.head.h} lead={t.head.lead}>
        <div className="actions">
          <Button to="/guide">{t.head.guide}</Button>
          <Button to="#contact" kind="glass">{t.head.contact}</Button>
        </div>
      </PageHead>

      <Band id="buying" label={t.buying.label} title={t.buying.h}>
        <Fold items={t.buying.items({ price: site.adapter.price, delivery: deliveryPrices() })} />
      </Band>

      <Band id="app" label={t.app.label} title={t.app.h}>
        <Fold items={t.app.items({ playStore: site.playStore })} />
      </Band>

      <Band id="adapter" label={t.adapter.label} title={t.adapter.h}>
        <Fold items={t.adapter.items} />
      </Band>

      <Band id="car" label={t.car.label} title={t.car.h}>
        <Fold items={t.car.items} />
      </Band>

      <Band id="warranty" label={t.warranty.label} title={t.warranty.h}>
        <p className="lead">{t.warranty.lead}</p>
        <Rows
          items={[
            { name: t.warranty.rows[0], to: '/adapter#care' },
            { name: t.warranty.rows[1], to: '/adapter#specifications' },
          ]}
        />
      </Band>

      <Band id="contact" label={t.contact.label} title={t.contact.h}>
        {chat || site.email ? (
          <>
            <p className="lead">{t.contact.lead}</p>
            <div className="actions">
              {chat && <Button href={chat}>{t.contact.whatsapp}</Button>}
              {site.email && <Button href={`mailto:${site.email}`} kind="glass">{site.email}</Button>}
            </div>
          </>
        ) : (
          <p className="lead">{t.contact.closed}</p>
        )}
        <p className="small">{site.company}{site.address ? ` · ${site.address}` : ''}</p>
        <TextLink to="/about">{t.contact.about}</TextLink>
      </Band>
    </>
  );
}
