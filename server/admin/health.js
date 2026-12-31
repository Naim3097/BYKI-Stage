// GET /api/admin/health[?probe=leanx] (05 §9.9, §11.5): each §2.1 rule as pass or fail
// with a short reason, never a secret value; the environment, provider, email provider,
// schema version, last cron runs and the outbox backlog. With ?probe=leanx it runs
// LeanX's validate call and shows the merchant name.

import { isoMY } from '../lib/time.js';
import { describeError } from '../lib/log.js';
import { storefront } from '../commerce/store-state.js';
import { earlyAccessHealth } from '../commerce/early-access.js';

export async function health(ctx, url) {
  const { env } = ctx;
  const sf = await storefront(ctx, { all: true });
  let cronRuns = [];
  let outbox = null;
  let schemaVersion = null;
  try {
    const store = ctx.store();
    const [runs, summary, h] = await Promise.all([store.getCronRuns(), store.outboxSummary(ctx.now), store.health()]);
    cronRuns = runs.map((r) => ({ name: r.name, startedAt: isoMY(r.startedAt), finishedAt: isoMY(r.finishedAt), ok: r.ok, detail: r.detail ?? null }));
    outbox = summary;
    schemaVersion = h.schemaVersion;
  } catch (err) {
    ctx.log.warn({ msg: 'health_storage_failed', err: describeError(err) });
  }

  const body = {
    state: sf.state,
    rules: sf.rules.map((r) => ({ name: r.name, ok: r.ok, issue: r.issue })),
    deployment: env.deployment,
    environment: env.paymentEnv,
    commerceMode: env.commerceMode,
    provider: env.paymentProvider,
    leanxEnvironment: env.paymentProvider === 'leanx' ? env.leanx.env : null,
    // 05 §12: shown here (behind the admin token) to confirm which LeanX account is connected.
    leanxMerchantId: env.paymentProvider === 'leanx' ? env.leanx.merchantId : null,
    emailProvider: env.email.provider,
    // 'set' or 'missing', never the addresses: OWNER_EMAIL gets the alerts, FULFILMENT_EMAIL each new paid order;
    // the daily digest goes to both.
    alertEmail: env.email.ownerEmails.length ? 'set' : 'missing',
    fulfilmentEmail: env.email.fulfilmentEmails.length ? 'set' : 'missing',
    storage: ctx.storeKind ?? env.storage.kind,
    schemaVersion,
    configVersion: ctx.config?.version ?? null,
    // Ruling C30: { on, from, until, code: 'set' | 'missing' | 'invalid' }, never the code itself.
    earlyAccess: earlyAccessHealth(env, ctx.config),
    configProblems: ctx.configError ? ctx.configError.problems : [],
    envProblems: env.problems.map((p) => ({ name: p.name, issue: p.issue })),
    cronRuns,
    outbox,
    now: isoMY(ctx.now),
  };

  if (url.searchParams.get('probe') === 'leanx') {
    const provider = ctx.provider('leanx');
    if (!provider) body.probe = { ok: false, detail: 'LeanX is not configured in this environment.' };
    else {
      try {
        body.probe = await provider.healthCheck();
      } catch (err) {
        body.probe = { ok: false, detail: `Check failed: ${err?.code ?? 'error'}` };
      }
    }
  }
  return body;
}
