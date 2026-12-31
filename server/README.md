# BYKI payment service

Takes orders for BYKI OBD from the website and collects payment through Lean.x.

It runs on BYKI's own server and not on Vercel, because Lean.x takes calls only from addresses on its
allow list, and a Vercel function has no fixed address. The website stays on Vercel; its order form
calls this service from the browser.

```
browser (BYKI site on Vercel)  →  this service (pay.<domain>, the allow-listed server)  →  Lean.x
                                           ↓                                   ↑
                                   Firestore `orders`              callback, then asked again
```

## What it does

| Address | Called by | What it does |
| --- | --- | --- |
| `GET /banks` | the order form | The banks and e-wallets to pay with, kept for five minutes |
| `POST /orders` | the order form | Checks the order, works out the amount, saves it, makes the Lean.x bill, gives the page to pay on |
| `GET /orders/:ref` | the order page | What became of an order. Names nobody |
| `POST /callback` | Lean.x | Says a bill changed. The service then asks Lean.x about that bill |
| `GET /health` | you | `{"ok":true}` |

How an order is settled:

- The amount is worked out here from the price in `src/site.config.js` and the state. A total sent by the browser is ignored.
- An order is `paid` only when Lean.x itself, asked from this server, reports the bill paid for the order's own total.
  Lean.x's callbacks are not signed, so a callback only says which order to ask about. The buyer coming back to the site proves nothing.
- Every two minutes the service asks again about orders still `pending`, so a lost callback does not lose a payment.
  An order not paid within three hours becomes `expired`, and still becomes `paid` if Lean.x later reports it so.
- A paid amount that is not the order's total makes the order `review`: BYKI is emailed, the buyer is not.
- When an order is paid, the buyer gets a receipt and BYKI gets a notice, once each. An email that could not be sent is tried again for 48 hours.

## Try it on your computer

```
npm run pay:dev                                   # a stand-in service: no money, no email, nothing saved
VITE_PAY_URL=http://localhost:3001 npm run dev    # the site, with its order form pointed at it
npm test                                          # the service's tests
```

## Set it up on the server

Once, as `ubuntu` on the server. Replace `byki.example` with the real domain throughout.

1. DNS: an A record for `pay.byki.example` pointing at the server.
2. The code: `git clone <this repository> ~/apps/byki && cd ~/apps/byki && npm ci --omit=dev`
3. The settings: copy `server/deploy/env.example` to `/etc/byki-pay.env`, fill it in, then
   `sudo chown root:root /etc/byki-pay.env && sudo chmod 600 /etc/byki-pay.env`.
   Put the Firebase key at `/etc/byki-pay-firebase.json`, owned by `ubuntu`, `chmod 600`.
4. The service: copy `server/deploy/byki-pay.service` to `/etc/systemd/system/`, then
   `sudo systemctl daemon-reload && sudo systemctl enable --now byki-pay`
5. Caddy: add `server/deploy/Caddyfile.snippet` to `/etc/caddy/Caddyfile`, then
   `sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy`
6. Check: `curl https://pay.byki.example/health` and `curl https://pay.byki.example/banks`.
   If `/banks` fails, `journalctl -u byki-pay -n 50` says why Lean.x refused (an address not on the allow list, a wrong token).
7. The website: set `pay: 'https://pay.byki.example'` and `url` in `src/site.config.js`, and deploy it.

To update: `cd ~/apps/byki && git pull && npm ci --omit=dev && sudo systemctl restart byki-pay`.
A change of price or delivery fee is a change to `src/site.config.js`: deploy the website and update the server, both.

## Where things are

```
src/lib/order.js         prices, states, the checks on an order (shared with the order form)
server/src/index.js      starts the service from its settings
server/src/app.js        the addresses above, who may call them, how often
server/src/orders.js     placing and settling an order
server/src/leanx.js      the calls to Lean.x, signed when the account asks for it
server/src/store.js      Firestore
server/src/mail.js       the receipt and the notice, through Resend
server/src/dev.js        the stand-in for trying the form
server/deploy/           the settings, the systemd unit, the Caddy lines
```
