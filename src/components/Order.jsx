// How BYKI OBD is ordered: the order form on this website, paid online. Until the payment service
// and a price are set (src/site.config.js), ordering is not open, and the page says so.
// WhatsApp is for questions.
import { useLocale } from '../i18n.jsx';
import { priced, ringgit } from '../lib/order.js';
import { site, whatsappLink } from '../site.config.js';
import { Button, Label, Statement, Steps } from './kit.jsx';

/** True when the order form can take an order. */
export const orderingOpen = () => Boolean(site.pay && priced());

/** The delivery prices as words: { peninsular: '7.30', east: '15.30' }. Empty when no price is set. */
export const deliveryPrices = () => (priced()
  ? { peninsular: ringgit(Math.round(site.adapter.delivery.peninsular * 100)), east: ringgit(Math.round(site.adapter.delivery.east * 100)) }
  : '');

export default function Order() {
  const { c } = useLocale();
  const t = c.order;
  const ask = whatsappLink(t.message);
  const { price } = site.adapter;
  const delivery = deliveryPrices();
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
          {delivery && <p className="small order__delivery">{t.delivery(delivery.peninsular, delivery.east)}</p>}
          <div className="actions">
            {orderingOpen()
              ? <Button to="/order">{t.button}</Button>
              : <p className="order__soon">{t.soon}</p>}
            {ask && <Button href={ask} kind="glass">{t.ask}</Button>}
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
