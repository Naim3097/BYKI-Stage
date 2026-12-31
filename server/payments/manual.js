// The `manual` provider: bank or DuitNow transfer (05-commerce-architecture.md §8.2).
// Real and complete; nothing is simulated. Only an admin, after checking the bank
// statement, can record a transfer as received.

import { transferReference } from '../commerce/tokens.js';

/**
 * What the buyer needs to pay by transfer. In the test environment no real account is
 * shown, so no tester sends real money to a test order (§8.2).
 * @param {Object} env    readEnv() result
 * @param {Object} order  needs orderNo, totalSen, expiresAt
 */
export function transferInstructions(env, order) {
  const base = {
    reference: transferReference(order.orderNo),
    amountSen: order.totalSen,
    payBy: order.expiresAt,
  };
  if (env.paymentEnv !== 'live') {
    return { ...base, test: true, accountName: null, bankName: null, accountNo: null, duitnowId: null };
  }
  return {
    ...base,
    test: false,
    accountName: env.manual.accountName,
    bankName: env.manual.bankName,
    accountNo: env.manual.accountNo,
    duitnowId: env.manual.duitnowId,
  };
}

/** @returns {import('./types.js').PaymentProvider} */
export function createManualProvider() {
  return {
    name: 'manual',
    async createPayment() {
      // The order is placed at once; the status page and the email carry the instructions.
      return { type: 'instructions', billNo: null };
    },
    async queryStatus() {
      return {
        state: 'pending', amountSen: null, feeSen: null, providerInvoiceNo: null, method: 'bank_transfer',
        bank: null, bankRef: null, feeByCustomer: null, reported: 'manual_pending', raw: {},
      };
    },
    mapStatus(reported) {
      return reported === 'paid' || reported === 'pending' ? reported : 'unknown';
    },
    async healthCheck() {
      return { ok: true, detail: 'Bank or DuitNow transfer. Payments are recorded in the admin page.' };
    },
  };
}
