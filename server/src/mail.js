// The two emails for a paid order, sent through Resend: a receipt to the buyer, in their language,
// and a notice to BYKI so the adapter is sent out.
import { ringgit } from '../../src/lib/order.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const words = {
  en: {
    subject: (ref) => `Your BYKI OBD order ${ref}`,
    hello: (name) => `Hi ${name},`,
    thanks: 'Thank you for your order. We have received your payment.',
    order: 'Order',
    item: (qty) => `BYKI OBD adapter × ${qty}`,
    delivery: 'Delivery',
    total: 'Total paid',
    to: 'Delivered to',
    next: 'We will send your adapter to this address. If anything here is wrong, reply to this email.',
    app: 'The BYKI app is free. The adapter comes with a lifetime warranty.',
  },
  ms: {
    subject: (ref) => `Pesanan BYKI OBD anda ${ref}`,
    hello: (name) => `Hai ${name},`,
    thanks: 'Terima kasih atas pesanan anda. Kami telah menerima bayaran anda.',
    order: 'Pesanan',
    item: (qty) => `Penyesuai BYKI OBD × ${qty}`,
    delivery: 'Penghantaran',
    total: 'Jumlah dibayar',
    to: 'Dihantar ke',
    next: 'Kami akan menghantar penyesuai anda ke alamat ini. Jika ada yang salah, balas e-mel ini.',
    app: 'Aplikasi BYKI adalah percuma. Penyesuai disertakan waranti seumur hidup.',
  },
};

const addressLines = (o) => [
  o.customer.name,
  o.delivery.address1,
  o.delivery.address2,
  `${o.delivery.postcode} ${o.delivery.city}`,
  o.delivery.state,
].filter(Boolean);

const table = (rows) => `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows
  .map(([k, v]) => `<tr><td style="padding:4px 24px 4px 0;color:#555d6f">${esc(k)}</td><td style="padding:4px 0">${esc(v)}</td></tr>`)
  .join('')}</table>`;

const page = (parts) => `<div style="font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:16px;line-height:24px;color:#101318">${parts.join('')}</div>`;
const p = (text) => `<p>${text}</p>`;

export function receipt(order) {
  const t = words[order.lang] ?? words.en;
  const rows = [
    [t.order, order.ref],
    [t.item(order.qty), `RM${ringgit(order.items)}`],
    [t.delivery, `RM${ringgit(order.deliveryFee)}`],
    [t.total, `RM${ringgit(order.total)}`],
  ];
  const address = addressLines(order);
  return {
    subject: t.subject(order.ref),
    text: [t.hello(order.customer.name), '', t.thanks, '', ...rows.map(([k, v]) => `${k}: ${v}`), '', `${t.to}:`, ...address, '', t.next, t.app].join('\n'),
    html: page([p(esc(t.hello(order.customer.name))), p(esc(t.thanks)), table(rows), p(`${esc(t.to)}:<br>${address.map(esc).join('<br>')}`), p(esc(t.next)), p(esc(t.app))]),
  };
}

export function notice(order) {
  const paid = order.status === 'paid';
  const rows = [
    ['Order', order.ref],
    ['Status', paid ? 'Paid' : 'Check by hand: Lean.x reports a paid amount that is not the order total'],
    ['Quantity', String(order.qty)],
    ['Total', `RM${ringgit(order.total)} (delivery RM${ringgit(order.deliveryFee)})`],
    ['Paid with', order.bank.name],
    ['Lean.x bill', order.billNo],
    ['Name', order.customer.name],
    ['Phone', `+${order.customer.phone}`],
    ['Email', order.customer.email],
    ['Address', addressLines(order).slice(1).join(', ')],
    ['Language', order.lang === 'ms' ? 'Bahasa Malaysia' : 'English'],
  ];
  return {
    subject: paid ? `New paid order ${order.ref}: ${order.qty} × BYKI OBD` : `Check this order by hand: ${order.ref}`,
    text: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
    html: page([table(rows)]),
  };
}

export function createMailer({ apiKey, from, notify, replyTo, fetch: send = fetch, log = console }) {
  async function deliver(to, message, extra = {}) {
    if (!apiKey || !from || !to) return false;
    try {
      const res = await send('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [to], ...message, ...extra }),
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) return true;
      log.error('[mail] refused', res.status, (await res.text().catch(() => '')).slice(0, 200));
      return false;
    } catch (err) {
      log.error('[mail] failed', err?.message);
      return false;
    }
  }
  return {
    ready: Boolean(apiKey && from),
    /** The receipt to the buyer. True when it was sent. */
    toCustomer: (order) => deliver(order.customer.email, receipt(order), replyTo ? { reply_to: replyTo } : {}),
    /** The notice to BYKI. A reply goes to the buyer. True when it was sent. */
    toTeam: (order) => deliver(notify, notice(order), { reply_to: order.customer.email }),
  };
}
