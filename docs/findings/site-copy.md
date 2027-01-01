# Site copy: key headlines and calls to action

Voice from `BRAND.md`, the cultured host. Traits: **Rooted** (not nostalgic), **Proud** (not loud),
**Informed** (not academic), **Premium** (not excluding). Copy lives in `src/site/components/`.

| Where | Final line | Alternative | Trait |
| --- | --- | --- | --- |
| Hero, brand line | Wear your roots. Wear My India. | Indian in substance, not merely in appearance. | Rooted |
| Hero, headline | Design your own saree, made to order. | Your saree, decided by you. | Proud |
| Hero and closing, primary action | Design your saree | Begin your saree | Premium |
| Hero, secondary action | See what you can change | See every choice | Informed |
| Hero, under the cloth | Start with *craft* | Design in *craft* | Premium |
| Detail chapter | Decide it down to the thread. | Every choice is yours to make. | Proud |
| Detail rail | Open the studio | Take these choices to the studio | Premium |
| Crafts chapter | Choose how it is made. | Every craft has its own hand. | Informed |
| Order chapter | From your screen to your wardrobe. | How your saree gets made. | Rooted |
| Order sheet | What the atelier receives | Your design, written out | Informed |
| House chapter | One India. Many ways to wear it. | What we keep. What we create. What we live in. | Rooted |
| Every Generation | Play, presence and personal style, without costume. | One house. Every generation. | Premium |
| AI chapter | Say what you want. Watch the saree change. | Design with help beside you. | Premium |
| Closing | Your saree begins with one choice. | Begin with a craft, or a blank cloth. | Premium |

## Claims and where each comes from

- Craft name, place, technique, GI name, limits, source links, yarns, borders, bands, motifs: `core/crafts.ts` and
  `core/catalog.ts`, read at run time, so the site cannot drift from the studio.
- Zari, drape, blouse, tassel and measurement wording: `core/options.ts`. Numeric limits (motif 0.8 to 20 cm, border 1 to
  30 cm with five lines, 12 bands, six lettering pieces, graph 8 to 48): `core/actions.ts` and `core/motifs.ts`. These are
  typed into the copy; change them here if the action limits change.
- The example order sheet and "to confirm" list are `specRows` and `checkDesign` run on a sample design.
- Order step 2 reads `VITE_ORDER_ENDPOINT`, as the studio does: without it the page says online sending is not open.
- No price, lead time, artisan, partner, certification, quote or statistic is stated. Campaign images are labelled
  concept art.
