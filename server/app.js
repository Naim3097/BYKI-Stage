// The application's dependencies and the per-request context.
//
// Nothing happens on import (07-tech-foundation.md §11.2): createApp() reads the
// environment and the commerce config when it is first called, and the store, providers
// and email provider are created on first use. A serverless instance keeps one app for
// its lifetime; tests build their own with injected parts.

import { readEnv } from './config/env.js';
import { loadCommerceConfig } from './commerce/config.js';
import { createStore } from './storage/index.js';
import { getProvider } from './payments/index.js';
import { createEmailProvider } from './email/index.js';
import { createLogger } from './lib/log.js';
import { site as siteConfig } from '../src/site.config.js';

let legalPromise = null;

/**
 * The policy registry (07-tech-foundation.md: content/legal/registry.js). It does not exist
 * yet; until it does, policies read as missing, which keeps production closed (05 §2.1 rule 4).
 */
export function loadLegal() {
  legalPromise ??= import('../content/legal/registry.js').then((m) => m.legal ?? null, () => null);
  return legalPromise;
}

/**
 * @param {Object} [options]
 * @param {Object} [options.env]            readEnv() result (default: process.env)
 * @param {Object} [options.config]         normalised commerce config (default: server/config/commerce.js)
 * @param {Object} [options.store]          a store instance (default: from the environment, on first use)
 * @param {Function} [options.fetch]        fetch for providers (tests inject a fake)
 * @param {Function} [options.clock]        () => milliseconds
 * @param {Object} [options.log]
 * @param {Object|null} [options.emailProvider]  null for "not configured"
 * @param {Function} [options.providerFactory]   (name, deps) => provider; tests only
 * @param {Object} [options.site]           src/site.config.js values
 * @param {Object|null} [options.legal]     the legal registry
 */
export function createApp(options = {}) {
  const env = options.env ?? readEnv();
  let config = null;
  let configError = null;
  try {
    config = options.config ?? loadCommerceConfig(env);
  } catch (err) {
    configError = err;
  }
  const log = options.log ?? createLogger({ secrets: env.secretValues ?? [] });
  const fetchImpl = options.fetch ?? ((...args) => globalThis.fetch(...args));
  const startedReal = Date.now();
  const clock = options.clock ?? (env.fakeNow != null ? () => env.fakeNow + (Date.now() - startedReal) : () => Date.now());

  let store = options.store ?? null;
  const getStore = () => {
    store ??= createStore(env);
    return store;
  };

  const providers = new Map();
  const provider = (name) => {
    if (!providers.has(name)) {
      const deps = { env, fetch: fetchImpl, now: clock };
      providers.set(name, options.providerFactory ? options.providerFactory(name, deps) : getProvider(name, deps));
    }
    return providers.get(name);
  };

  let email;
  const emailProvider = () => {
    if (email === undefined) email = options.emailProvider !== undefined ? options.emailProvider : createEmailProvider(env, { fetch: fetchImpl });
    return email;
  };

  return {
    env,
    config,
    configError,
    log,
    clock,
    store: getStore,
    /** A fresh context for one request. */
    async context(request = null) {
      const legal = options.legal !== undefined ? options.legal : await loadLegal();
      let requestOrigin = null;
      if (request) {
        try {
          requestOrigin = new URL(request.url).origin;
        } catch {
          requestOrigin = null;
        }
      }
      // One reading of the clock per request (handover-early-access, correctness-2 should-fix 1): every check in a
      // request sees the same instant, so one that straddles 07:00 or 09:00 cannot answer with one state's body
      // and another state's times. ctx.clock() is the running clock, for timing work (cron runs).
      const now = clock();
      return {
        env,
        config,
        configError,
        log,
        site: options.site ?? siteConfig,
        legal,
        now,
        clock,
        store: getStore,
        storeKind: env.storage.kind,
        provider,
        emailProvider,
        requestOrigin,
        orderNo: null,
      };
    },
  };
}
