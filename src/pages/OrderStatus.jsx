// Where the buyer lands after paying: /order/<order number>. The page asks the payment service
// what became of the order. Coming back here proves nothing by itself: only Lean.x's own answer,
// which the payment service asks for, makes an order paid.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Label, Statement } from '../components/kit.jsx';
import { useLocale, usePage } from '../i18n.jsx';
import { ringgit } from '../lib/order.js';
import { site } from '../site.config.js';

const EVERY = 3000;
const TRIES = 40; // two minutes of asking, then the buyer is told it is not confirmed yet

export default function OrderStatus() {
  const { c } = useLocale();
  const t = c.orderStatus;
  usePage(t.meta, { index: false });
  const { ref } = useParams();

  // 'checking' | 'paid' | 'waiting' | 'failed' | 'missing' | 'offline'
  const [view, setView] = useState('checking');
  const [order, setOrder] = useState(null);
  const run = useRef(0);

  const check = useCallback(async () => {
    const mine = ++run.current;
    setView('checking');
    for (let i = 0; i < TRIES; i += 1) {
      let res;
      try {
        if (!site.pay) return setView('missing');
        res = await fetch(`${site.pay}/orders/${encodeURIComponent(ref)}`);
      } catch {
        if (mine === run.current) setView('offline');
        return;
      }
      if (mine !== run.current) return;
      if (res.status === 404) return setView('missing');
      const data = res.ok ? await res.json().catch(() => null) : null;
      if (mine !== run.current) return;
      if (data) {
        setOrder(data);
        if (data.status === 'paid') return setView('paid');
        if (data.status === 'failed' || data.status === 'expired') return setView('failed');
      }
      await new Promise((r) => setTimeout(r, EVERY));
      if (mine !== run.current) return;
    }
    setView('waiting');
  }, [ref]);

  useEffect(() => {
    check();
    return () => { run.current += 1; };
  }, [check]);

  const w = t[view];
  return (
    <section className="lost status" aria-live="polite">
      <div className="wrap">
        <Label>{t.label}</Label>
        <Statement as="h1" point={w.h} />
        <p className="lead">{w.text}</p>

        {order && view !== 'missing' && (
          <dl className="status__facts">
            <div><dt>{t.ref}</dt><dd className="num">{order.ref}</dd></div>
            <div><dt>{t.item(order.qty)}</dt><dd className="num">RM{ringgit(order.items)}</dd></div>
            <div><dt>{t.delivery}</dt><dd className="num">RM{ringgit(order.delivery)}</dd></div>
            <div className="checkout__total"><dt>{t.total}</dt><dd className="num">RM{ringgit(order.total)}</dd></div>
          </dl>
        )}

        <div className="actions">
          {view === 'paid' && <Button to="/">{t.home}</Button>}
          {view === 'waiting' && <Button onClick={check}>{t.waiting.check}</Button>}
          {view === 'waiting' && order?.payUrl && <Button href={order.payUrl} kind="glass" target="_self">{t.waiting.resume}</Button>}
          {view === 'failed' && <Button to="/order">{t.failed.again}</Button>}
          {view === 'offline' && <Button onClick={check}>{t.waiting.check}</Button>}
          {view !== 'checking' && view !== 'paid' && <Button to="/support#contact" kind="glass">{t.support}</Button>}
        </div>
      </div>
    </section>
  );
}
