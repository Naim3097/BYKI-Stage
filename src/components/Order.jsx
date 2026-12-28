// How BYKI OBD is ordered: a message on WhatsApp. With no number set, ordering is not open yet, and the page says so.
import { useLocale } from '../i18n.jsx';
import { site, whatsappLink } from '../site.config.js';
import { Button, Label, Statement, Steps } from './kit.jsx';

export default function Order() {
  const { c } = useLocale();
  const t = c.order;
  const link = whatsappLink(t.message);
  const { price } = site.adapter;
  return (
    <section className="section section--line" id="order" aria-labelledby="order-title">
      <div className="wrap order">
        <div className="copy" data-reveal>
          <Label>{t.label}</Label>
          <Statement id="order-title" point={t.h} />
          {price && (
            <p className="numeral order__price" aria-label={t.priceLabel(price)}>
              <span className="numeral__unit order__rm">RM</span>
              <span className="numeral__n">{price}</span>
            </p>
          )}
          <div className="actions">
            {link
              ? <Button href={link}>{t.button}</Button>
              : <p className="order__soon">{t.soon}</p>}
          </div>
          <p className="small">{t.note}</p>
        </div>
        <div data-reveal style={{ '--delay': '80ms' }}>
          <Steps items={t.steps} />
        </div>
      </div>
    </section>
  );
}
