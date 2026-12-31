// GET /api/admin/summary (plan build P1-C): the counts strip above the admin tabs.
// - counts: the daily digest's counts (paid in the last 24 hours, to ship, transfers to check, needs review,
//   refunds needed), from the store (server/storage digestCounts);
// - stock: the sell limit, units in checkout, sold and still for sale, built as the Store tab builds them;
// - alertEmail: 'set' or 'missing' for OWNER_EMAIL, never the address. Without it the owner's alerts (server/email
//   queueAlert) reach nobody.

export async function summary(ctx) {
  const store = ctx.store();
  const [counts, stock] = await Promise.all([store.digestCounts(ctx.now), store.getStock('byki-obd')]);
  return {
    counts,
    stock: { ...stock, available: Math.max(0, stock.sellLimit - stock.reserved - stock.sold) },
    alertEmail: ctx.env.email.ownerEmails.length ? 'set' : 'missing',
  };
}
