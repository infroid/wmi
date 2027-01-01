# Wear My India

Website and saree design studio for [WearMyIndia.com](https://wearmyindia.com/): a modern Indian house of clothing built around provenance, craft and access.

> Wear your roots. Wear My India.

## What is here

| Part | Where | What it does |
| --- | --- | --- |
| Website | `index.html`, `src/site/` | Shows every choice a customer can make, 17 crafts with sources, how ordering works, the campaign images |
| Design studio | `studio.html`, `src/studio/` | Design a saree part by part, see it flat and draped in 3D, review and save the order |
| Desktop app | `desktop/` | The studio as an app that AI clients can drive over MCP |
| Order intake | `server/order-intake/` | Receives orders. Written, **not deployed** |

Current state: [`docs/status.md`](docs/status.md). Decisions: [`docs/decisions.md`](docs/decisions.md).

The campaign images are AI-created concept assets. They must not be presented as photographs of actual WMI products, artisans, locations or suppliers.

Brand: [`BRAND.md`](BRAND.md). Photography standards: [`IMAGE_REQUIREMENTS.md`](IMAGE_REQUIREMENTS.md).

## How the studio is built

```text
 screen controls ─┐
 in-app assistant ├──> actions (core/actions.ts) ──> design document ──> 2D cloth, 3D drape
 outside AI (MCP) ┘      checks craft limits,         'wmi.saree/1'      spec, order file
                         locks and undo
```

- Everyone changes a design through the same actions, so the screen and an AI cannot drift apart.
- A person can lock a part. An AI cannot change a locked part and can undo only its own steps.
- No action places or sends an order. The person reviews it and sends it.
- Designs from links and files are validated before use (`core/parse.ts`). Shared links never carry notes or measurements.

## Development

```bash
npm ci
npm run dev       # website at /, studio at /studio.html
npm run lint
npm test
npm run build     # deployable site in web/
```

## Desktop app

```bash
npm run desktop:build   # web/ and desktop-dist/
npm run desktop         # run it
npm run desktop:dist    # installer for this machine
```

In the app, open **Your AI**, switch AI control on and copy the setup lines for Claude Desktop, Claude Code or Codex. It listens on this computer only and needs a token.

`.github/workflows/desktop-app.yml` builds macOS and Windows installers as workflow artifacts and checks that each built app starts. It runs on pull requests that touch the app. The installers are not signed for distribution.

## In-app assistant

The studio's **Assistant** talks to the Claude API with the customer's own API key. The key is sent only to Anthropic, and is kept on the device only if the customer ticks "Remember on this device".

## Ordering

Until an order service is set up, the studio offers **Save commission file**: one HTML file with the design, pictures and specification. To switch online sending on, follow [`server/order-intake/README.md`](server/order-intake/README.md).

## Flutter application

[`app/`](app/) holds an earlier Flutter prototype of Virasat saree commissions. The web studio covers the same ground; see [`docs/decisions.md`](docs/decisions.md).

## Deployment

`.github/workflows/deploy-pages.yml` runs for every push to `master`. It installs locked dependencies, lints, tests, builds, checks the pages and campaign assets, then publishes `web/` to GitHub Pages.
