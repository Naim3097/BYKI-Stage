# The launch offer's order counter: one route for the payment service

The Order page (/order) shows the launch offer: the first 1,000 orders get a lifetime warranty, 1-to-1 replacement,
and a refund if BYKI is not compatible with the car. Inside that panel, the page can show a live counter:
"312 of 1,000 ordered", "688 left" and a thin bar.

The website side is built and tested, and switched off. It shows nothing and asks nothing until the payment service
can give a real count. It never shows a guessed or made-up number.

## What the payment service needs

One read-only route, in `pay-launch-count.patch` in this folder:

    GET https://pay.bykiofficial.com/launch   ->   200 { "orders": 312 }

- **What it counts:** orders whose status is `paid` or `review` (paid, with an amount for a person to check). It
  counts orders, not units: an order of 3 adapters counts once. Pending, failed and expired orders don't count.
- **How:** a Firestore count query on the `orders` collection (`where('status', 'in', ['paid', 'review']).count()`).
  It reads no documents, and it has no 200 limit (the store's `where()` does).
- **Load:** the answer is kept for 15 seconds, so any number of open Order pages make at most four count queries a
  minute. It uses the same per-caller limit as `/banks` (90 a minute).
- **What it shows:** a number only, nothing about any order or buyer. `Cache-Control: no-store`. The BYKI site can
  read it across origins (the same `ALLOWED_ORIGINS` check as the other routes); other sites get no CORS header.
- **Errors:** if the count fails, it answers 503 `{ "error": "unavailable" }`, and the next request tries again.
  The website then keeps the last real count, or shows nothing.

The patch changes `server/src/app.js` (the route), `server/src/orders.js` (`paidCount()`) and `server/src/store.js`
(`count()` for Firestore and for the memory store). It adds `server/test/pay-launch.test.js`.

## For the developer: apply, test, deploy

From the repository root:

    git apply integrations/launch-counter/pay-launch-count.patch
    node --test server/test/pay-orders.test.js server/test/pay-launch.test.js

All 15 tests pass: the 12 existing ones and 3 new ones. Then deploy the payment service as usual (restart
`byki-pay.service`) and check it from any computer:

    curl -i -H "Origin: https://www.bykiofficial.com" https://pay.bykiofficial.com/launch

You should see `{"orders":N}` and `Access-Control-Allow-Origin: https://www.bykiofficial.com`.

The website repository's server files are frozen until Monday 4 January 2027, 02:00. The patch is the
developer's to review and apply, on his own server, when he and the owner agree.

## Then switch the counter on (website)

In `src/site.config.js`, set `launch.counter` to `true` and deploy the site. The Order page then asks
`GET /launch` when it opens, every 30 seconds while the page is visible, and again when the page becomes visible.
The code is in `src/commerce/launch-count.js` and `src/commerce/OrderCounter.jsx`, tested in
`src/commerce/launch-count.test.js`.

## Decisions for the owner

- **Orders or units:** the counter counts orders (as "the first 1,000 orders" says). Tell us if it should count units.
- **Refunds:** the payment service has no refunded status, so a refund does not lower the count.
- **At 1,000:** the counter says "All 1,000 launch offer orders are taken". The offer panel stays until you decide
  what happens next, for example removing it by emptying `launch.orders` in `src/content/facts.js`.
