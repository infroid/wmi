# Order intake

Takes a commission from the studio (`POST /commissions`) and stores it in Cloudflare D1. **Not deployed.**
Until it is, the studio offers "Save commission file" only.

## Before switching it on
- Publish a privacy notice: this stores names, contacts and, if the customer chose, body measurements.
- Decide who reads new orders and how fast they are answered.
- Confirm the atelier, the price basis and the delivery promise.

## Switch on (needs the owner's go-ahead)
1. `npx wrangler d1 create wmi-commissions`, put the id in `wrangler.toml`.
2. `npx wrangler d1 execute wmi-commissions --remote --file schema.sql`
3. `npx wrangler deploy`
4. Set the GitHub repository variable `VITE_ORDER_ENDPOINT` to `https://<worker-url>/commissions`, then rebuild
   the site and the desktop app.

Read orders: `npx wrangler d1 execute wmi-commissions --remote --command "select * from commissions order by created_at desc"`.
