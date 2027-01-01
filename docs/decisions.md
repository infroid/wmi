# Decisions

Newest first. "Proposed" means built that way, waiting for the owner.

## 2027-01-01: redesign around made-to-order sarees

| Decision | Why | Trade-off | State |
| --- | --- | --- | --- |
| Replace the brand page with a site and a design studio, from scratch | The owner asked for custom ordering "to its tiniest piece of detail" | The old seven-chapter page and its phone concept are gone | Asked by owner |
| One design document and one action layer for screen, assistant and MCP | An AI can do what a person can, under the same limits | Every new control needs an action | Built |
| Web studio first; desktop app is the same studio in Electron | One code base; the website works on phones | The desktop app is large (a bundled browser) | Built |
| In-app assistant uses the customer's own Claude API key | No server, no running cost for WMI | Most customers have no key; a hosted assistant needs a server and a budget | Proposed |
| AI never orders; a person reviews and sends | A made-to-order purchase is hard to reverse | One extra step | Built |
| No price or lead time shown | Neither is known | Customers must ask | Proposed |
| No promise of colour samples or certificates | No such policy has been stated | Weaker reassurance | Proposed |
| Removed App Store and Google Play badges | There is no published app | `BRAND.md` still asks for them | Proposed |
| Keep the Flutter prototype in `app/` | Deleting it is the owner's call | Two saree flows in one repo | Proposed |
| No video fitting or send-a-blouse option; fit is measurements or decide later | Neither service has been confirmed | Fewer ways to get the fit right | Proposed |
| AI is told which measurements are filled in, never their values | Body measurements are private | The assistant cannot advise on the numbers unless the person types them | Built |
| Self-hosted fonts, three.js for the drape, Anthropic's SDK for the assistant | No third-party font requests; the drape and assistant need them | New runtime dependencies | Proposed |

Research behind craft limits, zari, fit and AI control: [`findings/saree-craft-research.md`](findings/saree-craft-research.md).
Headlines with alternatives: [`findings/site-copy.md`](findings/site-copy.md).
