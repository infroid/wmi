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
| Order chapter | From first choice to full design. | Design it through. Keep every detail. | Informed |
| Order sheet | Your design, written out | Every choice, in words | Informed |
| House chapter | One India. Many ways to wear it. | What we keep. What we create. What we live in. | Rooted |
| Every Generation | Play, presence and personal style, without costume. | One house. Every generation. | Premium |
| AI chapter | Say what you want. Watch the saree change. | Design with help beside you. | Premium |
| Closing | Your saree begins with one choice. | Begin with a craft, or a blank cloth. | Premium |

## Claims and where each comes from

- Craft name, place, technique, GI name, limits, source links, yarns, borders, bands, motifs: `core/crafts.ts` and
  `core/catalog.ts`, read at run time, so the site cannot drift from the studio.
- Zari, drape, blouse, tassel and measurement wording: `core/options.ts`. Numeric limits typed into the copy (motif 0.8
  to 20 cm, border 1 to 30 cm with five lines, 12 bands, six lettering pieces): `core/actions.ts`. Graph 16 to 48 squares:
  the sizes in `studio/MotifAtelier.tsx`. Change the copy if a limit changes.
- The example order sheet and "Still to be checked" list are `specRows` and `checkDesign` run on a sample design.
- The last order step reads `VITE_ORDER_ENDPOINT`, as the studio does: without it the page says ordering is not open.
- No price, lead time, approval, delivery, fitting service, reply to an order, artisan, partner, certification, quote or
  statistic is stated. Campaign images are labelled concept art.
- **For the owner:** some lines the page prints from `core/` (craft notes, check messages) say the atelier checks,
  confirms or advises. That step is not yet confirmed.
