// The provider registry (05-commerce-architecture.md §8.1). The core asks for the
// provider named by PAYMENT_PROVIDER, or for the one an existing order was created with.
// There is no mock provider here: test doubles live only in server/test/.

import { createManualProvider } from './manual.js';
import { createLeanxProvider } from './leanx.js';
import { providerRule } from '../commerce/store-state.js';

/**
 * @param {string} name   'manual' or 'leanx'
 * @param {{ env: Object, fetch?: typeof fetch, now?: () => number }} deps
 * @returns {import('./types.js').PaymentProvider|null}  null when the provider is not allowed in this environment
 */
export function getProvider(name, deps) {
  const { env } = deps;
  if (name === 'manual') return createManualProvider();
  if (name === 'leanx') {
    // A LeanX order can be checked with the keys present, even if new orders are refused.
    const keysPresent = env.leanx.authToken && env.leanx.hashKey;
    if (!keysPresent) return null;
    if (env.leanx.env === 'live' && !env.isProduction) return null;
    return createLeanxProvider(deps);
  }
  return null;
}

/** The provider for new orders, or null when rule 5 of §2.1 fails. */
export function providerForNewOrders(deps) {
  if (!providerRule(deps.env).ok) return null;
  return getProvider(deps.env.paymentProvider, deps);
}
