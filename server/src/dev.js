// For trying the order form on this computer:   npm run pay:dev
// then, in another window:                      VITE_PAY_URL=http://localhost:3001 npm run dev
//
// Nothing here is real. Orders are kept in memory, no email is sent, and Lean.x is played by
// a stand-in: "paying" sends the buyer straight back to the site, and the bill is then paid.
// Choose the bank "Payment fails" to see an order fail.
import { createServer } from 'node:http';
import { createApp } from './app.js';
import { createOrders } from './orders.js';
import { memoryStore } from './store.js';

const site = 'http://localhost:5180';
const bills = new Map();

const leanx = {
  banks: async () => [
    { id: 'dev-bank-a', name: 'Bank A (stand-in)', type: 'bank' },
    { id: 'dev-bank-b', name: 'Bank B (stand-in)', type: 'bank' },
    { id: 'dev-fails', name: 'Payment fails', type: 'bank' },
    { id: 'dev-wallet', name: 'E-wallet (stand-in)', type: 'wallet' },
  ],
  async createBill({ ref, amount, bank, redirectUrl }) {
    const billNo = `dev-${ref}`;
    bills.set(billNo, { amount: Number(amount), status: bank === 'dev-fails' ? 'failed' : 'paid', raw: 'DEV' });
    return { ok: true, billNo, payUrl: redirectUrl };
  },
  checkBill: async (billNo) => (bills.has(billNo) ? { ok: true, ...bills.get(billNo) } : { ok: false }),
};

const mailer = {
  ready: true,
  toTeam: async (order) => (console.log('[dev] notice to BYKI for', order.ref), true),
  toCustomer: async (order) => (console.log('[dev] receipt to', order.customer.email), true),
};

const orders = createOrders({ store: memoryStore(), leanx, mailer, siteUrl: site, publicUrl: 'http://localhost:3001' });
createServer(createApp({ orders, origins: [site] })).listen(3001, '127.0.0.1', () => {
  console.log('[dev] a stand-in payment service on http://localhost:3001. No money moves.');
});
