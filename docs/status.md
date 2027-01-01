# Status

As of 2027-01-01. Decisions: [`decisions.md`](decisions.md).

## Built, not yet live

Nothing is deployed until it is merged to `master`.

- New website and saree design studio (web), with a 3D drape and an in-app assistant.
- Desktop app with AI control over MCP.
- Order intake service in `server/order-intake/`.

## Checked

| Check | Result |
| --- | --- |
| Types, lint, unit tests | Pass (`npm run lint`, `npm test`) |
| Desktop app end to end, on Linux | Pass (`tests/desktop/e2e.mjs`) |
| Packaged app starts and takes AI calls, on GitHub's macOS and Windows machines | Pass (`desktop-app.yml`) |
| Screens from 320 px phone to 1440 px desktop, in Chromium | No errors, no sideways scroll |

## Not checked

- Real phones, Safari, Firefox and a screen reader.
- Installing from the `.dmg` or `.exe` on a person's own computer. Both are unsigned, so the system warns first.
- Claude Desktop, Claude Code or Codex connecting to the app.
- The assistant against the real Claude API. Its tests use a scripted stand-in.
- GI titles against the live registry.

## Before real orders

- [ ] Say how an order works after it arrives: contact, quote, sample, deposit, price, delivery time.
- [ ] Publish a privacy notice (names, contacts, measurements) and a way to contact WMI.
- [ ] Deploy order intake, and decide who reads new orders.
- [ ] Confirm with makers which designs, lettering and own motifs can be made.
- [ ] Check each GI title on the registry. Keep the maker's authorised-user number per order.
